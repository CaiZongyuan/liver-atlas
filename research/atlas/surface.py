"""A bicubic height field over the entire crop. XYZ is local and measured in mm."""
import numpy as np
from scipy.spatial import cKDTree


def controls(shape, spacing, center_x, displacement):
    depth, height, _ = shape
    grid = []
    for row, z in enumerate(np.linspace(-5, spacing[0] * (depth-1) + 5, 4)):
        for col, y in enumerate(np.linspace(-5, spacing[1] * (height-1) + 5, 4)):
            x = center_x + (displacement if row in (1, 2) and col in (1, 2) else 0)
            grid.append([float(x), float(y), float(z)])
    return grid


def basis(u):
    return np.stack([(1-u)**3, 3*u*(1-u)**2, 3*u*u*(1-u), u**3], axis=-1)


def heights(points, y, z):
    p = np.asarray(points, dtype=float)
    if p.shape != (16, 3) or not np.isfinite(p).all():
        raise ValueError('expected 16 finite control points')
    p = p.reshape(4, 4, 3)
    y0, z0 = p[0, 0, 1:]
    y1, z1 = p[-1, -1, 1:]
    if (y1 <= y0 or z1 <= z0 or not np.allclose(p[:, :, 1], np.linspace(y0, y1, 4), rtol=0, atol=1e-8)
            or not np.allclose(p[:, :, 2], np.linspace(z0, z1, 4)[:, None], rtol=0, atol=1e-8)):
        raise ValueError('expected regular monotone YZ control lattice')
    u = (np.asarray(y) - y0) / (y1 - y0)
    v = (np.asarray(z) - z0) / (z1 - z0)
    if not (np.all((u >= 0) & (u <= 1)) and np.all((v >= 0) & (v <= 1))):
        raise ValueError('surface does not cover query')
    return np.sum((basis(v) @ p[:, :, 0]) * basis(u), axis=-1)


def sample(points, pitch):
    y0, z0 = points[0][1:]
    y1, z1 = points[-1][1:]
    y, z = np.meshgrid(np.linspace(y0, y1, 1 + int(np.ceil((y1-y0)/pitch))),
                       np.linspace(z0, z1, 1 + int(np.ceil((z1-z0)/pitch))))
    return np.stack([heights(points, y, z), y, z], axis=-1)


def distances(points, xyz, index):
    distance, which = index.query(xyz)
    side = heights(points, xyz[:, 1], xyz[:, 2]) - xyz[:, 0]
    signed = np.sign(side) * distance
    return signed, index.data[which]


def reslice(points, bits, spacing):
    # One UV sample per native row and slice. Top left maps to K=0, J=0.
    k, j = np.indices(bits.shape[:2])
    y, z = j * spacing[1], k * spacing[0]
    x = heights(points, y, z)
    i = np.rint(x / spacing[2]).astype(int)
    if i.min() < 0 or i.max() >= bits.shape[2]:
        raise ValueError('sample outside volume')
    xyz = np.stack([x, y, z], axis=-1)
    channels = [i.astype('u2'), (bits[k, j, i] & 1).astype('u2')]
    for bit in (8, 2, 4):
        sites = np.argwhere(bits & bit > 0)
        if not len(sites):
            raise ValueError('empty distance reference')
        tree = cKDTree((sites * spacing)[:, ::-1])
        channels.append(np.rint(tree.query(xyz)[0] * 100).astype('u2'))
    return np.stack(channels).astype('<u2')
