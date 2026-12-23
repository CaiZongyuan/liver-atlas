"""Paired full-cohort metrics. Only aggregate cells are exported to the course."""
import argparse
import json
from pathlib import Path

import numpy as np
import nibabel as nib
from scipy import ndimage as ndi
from scipy.optimize import linear_sum_assignment

from atlas.dicom import check
from atlas.infer import digest
from export import HERE, write_json, manifest


THRESHOLDS = ['iou0.1', 'iou0.25', 'iou0.5']
VOLUMES_ML = [0, 0.01, 0.05, 0.1, 0.5, 1.0]
GROUPS = ['all', 'ten', 'others', 'thin', 'thick', 'single', 'multiple']


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def operating_points(folder, row, task, info):
    # This secondary sweep uses candidate volume as a proxy score. Re-match after
    # each filter since removing an eligible candidate can change the assignment.
    prediction = folder / 'prediction.nii.gz'
    reference = folder / 'reference.npz'
    check(all(digest(p) == info['outputs'][p.name] for p in (prediction,reference)), 'mask hash mismatch')
    pred = np.asarray(nib.load(prediction).dataobj).T == (2 if task == 'liver_vessels' else 1)
    target = np.zeros_like(pred)
    with np.load(reference) as masks:
        for name in masks.files:
            if name.startswith('Tumor_'):
                target |= masks[name]
    overlap = target & pred
    indices = []
    sizes = []
    for mask in [target, pred]:
        ids, n = ndi.label(mask, structure=np.ones((3, 3, 3)))
        indices.append(ids[overlap] - 1)
        sizes.append(np.bincount(ids[mask], minlength=n + 1)[1:])
        del ids
    counts = np.zeros((len(sizes[0]),len(sizes[1])), dtype=int)
    np.add.at(counts, tuple(indices), 1)
    iou = counts / (sizes[0][:, None] + sizes[1] - counts)
    volumes = sizes[1] * np.prod(info['spacingKjiMm']) / 1000
    result = []
    for cutoff in VOLUMES_ML:
        valid = (iou[:, volumes >= cutoff] >= 0.1).astype(int)
        hits = int(valid[linear_sum_assignment(valid, maximize=True)].sum())
        result.append([hits, valid.shape[1] - hits])
    check(result[0] == [row['iou0.1']['tp'], row['iou0.1']['fp']], 'operating point mismatch')
    return result


def load_run(folder, task):
    meta = read(folder / 'manifest.json')
    config = read(folder / 'config.json')
    check(config['task'] == task and meta['configSha256'] == digest(folder / 'config.json'), 'wrong run')
    rows = {}
    cache = folder / 'volume-sweep.json'
    cached = read(cache) if cache.exists() else {}
    code = digest(Path(__file__))
    for info in meta['results']:
        key = info['case']
        check(key not in rows and info['mode'] == 'auto' and info['model']['task'] == task, 'invalid result')
        path = folder / key / 'metrics.json'
        check(digest(path) == info['outputs']['metrics.json'], 'changed metrics')
        row = read(path)
        check(row['case'] == key, 'case mismatch')
        row.update(modelSeconds=info['model']['seconds'], vramMiB=info['model']['peakTorchBytes'] / 2**20)
        signature = [code, task, info['outputs']['prediction.nii.gz'], info['outputs']['reference.npz'],
                     info['outputs']['metrics.json'], info['spacingKjiMm']]
        if cached.get(key, {}).get('signature') != signature:
            cached[key] = dict(signature=signature, points=operating_points(folder / key, row, task, info))
        row['operatingPoints'] = cached[key]['points']
        rows[key] = (info, row)
    temp = cache.with_suffix('.tmp')
    temp.write_text(json.dumps(cached, allow_nan=False))
    temp.replace(cache)
    return rows


def groups(records, fixtures):
    bins = {key: [] for key in GROUPS}
    for key, (info, pair) in records.items():
        bins['all'].append(pair)
        bins['ten' if key in fixtures else 'others'].append(pair)
        bins['thin' if info['spacingKjiMm'][0] <= 2 else 'thick'].append(pair)
        bins['single' if len(pair[0]['targets']) == 1 else 'multiple'].append(pair)
    return bins


def paired_measure(pair_values):
    values = np.array(pair_values, dtype=float).reshape(-1, 2)
    values = values[np.isfinite(values).all(axis=1)]
    n = len(values)
    if not n:
        return dict(n=0)
    diffs = values[:, 1] - values[:, 0]
    draws = np.random.default_rng(0).choice(diffs, size=(5000, n)).mean(axis=1)
    return dict(n=n, means=values.mean(axis=0).tolist(), delta=float(diffs.mean()),
                paired95=np.percentile(draws, [2.5, 97.5]).tolist())


def summarize(pairs):
    result = dict(n=len(pairs))
    for field in ['dice', 'hd95Mm', 'surfaceDice2mm', 'modelSeconds', 'vramMiB']:
        result[field] = paired_measure([[row[field] for row in pair] for pair in pairs])
    result['empty'] = [sum(not pair[i]['candidates'] for pair in pairs) for i in range(2)]
    result['targets'] = sum(len(pair[0]['targets']) for pair in pairs)
    result['froc'] = np.sum([[row['operatingPoints'] for row in pair] for pair in pairs], axis=0).tolist()
    for threshold in THRESHOLDS:
        metrics = []
        for i in range(2):
            rows = [pair[i] for pair in pairs]
            counts = {key: sum(row[threshold][key] for row in rows) for key in ['tp','fp','fn']}
            # Equivalent-sphere diameter is a volume-based grouping, not a measured long axis.
            sizes = [[0, 0] for _ in range(3)]
            for row in rows:
                matched = {item['target'] for item in row[threshold]['matches']}
                for item in row['targets']:
                    diameter = (6000 * item['volumeMl'] / np.pi) ** (1/3)
                    group = int(diameter > 10) + int(diameter > 20)
                    sizes[group][0] += int(item['id'] in matched)
                    sizes[group][1] += 1
            metrics.append(dict(**counts, sizes=sizes))
        result[threshold] = metrics
    return result


def evaluate(old, new, expected, fixtures):
    check(set(old) == set(new) == expected, 'incomplete run or missing pair')
    records = {}
    images = set()
    for case in sorted(expected):
        a, first = old[case]
        b, second = new[case]
        for field in ['ctSha256', 'segSha256', 'spacingKjiMm', 'shapeKji']:
            check(a[field] == b[field], 'unpaired input')
        check(a['ctSha256'] not in images and first['targets'] == second['targets'], 'duplicate or mismatched targets')
        images.add(a['ctSha256'])
        records[case] = (a, [first, second])
    return {key: summarize(pairs) for key, pairs in groups(records, fixtures).items() if pairs}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('old', type=Path)
    parser.add_argument('new', type=Path)
    parser.add_argument('--publish', action='store_true')
    args = parser.parse_args()
    old = load_run(args.old, 'liver_vessels')
    new = load_run(args.new, 'liver_lesions')
    expected = {f'case{n:04}' for n in range(1, 198)}
    fixtures = set(read(HERE / 'fixtures.json').values())
    data = evaluate(old, new, expected, fixtures)
    output = dict(mode='auto', samplingUnit='patient', draws=5000, seed=0, cutoffsMl=VOLUMES_ML,
                  sources=[digest(folder / 'manifest.json') for folder in (args.old,args.new)], groups=data)
    (args.new / 'cohort.json').write_text(json.dumps(output, indent=2, allow_nan=False))
    if args.publish:
        write_json('cohort.json', output)
        manifest()
    print(data['all'])


if __name__ == '__main__':
    main()
