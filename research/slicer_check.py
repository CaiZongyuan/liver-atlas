"""Run inside 3D Slicer with Slicer-Liver and SlicerVMTK loaded."""
import gzip
import json
import os
from pathlib import Path
import traceback

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import slicer
import vtk
from vtk.util.numpy_support import numpy_to_vtk, vtk_to_numpy


def compare_line(mask, spacing, tree):
    import vtkvmtkComputationalGeometryPython as vmtk
    edge = max(tree['edges'], key=lambda item: item['lengthMm'])
    lee = np.array(edge['polylineMm'])
    # Select the connected mask underlying this single path. Pad for a closed surface.
    groups, _ = ndi.label(mask, structure=np.ones((3, 3, 3)))
    chosen = groups[tuple(edge['kji'][0])]
    array = np.pad((groups == chosen).astype('u1'), 1)
    image = vtk.vtkImageData()
    image.SetDimensions(*array.shape[::-1])
    image.SetOrigin(*(-spacing[::-1]))
    image.SetSpacing(*spacing[::-1])
    image.GetPointData().SetScalars(numpy_to_vtk(array.ravel(), deep=True))
    surface = vtk.vtkFlyingEdges3D()
    surface.SetInputData(image)
    surface.SetValue(0, 0.5)
    smooth = vtk.vtkWindowedSincPolyDataFilter()
    smooth.SetInputConnection(surface.GetOutputPort())
    smooth.SetNumberOfIterations(15)
    smooth.Update()
    mesh = smooth.GetOutput()
    source, target = vtk.vtkIdList(), vtk.vtkIdList()
    source.InsertNextId(mesh.FindPoint(lee[0]))
    target.InsertNextId(mesh.FindPoint(lee[-1]))
    center = vmtk.vtkvmtkPolyDataCenterlines()
    center.SetInputData(mesh)
    center.SetSourceSeedIds(source)
    center.SetTargetSeedIds(target)
    center.SetRadiusArrayName('Radius')
    center.SetCostFunction('1/R')
    center.SetSimplifyVoronoi(False)
    center.SetAppendEndPointsToCenterlines(0)
    center.Update()
    out = center.GetOutput()
    if out.GetNumberOfLines() != 1:
        raise ValueError('VMTK path missing')
    points = vtk_to_numpy(out.GetCell(0).GetPoints().GetData()).astype(float)
    radius = vtk_to_numpy(out.GetPointData().GetArray('Radius'))
    d1 = cKDTree(lee).query(points)[0]
    d2 = cKDTree(points).query(lee)[0]
    return dict(id=edge['id'], lengthMm=float(np.linalg.norm(np.diff(points, axis=0), axis=1).sum()),
                medianRadiusMm=float(np.median(radius)), leeRadiusMm=float(np.median(edge['radiusMm'])),
                hd95Mm=float(max(np.percentile(d1, 95), np.percentile(d2, 95))), xyzMm=points.tolist())


def compare_territory(liver, spacing, folder):
    import LiverSegments
    slicer.mrmlScene.Clear(0)
    grid = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLLabelMapVolumeNode')
    slicer.util.updateVolumeFromArray(grid, liver.astype('u1'))
    grid.SetSpacing(*spacing[::-1])
    seg = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLSegmentationNode')
    seg.SetReferenceImageGeometryParameterFromVolumeNode(grid)
    slicer.modules.segmentations.logic().ImportLabelmapToSegmentationNode(grid, seg)
    seg.GetSegmentation().GetNthSegment(0).SetName('liver')
    colors = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLColorTableNode')
    colors.SetTypeToUser()
    colors.SetNumberOfColors(4)
    colors.SetColor(0, 'Background', 0, 0, 0, 0)
    colors.SetColor(2, 'A', 0.1, 0.7, 0.6, 1)
    colors.SetColor(3, 'B', 0.9, 0.5, 0.2, 1)
    edges = json.loads((folder / 'PV.json').read_text())['edges']
    seeds = sorted(edges, key=lambda e: -e['lengthMm'])[:2]
    for number, edge in enumerate(seeds, 2):
        pts = vtk.vtkPoints()
        for xyz in edge['polylineMm']:
            pts.InsertNextPoint(xyz)
        paths = vtk.vtkCellArray()
        paths.InsertNextCell(pts.GetNumberOfPoints())
        for index in range(pts.GetNumberOfPoints()):
            paths.InsertCellPoint(index)
        poly = vtk.vtkPolyData()
        poly.SetPoints(pts)
        poly.SetLines(paths)
        node = slicer.modules.models.logic().AddModel(poly)
        node.SetName('Territory ' + str(number))
        node.SetAttribute('LiverSegments.VascTerrId', str(number))
        node.SetAttribute('LiverSegments.SegmentationId', '1')
    logic = LiverSegments.LiverSegmentsLogic()
    model = logic.build_centerline_model(colors, 1)
    output = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLSegmentationNode')
    output.SetAttribute('LiverSegments.SegmentationId', '1')
    logic.calculateVascularTerritoryMap(output, grid, seg, model, colors)
    masks = {}
    segments = output.GetSegmentation()
    for index in range(segments.GetNumberOfSegments()):
        key = segments.GetNthSegmentID(index)
        name = segments.GetSegment(key).GetName()
        masks[name] = slicer.util.arrayFromSegmentBinaryLabelmap(output, key, grid) > 0
    np.savez_compressed(folder / 'slicer-regions.npz', **masks)
    return dict(edges=[e['id'] for e in seeds], voxels={k: int(v.sum()) for k, v in masks.items()})


def volumetry(folder, liver, spacing):
    import LiverVolumetry
    plans = json.loads((folder / 'metrics.json').read_text())['spatial']['plans']
    xyz = (np.argwhere(liver) * spacing)[:, ::-1]
    results = {}
    for spec in plans:
        kind = spec['surface']['type']
        if kind not in ('plane', 'bezier'):
            continue
        grid = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLLabelMapVolumeNode')
        slicer.util.updateVolumeFromArray(grid, liver.astype('i2'))
        grid.SetSpacing(*spacing[::-1])
        patch = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLMarkupsBezierSurfaceNode')
        patch.CreateDefaultDisplayNodes()
        pts = vtk.vtkPoints()
        for x, y, z in plans[-1]['surface']['controlsMm']:
            if kind == 'plane':
                x = spec['surface']['pointMm'][0]
            pts.InsertNextPoint(x, y, z)
        patch.SetControlPointPositionsWorld(pts)
        cuts = vtk.vtkCollection()
        cuts.AddItem(patch)
        roi = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLMarkupsFiducialNode')
        for frac, label in [(0.8, 'retained'), (0.2, 'removed')]:
            x0 = np.quantile(xyz[:, 0], frac)
            candidates = xyz[np.abs(xyz[:, 0] - x0) <= spacing[2]]
            pos = candidates[np.linalg.norm(candidates - candidates.mean(axis=0), axis=1).argmin()]
            roi.AddControlPoint(vtk.vtkVector3d(*pos), label)
        table = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLTableNode')
        LiverVolumetry.LiverVolumetryLogic().computeVolume(grid, grid, None, table, roi, cuts)
        results[kind] = {table.GetTable().GetValue(i, 0).ToString():
                         float(table.GetTable().GetValue(i, 3).ToString()) for i in range(2)}
    return results


def check_distances(folder, bits, spacing):
    import Liver
    inputs = []
    for bit in [8, 1, 4, 2]:
        node = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLLabelMapVolumeNode')
        slicer.util.updateVolumeFromArray(node, ((bits & bit) > 0).astype('u1'))
        node.SetSpacing(*spacing[::-1])
        inputs.append(node)
    out = slicer.mrmlScene.AddNewNodeByClass('vtkMRMLVectorVolumeNode')
    Liver.LiverLogic().computeDistanceMaps(*inputs, out, 1)
    values = slicer.util.arrayFromVolume(out)
    result = {}
    for name in ['plane', 'bezier']:
        uv = np.load(folder / (name + '-uv.npy'))
        k, j = np.where(uv[1] != 0)
        i = uv[0, k, j]
        # Slicer measures signed distance at the closest column center. The local
        # map uses the continuous surface X and distance to the foreground set.
        ref = np.maximum(values[k, j, i][:, [0, 3, 2]], 0)
        absolute = np.abs(ref - uv[2:, k, j].T * 0.01)
        result[name] = dict(samples=len(i), maxMm=absolute.max(axis=0).tolist(),
                            p95Mm=np.percentile(absolute, 95, axis=0).tolist())
        if absolute.max() > spacing[2] / 2 + 0.006:
            raise ValueError('distance mismatch exceeds voxel rounding bound')
    return result


def run():
    root = Path(os.environ['ATLAS_RUN'])
    data = Path(os.environ['ATLAS_DATA'])
    cases = json.loads((data / 'cases.json').read_text())
    for case in ['case01', 'case02', 'case03']:
        folder = root / case
        meta = cases[case]
        spacing = np.array(meta['sp'])
        bits = np.frombuffer(gzip.decompress((data / (case + '.mask')).read_bytes()), '<u2').reshape(meta['shape'])
        result = dict(slicer=slicer.app.applicationVersion, revision=slicer.app.repositoryRevision)
        result['territory'] = compare_territory(bits & 1 > 0, spacing, folder)
        result['volumetry'] = volumetry(folder, bits & 1 > 0, spacing)
        result['distance'] = check_distances(folder, bits, spacing)
        for name, bit in [('PV', 2), ('HV', 4)]:
            tree = json.loads((folder / (name + '.json')).read_text())
            result[name] = compare_line((bits & (1 | bit)) == (1 | bit), spacing, tree)
            (folder / 'slicer.json').write_text(json.dumps(result, allow_nan=False))


try:
    run()
except Exception:
    (Path(os.environ['ATLAS_RUN']) / 'slicer-error.log').write_text(traceback.format_exc())
    slicer.util.exit(1)
else:
    slicer.util.exit(0)
