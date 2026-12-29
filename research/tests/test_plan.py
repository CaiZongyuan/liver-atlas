import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from research.atlas.__main__ import DATA
from research.atlas.infer import digest
from research.atlas.plan import PlanInputs, evaluate, export, load_case, make_spec
from research.atlas.spatial import legacy_geometry
from research.atlas.surface import controls


class PlanTests(unittest.TestCase):
    def setUp(self):
        liver = np.ones((3, 3, 7), bool)
        liver[0, 0, 0] = False
        segments = liver.astype('u1')
        segments[:, :, 4:] = 2
        a = np.zeros_like(liver)
        a[1, 1, 2:5] = True
        b = np.zeros_like(liver)
        b[1, 1, 3] = b[0, 0, 0] = True
        self.inputs = PlanInputs('phantom', liver, segments, {'1': a, '257': b}, np.array([4., 2., 0.5]),
                                 dict(maskSha256='a' * 64, labelsSha256='b' * 64), [4, 5, 6])

    def run_geometry(self, geometry):
        spec = make_spec(self.inputs, geometry)
        return evaluate(spec, self.inputs)

    def test_overlap_and_evidence(self):
        spec = make_spec(self.inputs, dict(kind='segments', ids=[1]))
        result, removed, retained = evaluate(spec, self.inputs)
        self.assertFalse((removed & retained).any())
        np.testing.assert_array_equal(removed | retained, self.inputs.liver)
        self.assertEqual(result['vesselImpact'], dict(PV='unknown', HV='unknown'))
        a, b = result['byTarget']
        self.assertEqual(a['coverage'], 2 / 3)
        self.assertEqual(a['signedMinMm'], -0.25)
        self.assertEqual(a['evidence']['nativeKji'], [5, 6, 10])
        self.assertEqual(a['evidence']['interfacePointMm'], [1.75, 2, 4])
        self.assertEqual(b['signedMinMm'], 0.25)
        self.assertEqual(b['outsideLiverMl'], 0.004)
        self.assertEqual(result['volumetry']['removedTargetMl'], 0.008)
        spec['targetLabelIds'] = ['257']
        subset = evaluate(spec, self.inputs)[0]['volumetry']
        self.assertEqual(subset['retainedTargetMl'], 0)
        self.assertEqual(subset['retainedLesionUnionMl'], 0.004)
        self.assertEqual(subset['nonTumorFraction'], result['volumetry']['nonTumorFraction'])

    def test_local_union_uses_only_final_internal_faces(self):
        children = [dict(kind='sphere', pointMm=[x, 2, 4], radiusMm=0.5) for x in (1, 2)]
        result, removed, _ = self.run_geometry(dict(kind='union', children=children))
        self.assertEqual(removed.sum(), 5)
        # The nearest external face is half a J step away, closer than the I end faces.
        self.assertEqual(result['byTarget'][1]['signedMinMm'], 1.0)
        self.assertEqual(result['volumetry']['removedTargetMl'], 0.012)

    def test_oblique_plane_and_bezier_ties(self):
        plane = dict(kind='plane', pointMm=[1, 0, 0], normal=[1, 1, -1], removedSide='positive')
        k, j, i = np.indices(self.inputs.liver.shape)
        signed = i * 0.5 + j * 2 - k * 4 - 1
        for side in ['positive', 'negative']:
            plane['removedSide'] = side
            removed = self.run_geometry(plane)[1]
            np.testing.assert_array_equal(removed, self.inputs.liver & (signed >= 0 if side == 'positive' else signed <= 0))
            points = controls(i.shape, self.inputs.spacing, 1, 0)
            curved = self.run_geometry(dict(kind='bezier', controlsMm=points, removedSide=side))[1]
            np.testing.assert_array_equal(curved, self.inputs.liver & (i >= 2 if side == 'positive' else i <= 2))

    def test_rotated_height_fields(self):
        k, j, _ = np.indices(self.inputs.liver.shape)
        for axis, index, expected in [('Y', 1, j <= 1), ('Z', 2, k <= 1)]:
            shape = np.roll(self.inputs.liver.shape, index)
            spacing = np.roll(self.inputs.spacing, index)
            lattice = controls(shape, spacing, spacing[2], 0)
            result = self.run_geometry(dict(kind='bezier', controlsMm=lattice, removedSide='negative', axis=axis))
            np.testing.assert_array_equal(result[1], self.inputs.liver & expected)

    def test_no_interface_or_evaluable_label(self):
        self.inputs.labels['empty'] = np.zeros_like(self.inputs.liver)
        for ids, fraction in [([], 1), ([1, 2], 0)]:
            result, _, _ = self.run_geometry(dict(kind='segments', ids=ids))
            self.assertEqual(result['volumetry']['retainedFraction'], fraction)
            self.assertIsNone(result['byTarget'][0]['signedMinMm'])
            self.assertIsNone(result['byTarget'][-1]['coverage'])
            self.assertIn('noInternalCutInterface', result['validation']['warnings'])
        spec = make_spec(self.inputs, dict(kind='segments', ids=[]))
        spec['targetLabelIds'] = []
        self.assertEqual(evaluate(spec, self.inputs)[0]['byTarget'], [])

    def test_invalid_or_stale(self):
        spec = make_spec(self.inputs, dict(kind='segments', ids=[1]))
        for key, value in [('caseId', 'case01'), ('schemaVersion', 2), ('mode', 'auto'), ('mode', 'assisted'),
                           ('revision', True), ('coordinateFrameId', 'LPS'), ('grid', {}), ('inputRefs', {}),
                           ('targetLabelIds', ['2']), ('targetLabelIds', ['1', '1']),
                           ('researchConstraints', {'requestedMarginMm': -1})]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                evaluate({**spec, key: value}, self.inputs)
        folded = controls(self.inputs.liver.shape, self.inputs.spacing, 1, 1)
        folded[1][1] = -10
        small = controls((1, 1, 1), self.inputs.spacing, 1, 0)
        for geometry in [dict(kind='segments', ids=ids) for ids in [[0], [9], [True], [1, 1]]] + [
            dict(kind='union', children=[]), dict(kind='territories', branchIds=['PV-1']),
            dict(kind='plane', normal=[0, 0, 0], pointMm=[0, 0, 0], removedSide='positive'),
            dict(kind='plane', normal=[1, 0, 0], pointMm=[0, 0, 0]),
            dict(kind='sphere', pointMm=[0, 0, 0], radiusMm=float('inf')),
            dict(kind='bezier', controlsMm=folded, removedSide='negative'),
            dict(kind='bezier', controlsMm=small, removedSide='negative'),
        ]:
            with self.subTest(geometry=geometry), self.assertRaises(ValueError):
                self.run_geometry(geometry)

    def test_export_replay(self):
        spec = make_spec(self.inputs, dict(kind='segments', ids=[2]))
        with TemporaryDirectory() as tmp:
            folder = export(spec, *evaluate(spec, self.inputs), Path(tmp))
            saved = json.loads((folder / 'plan.json').read_text())
            result, removed, retained = evaluate(saved, self.inputs)
            self.assertEqual(result, json.loads((folder / 'result.json').read_text()))
            with np.load(folder / 'masks.npz') as masks:
                np.testing.assert_array_equal(removed, masks['removed'])
                np.testing.assert_array_equal(retained, masks['retained'])
            for name, sha in json.loads((folder / 'manifest.json').read_text())['sha256'].items():
                self.assertEqual(digest(folder / name), sha)

    def test_teaching_presets_match_every_published_voxel(self):
        for case in ['case01', 'case02', 'case03']:
            inputs = load_case(case)
            bundle = json.loads((DATA / 'v2' / f'{case}-plans.json').read_text())
            packed = gzip.decompress((DATA / 'v2' / f'{case}-plans.bits').read_bytes())
            masks = np.frombuffer(packed, 'u1').reshape(inputs.liver.shape)
            for i, old in enumerate(bundle['plans']):
                with self.subTest(case=case, preset=old['surface']['type']):
                    spec = make_spec(inputs, legacy_geometry(old['surface']))
                    result, removed, retained = evaluate(spec, inputs)
                    expected = masks & (1 << i) > 0
                    np.testing.assert_array_equal(removed, expected)
                    np.testing.assert_array_equal(retained, inputs.liver & ~expected)
                    for key in ['liverMl', 'retainedMl', 'removedMl', 'retainedTargetMl',
                                'retainedFraction', 'nonTumorFraction']:
                        self.assertAlmostEqual(result['volumetry'][key], old[key])
                    for row, previous in zip(result['byTarget'], old['byLabel'], strict=True):
                        self.assertAlmostEqual(row['retainedMl'], previous['retainedMl'])
