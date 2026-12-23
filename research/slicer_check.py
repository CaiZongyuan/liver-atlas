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
