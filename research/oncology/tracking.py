"""Physical-space matching of AI components. All transforms map baseline LPS to follow-up LPS."""
import itertools
from time import perf_counter

import numpy as np
from scipy import ndimage as ndi
from scipy.optimize import linear_sum_assignment
from scipy.spatial.distance import cdist, pdist
import SimpleITK as sitk

from ..atlas.dicom import check
from ..atlas.metrics import dice
from .tracking_data import read_visit, visit_candidates


def components(mask, affine):
    labels, count = ndi.label(mask, structure=np.ones((3, 3, 3)))
    check(count <= 65535, 'too many components')
    table = []
    voxel_ml = float(abs(np.linalg.det(affine[:3, :3])) / 1000)
    for n, box in enumerate(ndi.find_objects(labels), 1):
        region = labels[box] == n
        kji = np.argwhere(region) + [part.start for part in box]
        center = affine @ [*kji.mean(axis=0)[::-1], 1]
        # Maximum in-plane chord between voxel centers, not a reader RECIST measurement.
        longest = 0.
        for layer in region:
            boundary = np.argwhere(layer & ~ndi.binary_erosion(layer))
            if len(boundary) > 1:
                longest = max(longest, float(pdist(boundary[:, ::-1] @ affine[:3, :2].T).max()))
        table.append(dict(id=n, voxels=len(kji), volumeMl=len(kji)*voxel_ml, diameterMm=longest,
                          centerLpsMm=center[:3].tolist()))
    return labels.astype('uint16'), table


def native_image(values, affine):
    image = sitk.GetImageFromArray(values)
    spacing = np.linalg.norm(affine[:3, :3], axis=0)
    image.SetOrigin(affine[:3, 3].tolist())
    image.SetSpacing(spacing.tolist())
    image.SetDirection((affine[:3, :3] / spacing).ravel().tolist())
    return image


def visit(data, config, folder, name):
    ct, liver, mass, meta = read_visit(*data)
    affine = np.asarray(meta['ijkToLpsMm'])
    labels, table = components(mass, affine)
    meta['components'] = table
    meta['liverMl'] = int(liver.sum()) * float(np.prod(meta['spacingKjiMm'])) / 1000
    # The original voxel grids are available to a reviewer in Slicer, locally only.
    full = [native_image(a, affine) for a in (ct, liver.astype('uint8'), labels)]
    for suffix, image in zip(('ct', 'liver', 'components'), full):
        sitk.WriteImage(image, str(folder / f'{name}-{suffix}.nrrd'), True)
    bounds = ndi.find_objects(liver, max_label=1)[0]
    corners = np.array(list(itertools.product(*[(s.start, s.stop-1) for s in bounds])))[:, ::-1]
    xyz = corners @ affine[:3, :3].T + affine[:3, 3]
    origin = xyz.min(axis=0) - config['marginMm']
    shape = np.ceil((xyz.max(axis=0) + config['marginMm'] - origin) / config['spacingMm']).astype(int) + 1
    grid = sitk.Image(shape.tolist(), sitk.sitkFloat32)
    grid.SetSpacing([config['spacingMm']]*3)
    grid.SetOrigin(origin.tolist())
    intensity = sitk.Resample(full[0], grid, sitk.Transform(), sitk.sitkLinear, -1024)
    intensity = (sitk.Clamp(intensity, lowerBound=-150, upperBound=250) + 150.) / 400.
    binary = sitk.Resample(full[1], grid, sitk.Transform(), sitk.sitkNearestNeighbor)
    check(bool(sitk.GetArrayViewFromImage(binary).any()), 'empty liver on comparison grid')
    return dict(ct=intensity, liver=binary, nativeLiver=full[1], labels=full[2], meta=meta)


def linear(fixed, moving, start, seed):
    registration = sitk.ImageRegistrationMethod()
    registration.SetMetricAsMattesMutualInformation(32)
    registration.SetMetricSamplingStrategy(registration.RANDOM)
    registration.SetMetricSamplingPercentage(.15, seed)
    registration.SetInterpolator(sitk.sitkLinear)
    registration.SetShrinkFactorsPerLevel([2, 1])
    registration.SetSmoothingSigmasPerLevel([2., 1.])
    registration.SmoothingSigmasAreSpecifiedInPhysicalUnitsOn()
    registration.SetOptimizerAsRegularStepGradientDescent(learningRate=1.5, minStep=.04, numberOfIterations=60)
    registration.SetOptimizerScalesFromPhysicalShift()
    registration.SetInitialTransform(start, inPlace=True)
    registration.Execute(fixed['ct'], moving['ct'])
    check(np.isfinite(start.GetParameters()).all(), 'nonfinite transform')
    return start


def transformations(fixed, moving, config):
    yield 'identity', sitk.Transform(3, sitk.sitkIdentity)
    init = sitk.CenteredTransformInitializer(fixed['liver'], moving['liver'], sitk.Euler3DTransform(),
                                            sitk.CenteredTransformInitializerFilter.MOMENTS)
    rigid = linear(fixed, moving, sitk.Euler3DTransform(init), config['seed'])
    yield 'rigid', rigid
    affine = sitk.AffineTransform(3)
    affine.SetCenter(rigid.GetCenter())
    affine.SetMatrix(rigid.GetMatrix())
    affine.SetTranslation(rigid.GetTranslation())
    linear(fixed, moving, affine, config['seed'])
    check(np.linalg.det(np.reshape(affine.GetMatrix(), (3, 3))) > 0, 'reflected affine')
    yield 'affine', affine
    aligned = sitk.Resample(moving['ct'], fixed['ct'], affine, sitk.sitkLinear)
    demons = sitk.DiffeomorphicDemonsRegistrationFilter()
    demons.SetNumberOfIterations(20)
    demons.SetStandardDeviations(1.5)
    demons.SetMaximumUpdateStepLength(1.)
    field = demons.Execute(sitk.SmoothingRecursiveGaussian(fixed['ct'], 1.5),
                           sitk.SmoothingRecursiveGaussian(aligned, 1.5))
    yield 'deformable', sitk.CompositeTransform([affine, sitk.DisplacementFieldTransform(field)])


def assign(first, second, first_map, second_map, transform, config):
    """Distance gate plus overlap, with explicit unmatched alternatives in the assignment."""
    n, m = len(first), len(second)
    a = np.array([transform.TransformPoint(p['centerLpsMm']) for p in first]).reshape(-1, 3)
    b = np.array([p['centerLpsMm'] for p in second]).reshape(-1, 3)
    distances = cdist(a, b)
    hit = (first_map > 0) & (second_map > 0)
    intersection = np.zeros((n, m), dtype=np.int64)
    np.add.at(intersection, (first_map[hit]-1, second_map[hit]-1), 1)
    left = np.bincount(first_map.ravel(), minlength=n+1)[1:]
    right = np.bincount(second_map.ravel(), minlength=m+1)[1:]
    union = left[:, None] + right - intersection
    overlap = intersection / np.maximum(union, 1)
    limit = config['matchGateMm']
    viable = (distances <= limit) & (left[:, None] > 0) & (right > 0)
    weights = np.zeros((n+m, n+m))
    weights[:n, :m] = np.where(viable, 1 + overlap - distances/limit, -1)
    rows, cols = linear_sum_assignment(weights, maximize=True)
    matches = []
    touching = overlap >= config['overlapGate']
    for i, j in zip(rows.tolist(), cols.tolist()):
        if i >= n or j >= m or not viable[i, j]:
            continue
        flags = []
        if not touching[i, j]:
            flags.append('lowOverlap')
        if touching[i].sum() > 1:
            flags.append('possibleSplit')
        if touching[:, j].sum() > 1:
            flags.append('possibleMerge')
        matches.append(dict(baseline=i+1, followup=j+1, iou=float(overlap[i, j]),
                            distanceMm=float(distances[i, j]), flags=flags, review='pending',
                            deltaMl=second[j]['volumeMl']-first[i]['volumeMl'],
                            deltaMm=second[j]['diameterMm']-first[i]['diameterMm']))
    return dict(matches=matches, unmatchedBaseline=sorted(set(range(1,n+1))-{x['baseline'] for x in matches}),
                unmatchedFollowup=sorted(set(range(1,m+1))-{x['followup'] for x in matches}),
                notSampledBaseline=(np.flatnonzero(left == 0)+1).tolist(),
                notSampledFollowup=(np.flatnonzero(right == 0)+1).tolist())


def compare(fixed, moving, transform, config):
    grid = fixed['ct']
    field = sitk.TransformToDisplacementField(transform, sitk.sitkVectorFloat64, grid.GetSize(),
                                             grid.GetOrigin(), grid.GetSpacing(), grid.GetDirection())
    jacobian = sitk.GetArrayFromImage(sitk.DisplacementFieldJacobianDeterminant(field))
    check(np.isfinite(jacobian).all(), 'invalid field')
    folds = int(np.count_nonzero(jacobian <= 0))
    def sample(image, tx):
        return sitk.GetArrayFromImage(sitk.Resample(image, grid, tx, sitk.sitkNearestNeighbor))
    first = sample(fixed['labels'], sitk.Transform())
    second = sample(moving['labels'], transform)
    liver = sample(moving['nativeLiver'], transform)
    score = dice(sitk.GetArrayViewFromImage(fixed['liver']) > 0, liver > 0)
    result = assign(fixed['meta']['components'], moving['meta']['components'], first, second, transform, config)
    result.update(liverDice=score, foldedVoxels=folds, minJacobian=float(jacobian.min()),
                  usableForReview=folds == 0, treMm=None, precision=None, recall=None)
    return result


def track(alias, patient, config, folder):
    sitk.ProcessObject.SetGlobalDefaultNumberOfThreads(1)
    start = perf_counter()
    acquisition, candidates = visit_candidates(alias, patient)
    fixed = visit(candidates[0], config, folder, 'baseline')
    moving = visit(candidates[1], config, folder, 'followup')
    results = {}
    tick = perf_counter()
    for method, transform in transformations(fixed, moving, config):
        result = compare(fixed, moving, transform, config)
        sitk.WriteTransform(transform, str(folder / (method+'.h5')))
        result['seconds'] = perf_counter() - tick
        results[method] = result
        tick = perf_counter()
    return dict(caseAlias=alias, acquisition=acquisition, baseline=fixed['meta'], followup=moving['meta'],
                methods=results, seconds=perf_counter()-start, phaseConfirmed=False, response=None)
