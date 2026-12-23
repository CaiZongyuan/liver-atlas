"""Compare a two-seed partition to Slicer-Liver on precisely the same ROI."""
import numpy as np
from scipy.spatial import cKDTree

from .dicom import check


def compare(liver, spacing, edges, regions):
    check(set(regions) == {'A', 'B'}, 'expected two Slicer-Liver segments')
    a, b = regions['A'], regions['B']
    check(not (a & b).any() and np.array_equal(a | b, liver), 'inconsistent Slicer coverage')
    first, second = sorted(edges, key=lambda e: -e['lengthMm'])[:2]
    seed = np.array(first['polylineMm'])
    base = cKDTree(seed)
    shifted = cKDTree(seed + [2., 0., 0.])
    other = cKDTree(second['polylineMm'])
    output = np.zeros(liver.shape, dtype='u1')
    roi = np.argwhere(liver)
    for offset in range(0, len(roi), 100000):
        indices = roi[offset:offset + 100000]
        xyz = (indices * spacing)[:, ::-1]
        distance = other.query(xyz)[0]
        delta = base.query(xyz)[0] - distance
        alt = shifted.query(xyz)[0] - distance
        # One bit per assignment plus explicit ties for the two numerical methods.
        points = tuple(indices.T)
        output[points] = ((delta < -1e-8).astype('u1') | (a[points] << 1) |
                          ((alt < -1e-8) << 2) | ((np.abs(delta) <= 1e-8) << 3) |
                          ((np.abs(alt) <= 1e-8) << 4))
    known = liver & ((output & 8) == 0)
    comparable = known & ((output & 16) == 0)
    plain = output & 1 > 0
    moved = output & 4 > 0
    counts = dict(edges=[first['id'], second['id']], known=int(known.sum()),
                  ties=int(liver.sum() - known.sum()), plainA=int(plain.sum()), slicerA=int(a.sum()),
                  movedA=int(moved.sum()), movedTies=int(((output & 16) > 0).sum()),
                  disagreements=int(((plain ^ a) & known).sum()),
                  movedVoxels=int(((plain ^ moved) & comparable).sum()))
    return output, counts
