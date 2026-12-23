"""Isolated TotalSegmentator worker. The only image input is the CT."""
from importlib.metadata import version
import hashlib
import json
import os
from pathlib import Path
import random
import sys
from time import perf_counter

import numpy as np


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def predict(ct, task, destination, weights, device):
    registry = json.loads(Path(__file__).with_name('models.json').read_text())
    if version('TotalSegmentator') != registry['version']:
        raise RuntimeError('TotalSegmentator version mismatch')
    hashes = {}
    for dataset, expected in registry[task].items():
        files = list(weights.glob(f'Dataset{dataset}_*/*/fold_0/checkpoint_final.pth'))
        if len(files) != 1 or digest(files[0]) != expected:
            raise RuntimeError(f'missing or mismatched checkpoint {dataset}')
        hashes[dataset] = expected

    home = destination / 'config'
    home.mkdir()
    (home / 'config.json').write_text(json.dumps(dict(
        send_usage_stats=False, prediction_counter=0, totalseg_id='local')))
    os.environ['TOTALSEG_HOME_DIR'] = str(home.resolve())
    os.environ['TOTALSEG_WEIGHTS_PATH'] = str(weights.resolve())
    import torch
    import nibabel as nib
    from totalsegmentator.python_api import totalsegmentator

    if device == 'gpu' and not torch.cuda.is_available():
        raise RuntimeError('CUDA unavailable')
    random.seed(0)
    np.random.seed(0)
    torch.manual_seed(0)
    start = perf_counter()
    image = totalsegmentator(ct, task=task, device=device, ml=True, nr_thr_saving=1)
    nib.save(image, destination / 'prediction.nii.gz')
    metadata = dict(task=task, weights=hashes, seed=0, device=device,
                    seconds=perf_counter() - start, dependencies={
                        name: version(name) for name in ['TotalSegmentator', 'nnunetv2', 'torch', 'numpy', 'nibabel']})
    if device == 'gpu':
        metadata.update(gpu=torch.cuda.get_device_name(), peakTorchBytes=torch.cuda.max_memory_allocated())
    (destination / 'model.json').write_text(json.dumps(metadata, indent=2))


if __name__ == '__main__':
    _, source, task, folder, weights, device = sys.argv
    predict(Path(source), task, Path(folder), Path(weights), device)
