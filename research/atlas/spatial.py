"""Reference-only spatial experiments on lossless cropped masks."""
import json

import numpy as np
from scipy import ndimage as ndi

from .dicom import check
from .graph import classify_edges, graph, territories
from .metrics import dice, fraction


def signed_mm(xyz, surface):
    # Positive values are on the removed side, including zero by convention.
    delta = xyz - np.array(surface['pointMm'])
    if surface['type'] == 'plane':
        normal = np.array(surface['normal'])
        length = np.linalg.norm(normal)
        check(np.isfinite(length) and length > 0, 'invalid plane normal')
        distances = delta @ (normal / length)
    elif surface['type'] == 'sphere':
        check(surface['radiusMm'] > 0, 'invalid radius')
        distances = surface['radiusMm'] - np.linalg.norm(delta, axis=1)
    else:
        raise ValueError('unsupported surface')
    check(np.isfinite(distances).all(), 'nonfinite geometry')
    return distances


def plan(liver, segments, labels, flr, spacing, trees, surface):
    unit = float(np.prod(spacing) / 1000)
    removed = np.zeros_like(liver)
    if surface['type'] == 'segments':
        removed = liver & np.isin(segments, surface['ids'])
    else:
        points = np.argwhere(liver)
        removed[tuple(points.T)] = signed_mm((points * spacing)[:, ::-1], surface) >= 0
    retained = liver & ~removed
    check(not (retained & removed).any() and np.array_equal(retained | removed, liver), 'invalid partition')
    targets = (labels > 0) & liver
    by_label = []
    for index in range(8):
        original = (labels & (1 << index)) > 0
        if not original.any():
            continue
        mask = original & liver
        margin = None
        if surface['type'] != 'segments' and mask.any():
            xyz = (np.argwhere(mask) * spacing)[:, ::-1]
            margin = float(signed_mm(xyz, surface).min())
        by_label.append(dict(label=index + 1, signedMinMm=margin,
                             retainedMl=np.count_nonzero(mask & retained) * unit,
                             outsideLiverMl=np.count_nonzero(original & ~liver) * unit))
    metrics = dict(surface=surface, liverMl=np.count_nonzero(liver) * unit,
                   removedMl=np.count_nonzero(removed) * unit, retainedMl=np.count_nonzero(retained) * unit,
                   retainedFraction=fraction(np.count_nonzero(retained), np.count_nonzero(liver)),
                   nonTumorFraction=fraction(np.count_nonzero(retained & ~targets),
                                             np.count_nonzero(liver & ~targets)),
                   retainedTargetMl=np.count_nonzero(retained & targets) * unit,
                   retrospectiveDice=dice(flr, retained), byLabel=by_label,
                   edges={k: classify_edges(tree, removed) for k, tree in trees.items()})
    return metrics, removed, retained


def experiment(folder, bits, labels, spacing):
    liver = (bits & 1) > 0
    segments = (bits >> 8) & 15
    raw = bits >> 12
    check(np.array_equal(segments > 0, liver) and segments.max() <= 8, 'invalid adjusted segments')
    unit = np.prod(spacing) / 1000
    result = dict(rawMissingMl=np.count_nonzero(liver & (raw == 0)) * unit,
                  rawOutsideMl=np.count_nonzero(~liver & (raw > 0)) * unit,
                  plans=[], systems={})
    trees = {}
    for system, bit in [('PV', 2), ('HV', 4)]:
        tree = graph(liver & ((bits & bit) > 0), spacing, system)
        trees[system] = tree
        (folder / f'{system}.json').write_text(json.dumps(tree))
        assignment = territories(liver, tree, spacing)
        np.savez_compressed(folder / f'{system}.npz', territory=assignment)
        # Row zero is unknown. Columns index the adjusted Couinaud labels.
        table = np.bincount(9 * assignment[liver] + segments[liver],
                            minlength=9 * (len(tree['edges']) + 1)).reshape(-1, 9)
        check(int(table.sum()) == np.count_nonzero(liver), 'territory volume mismatch')
        result['systems'][system] = dict(components=tree['components'], edges=len(tree['edges']),
                                         cycleRank=tree['cycleRank'], unknownMl=table[0].sum() * unit,
                                         byEdgeSegmentMl=(table[:, 1:] * unit).tolist())
    center = (np.array(ndi.center_of_mass(liver)) * spacing)[::-1]
    target = (np.array(ndi.center_of_mass((labels & 1) > 0)) * spacing)[::-1]
    surfaces = [dict(type='segments', ids=[5, 6, 7, 8]),
                dict(type='plane', pointMm=center.tolist(), normal=[-1, 0, 0]),
                dict(type='sphere', pointMm=target.tolist(), radiusMm=30)]
    for surface in surfaces:
        summary, removed, retained = plan(liver, segments, labels, (bits & 16) > 0, spacing, trees, surface)
        np.savez_compressed(folder / (surface['type'] + '.npz'), removed=removed, retained=retained)
        result['plans'].append(summary)
    return result
