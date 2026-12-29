"""Audit teaching graphs and derive wide, tie-aware geometric territories on the reference crop."""
from collections import defaultdict
import gzip
import hashlib
import json
import argparse

import numpy as np
from scipy.spatial import cKDTree
from skimage.graph import MCP_Geometric

from .__main__ import DATA, ROOT, write
from .dicom import check
from .graph import graph
from .infer import digest
from .plan import load_case

SYSTEMS = ('PV', 'HV')
TOLERANCE = 1e-8


def bridges(tree):
    """An alternate path (including a parallel edge) precludes a unique downstream path."""
    adjacent = defaultdict(list)
    for edge in tree['edges']:
        a, b = edge['source'], edge['target']
        adjacent[a].append((b, edge['id']))
        adjacent[b].append((a, edge['id']))
    result = []
    for edge in tree['edges']:
        seen = {edge['source']}
        stack = list(seen)
        while stack:
            for node, key in adjacent[stack.pop()]:
                if node not in seen and key != edge['id']:
                    stack.append(node)
                    seen.add(node)
        if edge['target'] not in seen:
            result.append(edge['id'])
    return result


def seeds(tree):
    owners = defaultdict(set)
    for i, edge in enumerate(tree['edges'], 1):
        for point in edge['kji']:
            owners[tuple(point)].add(i)
    for node in tree['nodes']:
        owners.setdefault(tuple(node['kji']), set())
    dtype = '<u2' if len(tree['edges']) <= 65535 else '<u4'
    codes = np.array([next(iter(ids)) if len(ids) == 1 else 0 for ids in owners.values()], dtype=dtype)
    return np.array(list(owners), dtype=int).reshape(-1, 3), codes


def voronoi(roi, spacing, points, codes):
    values = np.zeros(len(roi), dtype=codes.dtype)
    qc = dict(sameEdgeTies=0, ambiguousTies=0)
    if not len(points):
        return values, qc
    index = cKDTree(points * spacing)
    for start in range(0, len(roi), 100000):
        query = roi[start:start + 100000] * spacing
        distance, pair = index.query(query, k=2)
        block = codes[pair[:, 0]]
        ties = np.flatnonzero(distance[:, 1] - distance[:, 0] <= TOLERANCE)
        groups = index.query_ball_point(query[ties], distance[ties, 0] + TOLERANCE)
        for n, group in zip(ties, groups):
            if block[n] and all(codes[j] == block[n] for j in group):
                qc['sameEdgeTies'] += 1
            else:
                qc['ambiguousTies'] += 1
                block[n] = 0
        values[start:start + len(block)] = block
    return values, qc


def geodesic(liver, spacing, points, codes):
    """Six-neighbor in-liver paths. Propagate all tied owners, including unknown seeds."""
    if not len(points):
        return np.zeros(liver.sum(), dtype=codes.dtype)
    field = MCP_Geometric(np.where(liver, 1., -1.), sampling=tuple(spacing), fully_connected=False)
    costs, _ = field.find_costs(points.tolist())
    costs = np.ascontiguousarray(costs)
    flat = costs.ravel()
    order = np.flatnonzero(np.isfinite(flat))
    order = order[np.argsort(flat[order])]
    # No predecessor lies in the same bucket because every step costs at least min(spacing).
    cuts = np.searchsorted(flat[order], np.arange(0, flat[order[-1]] + 2 * spacing.min(), spacing.min() * .9))
    labels = np.zeros(liver.size, dtype=codes.dtype)
    labels[np.ravel_multi_index(points.T, liver.shape)] = codes
    steps = [(stride // costs.itemsize, step, width) for stride, step, width in zip(costs.strides, spacing, costs.shape)]
    for start, end in zip(cuts[1:-1], cuts[2:]):
        ids = order[start:end]
        seen = np.zeros(len(ids), bool)
        assigned = np.zeros(len(ids), dtype=codes.dtype)
        for stride, step, width in steps:
            coordinate = ids // stride % width
            for sign in [-1, 1]:
                previous = ids + sign * stride
                valid = (coordinate + sign >= 0) & (coordinate + sign < width)
                loc = np.flatnonzero(valid)
                loc = loc[np.abs(flat[previous[loc]] + step - flat[ids[loc]]) <= TOLERANCE]
                value = labels[previous[loc]]
                assigned[loc] = np.where(seen[loc] & (assigned[loc] != value), 0, value)
                seen[loc] = True
        check(seen.all(), 'missing geodesic predecessor')
        labels[ids] = assigned
    return labels[liver.ravel()]


def graph_comparison(reference, prediction, spacing):
    def centers(tree):
        points = {tuple(p): r for edge in tree['edges'] for p, r in zip(edge['kji'], edge['radiusMm'])}
        return np.array(list(points)).reshape(-1, 3) * spacing, np.array(list(points.values()))
    ref, radius = centers(reference)
    auto, _ = centers(prediction)
    if not len(ref) or not len(auto):
        return dict(status='empty')
    index = cKDTree(auto)
    distance = index.query(ref)[0]
    matched = []
    for edge in reference['edges']:
        nearest = index.query(np.array(edge['kji']) * spacing)[0]
        matched.append(float(np.mean(nearest <= 2)))
    bands = [radius < 2, (radius >= 2) & (radius < 4), radius >= 4]
    return dict(referencePoints=len(ref), predictionPoints=len(auto),
                coverage2mmByRadius=[float(np.mean(distance[m] <= 2)) if m.any() else None for m in bands],
                edgeCoverage2mm=matched, edgesAtLeastHalfCovered=sum(n >= .5 for n in matched),
                p95ReferenceToAutoMm=float(np.percentile(distance, 95)),
                p95AutoToReferenceMm=float(np.percentile(cKDTree(ref).query(auto)[0], 95)))


def derive(case, output, experiments):
    inputs = load_case(case)
    liver, spacing = inputs.liver, inputs.spacing
    roi = np.argwhere(liver)
    v2 = DATA / 'v2'
    path = v2 / f'{case}-graph.json'
    bundle = json.loads(path.read_bytes())
    source = json.loads((v2 / 'manifest.json').read_bytes())['sha256']
    split = v2 / f'{case}-split.bits'
    baseline = v2 / f'{case}-regions.bits'
    for asset in (path, split, baseline):
        check(digest(asset) == source[asset.name], 'stale v2 file')
    model = json.loads((v2 / 'split.json').read_bytes())
    check(model['mode'] == 'auto' and digest(v2 / 'split.json') == source['split.json'], 'wrong split model')
    predicted = np.frombuffer(gzip.decompress(split.read_bytes()), 'u1').reshape(liver.shape)
    legacy = np.frombuffer(gzip.decompress(baseline.read_bytes()), 'u1').reshape((3,) + liver.shape)
    info = dict(version=3, mode='reference', caseId=case, method='Lee-26 / nearest distinct owner v1',
                graphSha256=digest(path), **inputs.refs, grid=inputs.context()['grid'], liverVoxels=len(roi),
                auto=dict(mode='auto', splitSha256=digest(split), modelSha256=model['sha256']), systems={})
    layers = []
    study = {}
    for i, system in enumerate(SYSTEMS):
        tree = bundle[system]['tree']
        check(tree['system'] == system and tree['mode'] == 'reference' and tree['root'] is None, 'wrong tree')
        points, codes = seeds(tree)
        check(liver[tuple(points.T)].all(), 'seed outside liver')
        values, qc = voronoi(roi, spacing, points, codes)
        qc['changedFromV2'] = int(np.count_nonzero(values != legacy[i][liver]))
        table = np.bincount(9 * values.astype('i8') + inputs.segments[liver],
                            minlength=9 * (len(tree['edges']) + 1)).reshape(-1, 9)[:, 1:]
        check(table.sum() == len(roi), 'territory volume mismatch')
        layers.append(values.tobytes())
        auto = graph(predicted == i + 1, spacing, system)
        auto.update(mode='auto', method='008 + ExtraTrees + Lee-26, cropped')
        comparison = graph_comparison(tree, auto, spacing)
        info['systems'][system] = dict(dtype=values.dtype.str, bridgeIds=bridges(tree), root=None,
                                      bySegmentVoxels=table.tolist(), qc=qc,
                                      auto=dict(components=auto['components'], edges=len(auto['edges']),
                                                cycleRank=auto['cycleRank'], root=None, comparison=comparison))
        if experiments:
            alternative = geodesic(liver, spacing, points, codes)
            longest = max(range(len(tree['edges'])), key=lambda n: tree['edges'][n]['lengthMm'])
            chosen = codes == longest + 1
            shifted = points * spacing
            shifted[chosen, 2] += 2
            moved = voronoi(roi * spacing, np.ones(3), shifted, codes)[0]
            dropped = voronoi(roi, spacing, points[~chosen], codes[~chosen])[0]
            study[system] = dict(geodesicUnknown=int(np.count_nonzero(alternative == 0)),
                                 geodesicChanged=int(np.count_nonzero(alternative != values)),
                                 perturbed=tree['edges'][longest]['id'],
                                 shifted2mmChanged=int(np.count_nonzero(moved != values)),
                                 deletionChanged=int(np.count_nonzero(dropped != values)))
        print(case, system, qc, flush=True)
    packed = output / f'{case}.bits'
    packed.write_bytes(gzip.compress(b''.join(layers), mtime=0))
    info['territorySha256'] = digest(packed)
    (output / f'{case}.json').write_bytes(json.dumps(info, separators=(',', ':'), allow_nan=False).encode())
    return study


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--experiments', action='store_true')
    args = parser.parse_args()
    output = DATA / 'v3'
    output.mkdir(exist_ok=True)
    summary = {case: derive(case, output, args.experiments) for case in ['case01', 'case02', 'case03']}
    if args.experiments:
        (ROOT / 'runs').mkdir(exist_ok=True)
        write(ROOT / 'runs' / 'territory-study.json', summary)


if __name__ == '__main__':
    main()
