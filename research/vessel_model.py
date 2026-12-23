"""Classify 008 vessel voxels using CT and predicted vessel geometry only."""
import argparse
import gzip
import json
from pathlib import Path
from time import perf_counter

import joblib
import nibabel as nib
import numpy as np
from scipy.spatial import cKDTree
from sklearn.ensemble import ExtraTreesClassifier

from atlas.dicom import check
from atlas.graph import graph
from atlas.infer import digest
from atlas.metrics import vessels
from paired import DATA, HERE
from export import OUT, manifest, write_json


def features(ct, mask, spacing):
    points = np.argwhere(mask)
    check(len(points) >= 2, 'not enough vessel samples')
    xyz = points * spacing
    center = np.median(xyz, axis=0)
    scale = np.maximum(np.percentile(xyz, 90, axis=0) - np.percentile(xyz, 10, axis=0), 1)
    hu = ct[tuple(points.T)]
    cols = [xyz - center, (xyz - center) / scale, hu, hu - np.median(hu)]
    # Neighbor vectors describe local orientation and thickness at two scales.
    tree = cKDTree(xyz)
    for count in [12, 96]:
        distances, indices = tree.query(xyz, min(count, len(points)))
        delta = xyz[indices] - xyz[:, None, :]
        moments = np.einsum('nki,nkj->nij', delta, delta) / indices.shape[1]
        cols.extend([distances[:, -1], hu[indices].mean(axis=1), delta.mean(axis=1),
                     moments[:, 0], moments[:, 1, 1:], moments[:, 2, 2]])
    return np.column_stack(cols).astype('f4')


def input_arrays(path):
    ct = nib.load(path / 'ct.nii')
    prediction = nib.load(path / 'prediction.nii.gz')
    info = json.loads((path / 'model.json').read_text())
    check(info['task'] == 'liver_vessels' and ct.shape == prediction.shape and
          np.allclose(ct.affine, prediction.affine), 'expected native task 008')
    return np.asarray(ct.dataobj).T, np.asarray(prediction.dataobj).T == 1, np.array(ct.header.get_zooms()[::-1])


def train(run, cases):
    rows, labels = [], []
    rng = np.random.default_rng(0)
    for case in cases:
        folder = run / case
        ct, mask, spacing = input_arrays(folder)
        with np.load(folder / 'reference.npz') as refs:
            truth = refs['Portal'][mask].astype(int) + 2 * refs['Hepatic'][mask]
        x = features(ct, mask, spacing)
        for value in [1, 2]:
            indices = np.flatnonzero(truth == value)
            selected = rng.choice(indices, min(1500, len(indices)), replace=False)
            rows.append(x[selected])
            labels.append(truth[selected])
    model = ExtraTreesClassifier(n_estimators=64, min_samples_leaf=18, max_depth=18,
                                 class_weight='balanced', random_state=0, n_jobs=3)
    model.fit(np.concatenate(rows), np.concatenate(labels))
    return model


def infer(model, ct, mask, spacing):
    scores = model.predict_proba(features(ct, mask, spacing))
    output = np.zeros_like(mask, dtype='u1')
    output[mask] = np.where(scores.max(axis=1) >= 0.60, model.classes_[scores.argmax(axis=1)], 3)
    return output


def evaluate(result, refs, spacing, folder):
    liver = refs['Liver']
    scores = {}
    for code, system, name in [(1, 'PV', 'Portal'), (2, 'HV', 'Hepatic')]:
        pred = result == code
        target = refs[name]
        metrics = vessels(liver, target, np.zeros_like(liver), pred)
        tree = graph(pred, spacing, system)
        tree.update(mode='auto', method='008 + ExtraTrees + Lee-26')
        (folder / (system + '.json')).write_text(json.dumps(tree))
        scores[system] = dict(dice=metrics['vesselDice'], clDice=metrics['clDice'],
                              recall=metrics['centerRecall'], precision=metrics['centerPrecision'],
                              components=tree['components'], edges=len(tree['edges']))
    scores['unknownMl'] = float(np.count_nonzero((result == 3) & liver) * np.prod(spacing) / 1000)
    return scores


def main(train_run, test_run, destination):
    start = perf_counter()
    fixtures = json.loads((HERE / 'fixtures.json').read_text())
    # IDC ordinal 5 was used in the native smoke test.
    training = [f'case{i:04}' for i in range(1, 42) if i != 5]
    check(not set(training).intersection(fixtures.values()), 'training and development overlap')
    training_hashes = {case: digest(train_run / case / 'ct.nii') for case in training}
    check(len(set(training_hashes.values())) == len(training), 'duplicate training image')
    destination.mkdir(exist_ok=True, parents=True)
    model = train(train_run, training)
    joblib.dump(model, destination / 'model.joblib')
    checksum = digest(destination / 'model.joblib')
    print('Fitted', len(training), 'patients in', round(perf_counter() - start), 's', flush=True)
    paired = json.loads((test_run / 'config.json').read_text())
    check(set(fixtures.values()) <= set(paired['cases']), 'incomplete test list')
    data = json.loads((DATA / 'cases.json').read_text())
    results = {}
    for case, alias in fixtures.items():
        folder = destination / case
        folder.mkdir(exist_ok=True)
        source = test_run / alias
        check(digest(source / 'ct.nii') not in training_hashes.values(), 'overlapping input')
        pred = infer(model, *input_arrays(source))
        np.savez_compressed(folder / 'prediction.npz', mask=pred)
        spacing = np.array(data[case]['sp'])
        with np.load(source / 'reference.npz') as refs:
            result = evaluate(pred, refs, spacing, folder)
            # Align for the display pack only, after full-grid classification.
            liver = refs['Liver']
        shape = data[case]['shape']
        bits = np.frombuffer(gzip.decompress((DATA / (case + '.mask')).read_bytes()), '<u2').reshape(shape)
        offset = np.argwhere(liver).min(axis=0) - np.argwhere(bits & 1).min(axis=0)
        crop = tuple(slice(int(k), int(k + n)) for k, n in zip(offset, shape))
        check(np.array_equal(liver[crop], bits & 1 > 0), 'crop mismatch')
        results[case] = result
        (folder / 'preview.bits').write_bytes(gzip.compress(pred[crop].tobytes(), mtime=0))
        print(case, result['PV']['dice'], result['HV']['dice'], flush=True)
    record = dict(training=training_hashes, development=fixtures, sha256=checksum,
                  settings=model.get_params(), seconds=perf_counter() - start, scores=results)
    (destination / 'metrics.json').write_text(json.dumps(record, indent=2))
    for case in fixtures:
        (OUT / (case + '-split.bits')).write_bytes((destination / case / 'preview.bits').read_bytes())
    write_json('split.json', dict(mode='auto', trainingCases=len(training), sha256=checksum,
                                  threshold=0.60, scores=results))
    manifest()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('train_run', type=Path)
    parser.add_argument('test_run', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    main(args.train_run, args.test_run, args.destination)
