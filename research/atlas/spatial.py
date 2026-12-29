"""Reference-only spatial experiments on lossless cropped masks."""
import json
import math

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from .surface import controls, distances, heights, sample, reslice

from .dicom import check
from .graph import classify_edges, graph, territories
from .metrics import dice, fraction

BOUNDARY_MM = 1e-9  # Roundoff at a voxel center, shared with the live height-field preview.


def signed_mm(xyz, surface):
    # Positive values are on the removed side, including zero by convention.
    delta = xyz - np.array(surface['pointMm'])
    if surface['type'] == 'plane':
        normal = np.array(surface['normal'])
        length = np.linalg.norm(normal)
        check(np.isfinite(length) and length > 0, 'invalid plane normal')
        distances = delta @ (normal / length)
    elif surface['type'] == 'sphere':
        check(surface['radiusMm'] > 0, 'invalid radius')
        distances = surface['radiusMm'] - np.linalg.norm(delta, axis=1)
    else:
        raise ValueError('unsupported surface')
    check(np.isfinite(distances).all(), 'nonfinite geometry')
    return distances


def legacy_geometry(surface):
    fields = surface.copy()
    kind = fields.pop('type')
    if kind in ('plane', 'bezier'):
        fields['removedSide'] = 'positive' if kind == 'plane' else 'negative'
    return dict(kind=kind, **fields)


def validate_geometry(geometry):
    check(isinstance(geometry, dict), 'expected geometry object')
    kind = geometry.get('kind')
    fields = {
        'segments': {'ids'}, 'plane': {'normal', 'pointMm', 'removedSide'},
        'sphere': {'pointMm', 'radiusMm'}, 'bezier': {'controlsMm', 'removedSide'},
        'ellipsoid': {'pointMm', 'radiiMm'}, 'territories': {'system', 'branchIds', 'includeDescendants'},
        'union': {'children'},
    }
    check(isinstance(kind, str) and kind in fields, 'unsupported geometry kind')
    if kind == 'bezier' and 'axis' in geometry:
        check(geometry['axis'] in ('X', 'Y', 'Z'), 'invalid height axis')
        fields[kind].add('axis')
    check(set(geometry) == fields[kind] | {'kind'}, 'unexpected or missing geometry fields')
    if kind == 'segments':
        ids = geometry['ids']
        check(isinstance(ids, list) and all(type(i) is int and 1 <= i <= 8 for i in ids)
              and len(set(ids)) == len(ids), 'expected unique segment IDs from 1 to 8')
    elif kind == 'territories':
        ids = geometry['branchIds']
        check(geometry['system'] == 'PV' and type(geometry['includeDescendants']) is bool
              and isinstance(ids, list) and ids and all(isinstance(k, str) for k in ids)
              and len(ids) == len(set(ids)), 'invalid PV territory selection')
    elif kind == 'union':
        children = geometry['children']
        check(isinstance(children, list) and children, 'expected nonempty geometry union')
        for child in children:
            validate_geometry(child)
    if 'removedSide' in geometry:
        check(geometry['removedSide'] in ('positive', 'negative'), 'invalid removed side')
    for name, shape in [('pointMm', (3,)), ('normal', (3,)), ('controlsMm', (16, 3)),
                        ('radiusMm', ()), ('radiiMm', (3,))]:
        if name in geometry:
            value = np.asarray(geometry[name], dtype=object)
            check(value.shape == shape and all(type(v) in (float, int) and math.isfinite(v) for v in value.flat),
                  f'invalid {name}')
    if kind == 'sphere':
        check(geometry['radiusMm'] > 0, 'invalid radius')
    if kind == 'ellipsoid':
        check(min(geometry['radiiMm']) > 0, 'invalid ellipsoid')
    if kind == 'plane':
        length = np.linalg.norm(geometry['normal'])
        check(np.isfinite(length) and length > 0, 'invalid plane normal')


def rasterize(liver, segments, spacing, geometry, region=None):
    """Classify crop voxel centers. Zero is removed for either side of an open surface."""
    kind = geometry['kind']
    if kind == 'union':
        removed = np.zeros_like(liver)
        for child in geometry['children']:
            removed |= rasterize(liver, segments, spacing, child, region)
        return removed
    if kind == 'territories':
        check(region is not None, 'territories require versioned vascular inputs')
        return region(geometry)
    if kind == 'segments':
        return liver & np.isin(segments, geometry['ids'])
    if kind == 'bezier':
        # Local XYZ, YZX or ZXY. Cyclic permutations preserve handedness.
        axes = np.roll(np.arange(3), 'XYZ'.index(geometry.get('axis', 'X')))
        local = liver.transpose(axes)
        dz, dy, dx = np.asarray(spacing)[axes]
        k, j = np.indices(local.shape[:2])
        x = heights(geometry['controlsMm'], j * dy, k * dz)
        check(np.isfinite(x).all(), 'nonfinite height field')
        columns = np.arange(local.shape[2]) * dx
        if geometry['removedSide'] == 'negative':
            side = columns <= x[:, :, None] + BOUNDARY_MM
        else:
            side = columns >= x[:, :, None] - BOUNDARY_MM
        return liver & side.transpose(np.argsort(axes))
    surface = dict(geometry, type=kind)
    removed = np.zeros_like(liver)
    negative = geometry.get('removedSide') == 'negative'
    for k, section in enumerate(liver):
        j, i = np.nonzero(section)
        xyz = np.column_stack((i, j, np.full_like(i, k))) * spacing[::-1]
        if kind == 'ellipsoid':
            delta = (xyz - geometry['pointMm']) / geometry['radiiMm']
            removed[k, j, i] = np.sum(delta ** 2, axis=1) <= 1 + 1e-12
            continue
        signed = signed_mm(xyz, surface)
        removed[k, j, i] = signed <= BOUNDARY_MM if negative else signed >= -BOUNDARY_MM
    return removed


def partition(liver, segments, spacing, geometry, region=None):
    validate_geometry(geometry)
    removed = rasterize(liver, segments, spacing, geometry, region)
    retained = liver & ~removed
    check(not (retained & removed).any() and np.array_equal(retained | removed, liver), 'invalid partition')
    return removed, retained


def volumetry(liver, removed, retained, lesions, unit, targets=None):
    if targets is None:
        targets = lesions
    return dict(liverMl=np.count_nonzero(liver) * unit,
                removedMl=np.count_nonzero(removed) * unit, retainedMl=np.count_nonzero(retained) * unit,
                retainedFraction=fraction(np.count_nonzero(retained), np.count_nonzero(liver)),
                nonTumorFraction=fraction(np.count_nonzero(retained & ~lesions),
                                          np.count_nonzero(liver & ~lesions)),
                retainedTargetMl=np.count_nonzero(retained & targets) * unit)


def plan(liver, segments, labels, flr, spacing, trees, surface):
    unit = float(np.prod(spacing) / 1000)
    removed, retained = partition(liver, segments, spacing, legacy_geometry(surface))
    if surface['type'] == 'bezier':
        lattice = surface['controlsMm']
        fine = cKDTree(sample(lattice, 0.5).reshape(-1, 3))
        coarse = cKDTree(sample(lattice, 1).reshape(-1, 3))
    targets = (labels > 0) & liver
    by_label = []
    for index in range(8):
        original = (labels & (1 << index)) > 0
        if not original.any():
            continue
        mask = original & liver
        margin = None
        evidence = {}
        if surface['type'] != 'segments' and mask.any():
            xyz = (np.argwhere(mask) * spacing)[:, ::-1]
            if surface['type'] == 'bezier':
                values, nearest = distances(lattice, xyz, fine)
                margin = float(values.min())
                approx, _ = distances(lattice, xyz, coarse)
                evidence = dict(surfacePointMm=nearest[values.argmin()].tolist(),
                                samplingDeltaMm=abs(float(approx.min()) - margin))
            else:
                margin = float(signed_mm(xyz, surface).min())
        by_label.append(dict(label=index + 1, signedMinMm=margin, **evidence,
                             retainedMl=np.count_nonzero(mask & retained) * unit,
                             outsideLiverMl=np.count_nonzero(original & ~liver) * unit))
    metrics = dict(surface=surface, **volumetry(liver, removed, retained, targets, unit),
                   retrospectiveDice=dice(flr, retained), byLabel=by_label,
                   edges={k: classify_edges(tree, removed) for k, tree in trees.items()})
    return metrics, removed, retained


def experiment(folder, bits, labels, spacing):
    liver = (bits & 1) > 0
    segments = (bits >> 8) & 15
    raw = bits >> 12
    check(np.array_equal(segments > 0, liver) and segments.max() <= 8, 'invalid adjusted segments')
    unit = np.prod(spacing) / 1000
    result = dict(rawMissingMl=np.count_nonzero(liver & (raw == 0)) * unit,
                  rawOutsideMl=np.count_nonzero(~liver & (raw > 0)) * unit,
                  plans=[], systems={})
    trees = {}
    for system, bit in [('PV', 2), ('HV', 4)]:
        tree = graph(liver & ((bits & bit) > 0), spacing, system)
        trees[system] = tree
        (folder / f'{system}.json').write_text(json.dumps(tree))
        assignment = territories(liver, tree, spacing)
        np.savez_compressed(folder / f'{system}.npz', territory=assignment)
        # Row zero is unknown. Columns index the adjusted Couinaud labels.
        table = np.bincount(9 * assignment[liver] + segments[liver],
                            minlength=9 * (len(tree['edges']) + 1)).reshape(-1, 9)
        check(int(table.sum()) == np.count_nonzero(liver), 'territory volume mismatch')
        result['systems'][system] = dict(components=tree['components'], edges=len(tree['edges']),
                                         cycleRank=tree['cycleRank'], unknownMl=table[0].sum() * unit,
                                         byEdgeSegmentMl=(table[:, 1:] * unit).tolist())
    center = (np.array(ndi.center_of_mass(liver)) * spacing)[::-1]
    target = (np.array(ndi.center_of_mass((labels & 1) > 0)) * spacing)[::-1]
    surfaces = [dict(type='segments', ids=[5, 6, 7, 8]),
                dict(type='plane', pointMm=center.tolist(), normal=[-1, 0, 0]),
                dict(type='sphere', pointMm=target.tolist(), radiusMm=30),
                dict(type='bezier', controlsMm=controls(bits.shape, spacing, center[0], 32))]
    for kind, bend in [('plane', 0), ('bezier', 32)]:
        lattice = controls(bits.shape, spacing, center[0], bend)
        np.save(folder / (kind + '-uv.npy'), reslice(lattice, bits, spacing))
    for surface in surfaces:
        summary, removed, retained = plan(liver, segments, labels, (bits & 16) > 0, spacing, trees, surface)
        np.savez_compressed(folder / (surface['type'] + '.npz'), removed=removed, retained=retained)
        result['plans'].append(summary)
    return result
