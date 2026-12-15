"""Build the three case labs from the public atlas arrays. Requires numpy, scipy, scikit-image."""
import gzip
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import connected_components, dijkstra
from skimage.morphology import skeletonize

DATA = Path(__file__).resolve().parents[1] / 'public' / 'data'


def tree(mask, spacing, predicted, lesions):
    voxels = np.argwhere(mask)
    surface = cKDTree(voxels * spacing)
    points = np.argwhere(skeletonize(mask, method='lee'))
    index = cKDTree(points * spacing)
    graph = cKDTree(points).sparse_distance_matrix(cKDTree(points), 1.74, output_type='coo_matrix')
    graph.data = np.linalg.norm((points[graph.row] - points[graph.col]) * spacing, axis=1)
    graph = graph.tocsr()
    graph.eliminate_zeros()
    count, components = connected_components(graph, directed=False)
    radius = ndi.distance_transform_edt(mask, sampling=spacing)[tuple(points.T)]
    routes = []
    for lesion in lesions:
        dist, nearest = surface.query(lesion * spacing)
        a = dist.argmin()
        v = voxels[nearest[a]]
        anchor = index.query(v * spacing)[1]
        component = np.flatnonzero(components == components[anchor])
        root = component[radius[component].argmax()]
        costs, parent = dijkstra(graph, directed=False, indices=root, return_predecessors=True)
        # Follow the longest shortest-path extension through this anchor in the rooted tree.
        children = [[] for _ in points]
        for child in component:
            if child != root:
                children[parent[child]].append(child)
        below = [anchor]
        for u in below:
            below.extend(children[u])
        path = [max(below, key=lambda j: costs[j])]
        while path[-1] != root:
            path.append(parent[path[-1]])
        path.reverse()
        routes.append(dict(target=lesion[a].tolist(), vessel=v.tolist(), mm=round(float(dist[a]), 4),
                           path=points[path].tolist(), anchor=path.index(anchor),
                           missing=(~predicted[tuple(points[path].T)]).astype(int).tolist(),
                           length=round(float(costs[path[-1]]), 2)))
    return dict(components=int(count), routes=routes)


def crossings(tags):
    segments = (tags >> 8) & 15
    blocks = []
    for axis in range(3):
        s = segments.swapaxes(0, axis)
        v = tags.swapaxes(0, axis)
        a, b = s[:-1], s[1:]
        idx = np.where((a != b) & (a > 0) & (b > 0))
        pos = np.stack(idx, axis=1) * 2
        pos[:, 0] += 1
        pos[:, [0, axis]] = pos[:, [axis, 0]]
        shared = v[:-1][idx] & v[1:][idx] & 6
        blocks.append(np.column_stack((a[idx], b[idx], shared, pos)))
    return np.vstack(blocks).astype('<u2')


def prepare(key, case):
    def read(extension, dtype):
        raw = gzip.decompress((DATA / f'{key}{extension}').read_bytes())
        return np.frombuffer(raw, dtype=dtype).reshape(case['shape'])

    tags = read('.mask', '<u2')
    marks = read('-labels.bits', 'u1')
    spacing = np.array(case['sp'])
    lesions = [np.argwhere(marks & (1 << j)) for j in range(len(case['lesions']))]
    out = {'center': ndi.center_of_mass(tags & 1), 'regions': []}
    for name, bit in [('portal', 2), ('hepatic', 4)]:
        out[name] = tree((tags & bit) > 0, spacing, (tags & 64) > 0, lesions)
    packed = bytearray()
    for j, points in enumerate(lesions):
        pad = np.ceil(10 / spacing).astype(int) + 1
        start = np.maximum(0, points.min(axis=0) - pad)
        stop = np.minimum(marks.shape, points.max(axis=0) + pad + 1)
        crop = tuple(map(slice, start, stop))
        dist = ndi.distance_transform_edt((marks[crop] & (1 << j)) == 0, sampling=spacing)
        # 0 is inside the target. Values 1..10 identify the first inclusive mm shell.
        bins = np.minimum(11, np.ceil(dist)).astype('u1')
        out['regions'].append(dict(start=start.tolist(), shape=list(bins.shape), offset=len(packed)))
        packed.extend(bins.tobytes())
    (DATA / f'{key}-bands.bits').write_bytes(gzip.compress(packed, mtime=0))
    faces = crossings(tags)
    (DATA / f'{key}-faces.bits').write_bytes(gzip.compress(faces.tobytes(), mtime=0))
    (DATA / f'{key}-spatial.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf8')
    print(key, len(faces), [[(round(r['mm'],1),len(r['path'])) for r in out[k]['routes']] for k in ['portal','hepatic']])


if __name__ == '__main__':
    for key, case in json.loads((DATA / 'cases.json').read_text()).items():
        if 'whole' in case:
            prepare(key, case)
