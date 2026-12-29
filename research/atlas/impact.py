"""Geometric branch events and conservative, review-dependent estimates on retained tissue."""
from collections import defaultdict
import gzip
import hashlib
import json

import numpy as np

from .__main__ import DATA
from .dicom import check
from .infer import digest

SYSTEMS = ('PV', 'HV')


def load_layers(inputs):
    case = inputs.case_id
    files = DATA / 'v3'
    raw = (files / f'{case}.json').read_bytes()
    meta = json.loads(raw)
    check(meta['version'] == 3 and meta['mode'] == 'reference' and meta['caseId'] == case
          and meta['grid'] == inputs.context()['grid']
          and all(meta[key] == val for key, val in inputs.refs.items()), 'wrong territory inputs')
    source = DATA / 'v2' / f'{case}-graph.json'
    packed = files / f'{case}.bits'
    check(digest(source) == meta['graphSha256'] and digest(packed) == meta['territorySha256'], 'stale vascular data')
    bundle = json.loads(source.read_bytes())
    stream = gzip.decompress(packed.read_bytes())
    offset = 0
    layers = {}
    count = int(inputs.liver.sum())
    for key in SYSTEMS:
        info = meta['systems'][key]
        tree = bundle[key]['tree']
        check(tree['mode'] == 'reference' and tree['system'] == key and info['dtype'] in ('<u2', '<u4'),
              'invalid vascular layer')
        codes = np.frombuffer(stream, dtype=info['dtype'], count=count, offset=offset)
        offset += codes.nbytes
        check(codes.max() <= len(tree['edges']), 'unmapped territory ID')
        layers[key] = dict(tree=tree, codes=codes, bridgeIds=info['bridgeIds'])
    check(offset == len(stream) and count == meta['liverVoxels'], 'invalid territory length')
    inputs.refs['vascularSha256'] = hashlib.sha256(raw).hexdigest()
    inputs.layers = layers


def rooted(layer, reviews):
    """Follow only explicitly reviewed bridges. All other branches keep unknown direction."""
    tree = layer['tree']
    nodes = {n['id']: n for n in tree['nodes']}
    edges = {e['id']: e for e in tree['edges']}
    valid = set(layer['bridgeIds'])
    check(isinstance(reviews, list), 'expected a list of reviews')
    components = set()
    forest = {}
    for item in reviews:
        check(isinstance(item, dict) and set(item) == {'rootId', 'edgeIds', 'evidence', 'reviewedAt'}, 'invalid review')
        root = item['rootId']
        check(type(root) is int and root in nodes and nodes[root]['degree'] > 0, 'unknown root node')
        check(all(isinstance(item[k], str) and item[k].strip() for k in ('evidence', 'reviewedAt')),
              'root evidence and review time required')
        component = nodes[root]['component']
        check(component not in components, 'competing roots in one component')
        components.add(component)
        ids = item['edgeIds']
        check(isinstance(ids, list) and ids and all(isinstance(k, str) and k in valid for k in ids)
              and len(set(ids)) == len(ids), 'review contains a cycle, duplicate or missing edge')
        adjacency = defaultdict(list)
        for key in ids:
            edge = edges[key]
            a, b = edge['source'], edge['target']
            adjacency[a].append((b, key))
            adjacency[b].append((a, key))
        stack = [(root, None, 1)]
        previous_count = len(forest)
        while stack:
            node, parent, depth = stack.pop()
            for other, key in adjacency[node]:
                if key == parent:
                    continue
                check(key not in forest, 'cyclic or duplicate review')
                forest[key] = dict(rootId=root, component=component, depth=depth, parent=parent, children=[],
                                   proximal=node, distal=other, anatomicalLabel=None)
                if parent:
                    forest[parent]['children'].append(key)
                stack.append((other, key, depth + 1))
        check(len(forest) - previous_count == len(ids), 'reviewed edge unreachable from root')
    return forest


def select_region(layer, forest, geometry, liver):
    index = {edge['id']: n for n, edge in enumerate(layer['tree']['edges'], 1)}
    selected = set(geometry['branchIds'])
    check(selected <= set(index), 'unknown PV edge')
    if geometry['includeDescendants']:
        check(selected <= set(forest), 'subtree requires a reviewed path to a root')
        for key, node in forest.items():
            if node['parent'] in selected:
                selected.add(key)
    mask = np.zeros_like(liver)
    mask[liver] = np.isin(layer['codes'], [index[k] for k in selected])
    return mask


def cells(path):
    """Parametric traversal between voxel centers. Corner-only touches have zero path length."""
    yield tuple(path[0]), None
    for start, end in zip(path, path[1:]):
        delta = np.subtract(end, start)
        times = set()
        for length in np.abs(delta):
            times.update((i + .5) / length for i in range(length))
        ordered = sorted(times) + [1.]
        for left, right in zip(ordered, ordered[1:]):
            cell = np.floor(start + delta * ((left + right) / 2) + .5).astype(int)
            yield tuple(cell), (start + delta * left).tolist()


def branch_event(path, liver, removed):
    previous = None
    crossings = []
    for point, boundary in cells(path):
        if any(v < 0 or v >= n for v, n in zip(point, liver.shape)) or not liver[point]:
            return dict(status='unknown', crossingsKji=[])
        cut = removed[point]
        if previous is not None and previous != cut:
            crossings.append(boundary)
        previous = cut
    status = 'crossing' if crossings else 'fullyRemoved' if previous else 'intact'
    return dict(status=status, crossingsKji=crossings)


def estimate(layers, forests, liver, removed, retained, unit):
    systems, masks = {}, {}
    for system in SYSTEMS:
        layer, forest = layers[system], forests[system]
        edges = layer['tree']['edges']
        events = {e['id']: branch_event(e['kji'], liver, removed) for e in edges}
        # Forest order is proximal first. Losing a reviewed parent disconnects the whole reviewed path.
        states = {None: 0}
        for key, node in forest.items():
            parent = states[node['parent']]
            status = events[key]['status']
            if parent == 2 or status == 'unknown':
                states[key] = 2
            else:
                states[key] = int(bool(parent) or status != 'intact')
        lookup = np.array([2] + [states.get(e['id'], 2) for e in edges], dtype='u1')
        classification = lookup[layer['codes']]
        risk = np.zeros_like(liver)
        unknown = np.zeros_like(liver)
        risk[liver] = classification == 1
        unknown[liver] = classification == 2
        risk &= retained
        unknown &= retained
        masks[f'retained{system}AtRiskMask'] = risk
        masks[f'retained{system}UnknownMask'] = unknown
        known = int(retained.sum() - unknown.sum())
        systems[system] = dict(knownVoxels=known, unknownMl=float(unknown.sum() * unit),
                               atRiskMl=float(risk.sum() * unit) if known else None,
                               direction='outward from inlet' if system == 'PV' else 'outward from outlet',
                               forest=forest, events=events)
    pv, hv = (masks[f'retained{s}AtRiskMask'] for s in SYSTEMS)
    unknown = masks['retainedPVUnknownMask'] | masks['retainedHVUnknownMask']
    both = all(systems[s]['knownVoxels'] for s in SYSTEMS)
    systems.update(unknownEitherMl=float(unknown.sum() * unit),
                   observedUnionMl=float((pv | hv).sum() * unit) if both else None,
                   observedIntersectionMl=float((pv & hv).sum() * unit) if both else None)
    return systems, masks
