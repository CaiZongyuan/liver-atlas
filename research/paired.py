"""Fixed ten-patient comparison and voxel-level alignment to legacy masks."""
import argparse
import csv
import gzip
import json
from pathlib import Path

import numpy as np

from atlas.dicom import check
from compare import read_case

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / 'public' / 'data'


def align(case, meta, path, old, new):
    bits = np.frombuffer(gzip.decompress((DATA / (case + '.mask')).read_bytes()), '<u2').reshape(meta['shape'])
    liver = bits & 1 > 0
    with np.load(path / 'reference.npz') as refs:
        reference = refs['Liver']
        target = np.zeros_like(reference)
        for name in refs.files:
            if name.startswith('Tumor_'):
                target |= refs[name]
    offset = np.argwhere(reference).min(axis=0) - np.argwhere(liver).min(axis=0)
    crop = tuple(slice(start, start + size) for start, size in zip(offset, bits.shape))
    check(np.all(offset >= 0) and np.array_equal(reference[crop], liver)
          and reference.sum() == liver.sum() and np.array_equal(target[crop], bits & 8 > 0)
          and target.sum() == np.count_nonzero(bits & 8), 'legacy crop mismatch')
    legacy = np.zeros_like(reference)
    legacy[crop] = bits & 32 > 0
    return dict(offsetKji=offset.tolist(), changed008Voxels=int(np.count_nonzero(old ^ legacy)),
                outside008=int(old.sum() - old[crop].sum()), outside591=int(new.sum() - new[crop].sum()))


def paired(old_run, new_run):
    fixtures = json.loads((HERE / 'fixtures.json').read_text())
    metadata = json.loads((DATA / 'cases.json').read_text())
    rows = []
    for case, alias in fixtures.items():
        a, old, pa = read_case(old_run, alias, 'liver_vessels')
        b, new, pb = read_case(new_run, alias, 'liver_lesions')
        check(a['ctSha256'] == b['ctSha256'] and a['segSha256'] == b['segSha256'], 'unpaired input')
        row = dict(case=case, alias=alias, **align(case, metadata[case], old_run / alias, pa, pb))
        for key, metrics, info in [('008', old, a), ('591', new, b)]:
            for field in ('dice', 'hd95Mm', 'surfaceDice2mm', 'predMl'):
                row[field + key] = metrics[field]
            for field in ('tp', 'fp', 'fn'):
                row[field + key] = metrics['iou0.1'][field]
            row['seconds' + key] = info['model']['seconds']
            peak = info['model'].get('peakTorchBytes')
            row['peakMiB' + key] = peak / 2**20 if peak is not None else None
        rows.append(row)
    rng = np.random.default_rng(0)
    indices = rng.integers(len(rows), size=(5000, len(rows)))
    summary = {}
    for field in ('dice', 'hd95Mm', 'surfaceDice2mm', 'fp', 'tp', 'fn', 'seconds', 'peakMiB'):
        values = np.array([[row[field + k] for k in ('008', '591')] for row in rows], dtype=float)
        if not np.isfinite(values).all():
            continue
        delta = values[:, 1] - values[:, 0]
        summary[field] = dict(means=values.mean(axis=0).tolist(), delta=float(delta.mean()),
                              paired95=np.percentile(delta[indices].mean(axis=1), [2.5, 97.5]).tolist())
    with (new_run / 'paired.csv').open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    results = dict(runs=[old_run.name, new_run.name], seed=0, repeats=5000, summary=summary, cases=rows)
    (new_run / 'paired.json').write_text(json.dumps(results, indent=2, allow_nan=False))
    print(summary)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('old', type=Path)
    parser.add_argument('new', type=Path)
    args = parser.parse_args()
    paired(args.old, args.new)
