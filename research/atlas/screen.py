"""Screen the cached native CRLM masks for planning evidence without rerunning inference."""
import argparse
from collections import Counter
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

from .__main__ import CODE, ROOT, write
from .dicom import check, InputError
from .graph import compress
from .infer import digest


def topology(mask):
    bounds = ndi.find_objects(mask, max_label=1)[0]
    if bounds is None:
        return dict(components=0, edges=0, cycleRank=0, root=None)
    points = skeletonize(mask[bounds], method='lee')
    _, count = ndi.label(points, np.ones((3, 3, 3)))
    nodes, edges = compress(np.argwhere(points))
    return dict(components=count, edges=len(edges), cycleRank=len(edges) - len(nodes) + count, root=None)


def screen(folder, record):
    check(record['mode'] == 'auto' and record['model']['task'] == 'liver_vessels', 'expected cached task 008')
    for file in ['reference.npz', 'metrics.json']:
        check(digest(folder / file) == record['outputs'][file], 'stale cached evidence')
    metrics = json.loads((folder / 'metrics.json').read_text())
    with np.load(folder / 'reference.npz') as masks:
        liver = masks['Liver']
        check(list(liver.shape) == record['shapeKji'] and liver.any(), 'invalid liver')
        labels = [key for key in masks.files if key.startswith('Tumor_')]
        count = sum(bool((masks[key] & liver).any()) for key in labels)
        pv = topology(masks['Portal'] & liver)
        hv = topology(masks['Hepatic'] & liver)
    return dict(labels=len(labels), inLiverLabels=count, PV=pv, HV=hv, sliceMm=record['spacingKjiMm'][0],
                pvCoverage008=metrics['pvCoverage'], hvCoverage008=metrics['hvCoverage'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    args = parser.parse_args()
    path = args.run / 'manifest.json'
    manifest = json.loads(path.read_text())
    records = {row['case']: row for row in manifest['results']}
    check(len(records) == len(manifest['results']), 'duplicate case')
    fixtures = set(json.loads((CODE.parent / 'fixtures.json').read_text()).values())
    destination = ROOT / 'runs' / ('planning-screen-' + args.run.name)
    destination.mkdir(parents=True, exist_ok=True)
    rows, failures = [], []
    for i in range(1, 198):
        case = f'case{i:04}'
        split = 'development' if case in fixtures else 'training' if i <= 41 and i != 5 else 'exploratory'
        try:
            check(case in records, 'missing run entry')
            row = screen(args.run / case, records[case])
            rows.append(dict(case=case, split=split, **row))
        except Exception as exc:
            reason = str(exc) if isinstance(exc, InputError) else type(exc).__name__
            failures.append(dict(case=case, reason=reason))
        if i % 20 == 0:
            print(i, len(failures), flush=True)
    summary = dict(expected=197, screened=len(rows), failures=len(failures),
                   split=dict(Counter(r['split'] for r in rows)),
                   allLabelsInsideOrIntersect=sum(r['labels'] == r['inLiverLabels'] > 0 for r in rows),
                   hasTargetsAndBothGraphs=sum(bool(r['inLiverLabels'] and r['PV']['edges'] and r['HV']['edges'])
                                              for r in rows),
                   reviewedRootPairs=0, riskEvaluable=0, reason='no anatomical root reviews in source')
    for system in ['PV', 'HV']:
        summary[system] = dict(disconnected=sum(r[system]['components'] > 1 for r in rows),
                               cyclic=sum(r[system]['cycleRank'] > 0 for r in rows),
                               noEdges=sum(not r[system]['edges'] for r in rows))
    write(destination / 'report.json', dict(sourceSha256=digest(path), codeSha256=digest(Path(__file__)),
                                             summary=summary, rows=rows, failures=failures))
    print(destination.name, summary)
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
