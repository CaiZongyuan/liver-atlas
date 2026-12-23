"""Check source artifacts before deriving paired metrics or teaching previews."""
import json

import nibabel as nib
import numpy as np

from atlas.dicom import check
from atlas.infer import digest


def read_case(run, case, task):
    manifest = json.loads((run / 'manifest.json').read_text())
    info = next((item for item in manifest['results'] if item['case'] == case), None)
    check(info and info['mode'] == 'auto' and info['model']['task'] == task, 'expected paired automatic runs')
    for name in ['ct.nii', 'prediction.nii.gz', 'reference.npz', 'metrics.json']:
        check(digest(run / case / name) == info['outputs'][name], 'modified run artifact')
    metrics = json.loads((run / case / 'metrics.json').read_text())
    pred = np.asarray(nib.load(run / case / 'prediction.nii.gz').dataobj).T
    return info, metrics, pred == (2 if task == 'liver_vessels' else 1)
