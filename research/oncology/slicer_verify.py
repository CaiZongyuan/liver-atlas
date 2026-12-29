"""Run inside 3D Slicer with ATLAS_TRACK_RUN set to a local L30 run."""
import json
import os
from pathlib import Path
import traceback

import numpy as np
import slicer
import vtk


def verify(folder):
    record = json.loads((folder / 'case.json').read_text())
    report = dict(slicer=slicer.app.applicationVersion, anatomicalReview='pending')
    for visit in ('baseline', 'followup'):
        expected = record[visit]
        affine = np.diag([-1., -1., 1., 1.]) @ np.asarray(expected['ijkToLpsMm'])
        differences = []
        for kind in ('ct', 'liver', 'components'):
            node = slicer.util.loadVolume(str(folder / f'{visit}-{kind}.nrrd'))
            try:
                matrix = vtk.vtkMatrix4x4()
                node.GetIJKToRASMatrix(matrix)
                error = np.abs(slicer.util.arrayFromVTKMatrix(matrix) - affine).max()
                array = slicer.util.arrayFromVolume(node)
                if error > 1e-4 or list(array.shape) != expected['shape']:
                    raise ValueError('grid mismatch')
                differences.append(float(error))
                if kind == 'components':
                    counts = np.bincount(array.ravel())[1:].tolist()
                    if counts != [c['voxels'] for c in expected['components']]:
                        raise ValueError('component counts differ')
                if kind == 'liver':
                    volume = np.count_nonzero(array) * np.prod(node.GetSpacing()) / 1000
                    if abs(volume - expected['liverMl']) > 1e-5:
                        raise ValueError('liver volume mismatch')
                del array
            finally:
                slicer.mrmlScene.RemoveNode(node)
        report[visit] = dict(maxAffineDifference=max(differences), countsVerified=True)
    return report


root = Path(os.environ['ATLAS_TRACK_RUN'])
try:
    results = {f.parent.name: verify(f.parent) for f in root.glob('*/case.json')}
    if len(results) != 3:
        raise ValueError('expected three pairs')
    (root / 'slicer-qc.json').write_text(json.dumps(results, indent=2))
    slicer.util.exit(0)
except Exception:
    (root / 'slicer-failure.log').write_text(traceback.format_exc())
    slicer.util.exit(1)
