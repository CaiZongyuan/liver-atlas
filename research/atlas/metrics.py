"""All sampling distances in mm. Six-face boundaries, 26-connected candidates."""
import numpy as np
from scipy import ndimage as ndi
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize


def fraction(n, d):
    return float(n / d) if d else None


def dice(a, b):
    return fraction(2 * np.count_nonzero(a & b), np.count_nonzero(a) + np.count_nonzero(b))


def lesions(reference, predicted, spacing):
    unit = float(np.prod(spacing) / 1000)
    result = dict(dice=dice(reference, predicted), refMl=unit * np.count_nonzero(reference),
                  predMl=unit * np.count_nonzero(predicted), hd95Mm=None, surfaceDice2mm=None)
    if reference.any() and predicted.any():
        a, b = [np.argwhere(mask ^ ndi.binary_erosion(mask)) * spacing for mask in (reference, predicted)]
        ab = cKDTree(b).query(a)[0]
        ba = cKDTree(a).query(b)[0]
        result.update(hd95Mm=float(max(np.percentile(ab, 95), np.percentile(ba, 95))),
                      surfaceDice2mm=fraction(np.count_nonzero(ab <= 2) + np.count_nonzero(ba <= 2),
                                              len(ab) + len(ba)))
    result['maxErrorSliceK'] = (int(np.argmax((reference ^ predicted).sum(axis=(1, 2))))
                                if not np.array_equal(reference, predicted) else None)
    result.update(match_components(reference, predicted, unit))
    return result


def match_components(reference, predicted, unit):
    # Components are proxies. Nested/overlapping source labels survive in separate masks.
    masks = []
    counts = []
    result = {}
    for key, mask in [('targets', reference), ('candidates', predicted)]:
        ids, n = ndi.label(mask, structure=np.ones((3, 3, 3)))
        sizes = np.bincount(ids[mask], minlength=n + 1)[1:]
        masks.append(ids)
        counts.append(sizes)
        result[key] = [dict(id=i, volumeMl=size * unit,
                            bboxKji=[[a.start, a.stop] for a in box])
                       for i, (size, box) in enumerate(zip(sizes, ndi.find_objects(ids)), 1)]
    rows, cols = counts
    overlap = reference & predicted
    hits = np.zeros((len(rows), len(cols)), dtype=np.int64)
    np.add.at(hits, (masks[0][overlap] - 1, masks[1][overlap] - 1), 1)
    iou = hits / (rows[:, None] + cols - hits)
    for threshold in (0.1, 0.25, 0.5):
        # Maximize cardinality first, then summed IoU among eligible pairs.
        scores = np.where(iou >= threshold, min(iou.shape) + 1 + iou, 0)
        pairs = zip(*linear_sum_assignment(scores, maximize=True))
        matches = [dict(target=int(i + 1), candidate=int(j + 1), iou=float(iou[i, j]))
                   for i, j in pairs if scores[i, j]]
        result[f'iou{threshold}'] = dict(matches=matches, tp=len(matches), fp=len(cols) - len(matches),
                                         fn=len(rows) - len(matches), recall=fraction(len(matches), len(rows)))
    return result


def vessels(liver, portal, hepatic, combined):
    reference = (portal | hepatic) & liver
    predicted = combined & liver
    center = skeletonize(predicted, method='lee')
    precision = fraction(np.count_nonzero(center & reference), np.count_nonzero(center))
    center = skeletonize(reference, method='lee')
    recall = fraction(np.count_nonzero(center & predicted), np.count_nonzero(center))
    cl = None
    if precision is not None and recall is not None:
        cl = fraction(2 * precision * recall, precision + recall) or 0.0
    return dict(vesselDice=dice(reference, predicted), clDice=cl,
                centerPrecision=precision, centerRecall=recall,
                pvCoverage=fraction(np.count_nonzero(predicted & portal), np.count_nonzero(liver & portal)),
                hvCoverage=fraction(np.count_nonzero(predicted & hepatic), np.count_nonzero(liver & hepatic)))


def summarize(rows):
    rng = np.random.default_rng(0)
    summary = {}
    for key in ['dice', 'hd95Mm', 'surfaceDice2mm', 'vesselDice', 'clDice', 'pvCoverage', 'hvCoverage']:
        values = np.array([row[key] for row in rows if row.get(key) is not None])
        if values.size:
            summary[key] = dict(n=len(values), mean=float(values.mean()))
            if len(values) > 1:
                samples = rng.choice(values, (5000, len(values))).mean(axis=1)
                summary[key]['bootstrap95'] = np.percentile(samples, [2.5, 97.5]).tolist()
    return summary
