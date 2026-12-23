"""Undirected reference skeletons. Points are voxel centers in the cropped grid."""
from collections import defaultdict

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize


def compress(points):
    neighbors = [set() for point in points]
    for a, b in cKDTree(points).query_pairs(np.sqrt(3) + 1e-8):
        neighbors[a].add(b)
        neighbors[b].add(a)
    nodes = {i for i, links in enumerate(neighbors) if len(links) != 2}
    remaining = [links.copy() for links in neighbors]
    paths = []
    # Visit ordinary nodes first. Every remaining degree-two component is a ring.
    for start in sorted(nodes) + list(range(len(points))):
        if not remaining[start]:
            continue
        nodes.add(start)
        while remaining[start]:
            path = [start]
            here = start
            while remaining[here]:
                other = min(remaining[here])
                remaining[here].remove(other)
                remaining[other].remove(here)
                path.append(other)
                here = other
                if here in nodes:
                    break
            paths.append(path)
    return {i: len(neighbors[i]) for i in sorted(nodes)}, paths


def graph(mask, spacing, system):
    skeleton = skeletonize(mask, method='lee')
    components, count = ndi.label(skeleton, structure=np.ones((3, 3, 3)))
    points = np.argwhere(skeleton)
    groups = components[tuple(points.T)]
    main = int(np.argmax(np.bincount(groups))) if len(groups) else None
    degrees, paths = compress(points)
    xyz = (points * spacing)[:, ::-1]
    radius = ndi.distance_transform_edt(np.pad(mask, 1), sampling=spacing)[tuple((points + 1).T)]
    types = {0: 'isolated', 1: 'endpoint', 2: 'ring anchor'}
    nodes = [dict(id=i, type=types.get(d, 'junction'), degree=d, component=int(groups[i]),
                  kji=points[i].tolist(), xyzMm=xyz[i].tolist()) for i, d in degrees.items()]
    edges = []
    for index, path in enumerate(paths, 1):
        flags = []
        if groups[path[0]] != main:
            flags.append('outsideLargestComponent')
        if path[0] == path[-1]:
            flags.append('loop')
        if len(path) == 2:
            flags.append('singleStep')
        length = np.linalg.norm(np.diff(xyz[path], axis=0), axis=1).sum()
        edges.append(dict(id=f'{system}-{index}', source=path[0], target=path[-1],
                          kji=points[path].tolist(), polylineMm=xyz[path].tolist(),
                          lengthMm=float(length), radiusMm=radius[path].tolist(), qcFlags=flags))
    return dict(system=system, mode='reference', method='Lee-26', root=None, directed=False,
                coordinates='crop-local XYZ mm', components=count, nodes=nodes, edges=edges,
                cycleRank=len(edges) - len(nodes) + count)


def territories(liver, tree, spacing):
    # Only uniquely owned skeleton samples can vote. Zero records ambiguous territory.
    owners = defaultdict(set)
    for index, edge in enumerate(tree['edges'], 1):
        for point in edge['kji']:
            owners[tuple(point)].add(index)
    for node in tree['nodes']:
        owners.setdefault(tuple(node['kji']), set())
    labels = np.zeros(liver.shape, dtype=np.int32)
    if not owners:
        return labels
    index = cKDTree(np.array(list(owners)) * spacing)
    codes = np.array([next(iter(ids)) if len(ids) == 1 else 0 for ids in owners.values()])
    roi = np.argwhere(liver)
    for offset in range(0, len(roi), 100000):
        points = roi[offset:offset + 100000]
        distances, pair = index.query(points * spacing, k=2)
        # Even equal-distance neighbors on the same edge are conservatively excluded.
        unique = distances[:, 1] - distances[:, 0] > 1e-8
        labels[tuple(points[unique].T)] = codes[pair[unique, 0]]
    return labels


def classify_edges(tree, removed):
    crossing, inside = [], []
    for edge in tree['edges']:
        values = removed[tuple(np.array(edge['kji']).T)]
        if values.all():
            inside.append(edge['id'])
        elif values.any():
            crossing.append(edge['id'])
    return dict(crossed=crossing, fullyRemoved=inside)
