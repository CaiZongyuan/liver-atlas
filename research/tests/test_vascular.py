import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from research.atlas.impact import branch_event, estimate, rooted, select_region
from research.atlas.plan import PlanInputs, evaluate, export, load_case, make_spec
from research.atlas.vascular import bridges, geodesic, seeds, voronoi


def y_layer(system):
    nodes = [dict(id=i, degree=3 if i == 1 else 1, component=1) for i in range(4)]
    edges = [dict(id=f'{system}-{n}', source=a, target=b, kji=path) for n, (a, b, path) in enumerate([
        (0, 1, [[0, 1, 0], [0, 1, 2]]), (1, 2, [[0, 1, 2], [0, 0, 3]]),
        (1, 3, [[0, 1, 2], [0, 2, 3]])], 1)]
    tree = dict(system=system, nodes=nodes, edges=edges)
    codes = np.array([0, 2, 2, 2, 1, 1, 1, 0, 0, 3, 3, 3], dtype='u2')
    return dict(tree=tree, bridgeIds=bridges(tree), codes=codes)


def review(layer):
    return dict(rootId=0, edgeIds=layer['bridgeIds'], evidence='synthetic', reviewedAt='phantom')


class VascularTests(unittest.TestCase):
    def setUp(self):
        self.liver = np.ones((1, 3, 4), bool)
        self.layers = {s: y_layer(s) for s in ('PV', 'HV')}
        self.pv = self.layers['PV']

    def test_hierarchy_and_unknown(self):
        tree = rooted(self.pv, [review(self.pv)])
        self.assertEqual(tree['PV-1']['children'], ['PV-2', 'PV-3'])
        self.assertEqual(tree['PV-2']['depth'], 2)
        self.assertEqual(tree['PV-2']['parent'], 'PV-1')
        selection = dict(branchIds=['PV-1', 'PV-2'], includeDescendants=True)
        self.assertEqual(select_region(self.pv, tree, selection, self.liver).sum(), 9)
        self.assertEqual(rooted(self.pv, []), {})
        with self.assertRaises(ValueError):
            select_region(self.pv, {}, selection, self.liver)
        for reviews in [[review(self.pv), dict(review(self.pv), rootId=2)],
                        [dict(review(self.pv), edgeIds=['PV-2'])], [dict(review(self.pv), evidence='')]]:
            with self.assertRaises(ValueError):
                rooted(self.pv, reviews)

    def test_cycles_and_alternate_paths(self):
        tree = self.pv['tree']
        tree['edges'].extend([dict(id='PV-4', source=2, target=3), dict(id='PV-5', source=0, target=0)])
        self.pv['bridgeIds'] = bridges(tree)
        self.assertEqual(self.pv['bridgeIds'], ['PV-1'])
        with self.assertRaises(ValueError):
            rooted(self.pv, [dict(review(self.pv), edgeIds=['PV-1', 'PV-2'])])
        tree['edges'].append(dict(id='PV-6', source=0, target=1))
        self.assertEqual(bridges(tree), [])

    def test_grid_traversal(self):
        removed = np.zeros_like(self.liver)
        removed[:, :, 1] = True
        path = [[0, 0, 0], [0, 0, 3], [0, 0, 0]]
        event = branch_event(path, self.liver, removed)
        self.assertEqual(event['status'], 'crossing')
        self.assertEqual([p[2] for p in event['crossingsKji']], [.5, 1.5, 1.5, .5])
        self.assertEqual(branch_event([[0, 0, 1], [0, 1, 1]], self.liver, removed)['status'], 'fullyRemoved')
        removed[0, 1, 1] = False
        self.assertEqual(branch_event([[0, 0, 0], [0, 1, 1]], self.liver, removed)['status'], 'intact')
        self.liver[0, 0, 1] = False
        self.assertEqual(branch_event(path, self.liver, removed)['status'], 'unknown')

    def test_cut_root_overlap_and_missing_evidence(self):
        removed = np.zeros_like(self.liver)
        removed[0, 1, 1] = True
        forests = {s: rooted(layer, [review(layer)]) for s, layer in self.layers.items()}
        self.layers['HV']['codes'][1] = 0
        result, masks = estimate(self.layers, forests, self.liver, removed, ~removed, 1)
        self.assertEqual(result['PV']['atRiskMl'], 8)
        self.assertEqual(result['HV']['atRiskMl'], 7)
        self.assertEqual(result['observedUnionMl'], 8)
        self.assertEqual(result['observedIntersectionMl'], 7)
        self.assertEqual(result['HV']['direction'], 'outward from outlet')
        self.assertTrue(all(not (mask & removed).any() for mask in masks.values()))
        forests['HV'] = {}
        result, _ = estimate(self.layers, forests, self.liver, removed, ~removed, 1)
        self.assertIsNone(result['HV']['atRiskMl'])
        self.assertIsNone(result['observedUnionMl'])
        self.assertEqual(result['unknownEitherMl'], 11)

    def test_same_edge_ties_shared_seeds_and_wide_ids(self):
        points = np.array([[0, 0, 0], [0, 0, 2], [0, 2, 0]])
        codes = np.array([300, 300, 301], dtype='<u2')
        spacing = np.array([5., 1., 1.])
        roi = np.argwhere(self.liver)
        assigned, qc = voronoi(roi, spacing, points, codes)
        self.assertEqual(assigned[1], 300)
        self.assertEqual(assigned[5], 0)
        self.assertGreater(qc['sameEdgeTies'], 0)
        paths = geodesic(self.liver, spacing, points, codes)
        self.assertEqual(paths[1], 300)
        self.assertEqual(paths[5], 0)
        codes[0] = 0
        self.assertEqual(voronoi(roi, spacing, points, codes)[0][1], 0)
        _, wide = seeds(dict(nodes=[], edges=[dict(kji=[])] * 65535 + [dict(kji=[[0, 0, 0]])]))
        self.assertEqual(wide[0], 65536)
        self.assertEqual(wide.dtype, np.dtype('<u4'))

    def test_plan_replays_assisted_geometry_and_masks(self):
        inputs = PlanInputs('synthetic', self.liver, self.liver.astype('u1'), {}, np.ones(3),
                            {'vascularSha256': 'a' * 64}, layers=self.layers)
        selection = dict(kind='territories', system='PV', branchIds=['PV-2'], includeDescendants=True)
        local = dict(kind='ellipsoid', pointMm=[1, 1, 0], radiiMm=[.8, .5, 1])
        spec = make_spec(inputs, dict(kind='union', children=[selection, local]))
        with self.assertRaises(ValueError):
            evaluate(spec, inputs)
        spec.update(vascularReview={'PV': [review(self.pv)]}, mode='assisted')
        spec['researchConstraints'] = dict(protectedBranchIds=['PV-1'], minimumCoverage=1)
        masks = {}
        result, removed, retained = evaluate(spec, inputs, masks)
        self.assertEqual(removed.sum(), 4)
        self.assertEqual([row['status'] for row in result['constraintChecks']], ['unknown', 'unmet'])
        with TemporaryDirectory() as tmp:
            folder = export(spec, result, removed, retained, Path(tmp), masks)
            with np.load(folder / 'masks.npz') as saved:
                for key in masks:
                    np.testing.assert_array_equal(masks[key], saved[key])
            self.assertEqual(json.loads((folder / 'result.json').read_text()), result)
        with self.assertRaises(ValueError):
            evaluate({**spec, 'mode': 'reference'}, inputs)

    def test_reference_sources_and_unreviewed_regions(self):
        inputs = load_case('case03', vascular=True)
        spec = make_spec(inputs, dict(kind='territories', system='PV', branchIds=['PV-50'], includeDescendants=False))
        result, removed, _ = evaluate(spec, inputs)
        self.assertEqual(removed.sum(), np.count_nonzero(inputs.layers['PV']['codes'] == 50))
        self.assertIsNone(result['vesselImpact']['PV']['atRiskMl'])
        spec['inputRefs']['vascularSha256'] = 'expired'
        with self.assertRaises(ValueError):
            evaluate(spec, inputs)
