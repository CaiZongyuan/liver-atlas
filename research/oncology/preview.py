"""Create local-only review volumes from an audited L30 run. Never copy these into public/."""
import argparse
import base64
import gzip
import json
from pathlib import Path

import numpy as np
import SimpleITK as sitk

from ..atlas.__main__ import write
from ..atlas.dicom import check
from .audit import evaluate
from .sources import RUNS
from .tracking_data import PAIRS


def pack(image, grid, tx, is_ct=False):
    method = sitk.sitkLinear if is_ct else sitk.sitkNearestNeighbor
    aligned = sitk.Resample(image, grid, tx, method, -1024 if is_ct else 0)
    data = sitk.GetArrayFromImage(aligned)
    if is_ct:
        data = np.clip((data + 150) * (255/400), 0, 255)
    check(data.min() >= 0 and data.max() < 256, 'preview label overflow')
    return data.astype('u1')


def review_pair(folder):
    row = json.loads((folder / 'case.json').read_text())
    baseline = sitk.ReadImage(str(folder / 'baseline-liver.nrrd'))
    stats = sitk.LabelShapeStatisticsImageFilter()
    stats.Execute(baseline)
    center = stats.GetCentroid(1)
    grid = sitk.Image([128,112,84], sitk.sitkUInt8)
    grid.SetSpacing([3.]*3)
    grid.SetOrigin([v-1.5*(n-1) for v,n in zip(center, grid.GetSize())])
    output = dict(shape=list(reversed(grid.GetSize())), alias=row['caseAlias'], acquisition=row['acquisition'],
                  ambiguous=row['baseline']['ambiguousFrames']+row['followup']['ambiguousFrames'],
                  visits=[], methods={})
    for visit in ('baseline','followup'):
        measurements = row[visit]['components']
        output['visits'].append([dict(id=m['id'],volumeMl=m['volumeMl'],diameterMm=m['diameterMm'])
                                 for m in measurements])
        images = [sitk.ReadImage(str(folder / f'{visit}-{key}.nrrd')) for key in ('ct','liver','components')]
        methods = ['baseline'] if visit == 'baseline' else row['methods']
        for name in methods:
            tx = sitk.Transform() if name == 'baseline' else sitk.ReadTransform(str(folder / (name+'.h5')))
            ct, liver, labels = [pack(image,grid,tx,i == 0) for i,image in enumerate(images)]
            overlay = np.where(liver, 1, 0).astype('u1')
            check(labels.max() < 255, 'preview label overflow')
            overlay[labels > 0] = labels[labels > 0]+1
            stream = gzip.compress(ct.tobytes()+overlay.tobytes(), mtime=0)
            method = dict(bytes=base64.b64encode(stream).decode('ascii'))
            if name != 'baseline':
                values = row['methods'][name]
                method.update(matches=values['matches'], dice=values['liverDice'], folds=values['foldedVoxels'])
            output['methods'][name] = method
    return output


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path, required=True)
    folder = parser.parse_args().run.resolve()
    check(folder.is_relative_to(RUNS.resolve()), 'expected a local run folder')
    check(evaluate(folder)['evidence'] == 'auto', 'expected lesson 30')
    sitk.ProcessObject.SetGlobalDefaultNumberOfThreads(1)
    output = [review_pair(folder / alias) for alias in PAIRS]
    write(folder / 'local-preview.json', output)
