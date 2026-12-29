import json
from types import SimpleNamespace
import unittest

import numpy as np
import SimpleITK as sitk

from research.oncology.sources import PUBLIC
from research.oncology.study import PROTOCOL, survival_summary
from research.oncology.survival import analyze, cox, km, pair_score, preprocess
from research.oncology.tracking import components, assign
from research.oncology.tracking_data import aligned_frame


class TrackingTests(unittest.TestCase):
    def test_reversed_row_and_origin(self):
        ct = SimpleNamespace(ImageOrientationPatient=[1,0,0,0,1,0], ImagePositionPatient=[1,2,3],
                             PixelSpacing=[2,1], Rows=3, Columns=2)
        position = SimpleNamespace(ImagePositionPatient=[1,6,3])
        frame = SimpleNamespace(PlanePositionSequence=[position])
        axes = np.array([[1.,0,0],[0,-1.,0]])
        sample = np.arange(6).reshape(3,2)
        result = aligned_frame(sample, ct, frame, axes, [2,1])
        np.testing.assert_array_equal(result, sample[::-1])
        position.ImagePositionPatient = [1,2,3]
        with self.assertRaises(ValueError):
            aligned_frame(sample, ct, frame, axes, [2,1])

    def test_native_chords_and_physical_correspondence(self):
        a = np.zeros((4,6,20), bool)
        a[1,1:4,1:5] = True
        affine = np.diag([-2.,3.,5.,1.])
        affine[:3,3] = [10.,-4.,1.]
        labels, first = components(a, affine)
        self.assertEqual(len(first), 1)
        self.assertAlmostEqual(first[0]['volumeMl'], .36)
        self.assertAlmostEqual(first[0]['diameterMm'], np.sqrt(72))
        self.assertEqual(first[0]['centerLpsMm'], [5.,2.,6.])
        _, second = components(np.roll(a, 14, axis=2), affine)
        identity = sitk.Transform(3,sitk.sitkIdentity)
        shifted = sitk.TranslationTransform(3, [-28.,0.,0.])
        config = PROTOCOL['tracking']
        before = assign(first, second, labels, labels, identity, config)
        self.assertEqual(before['unmatchedBaseline'], [1])
        after = assign(first, second, labels, labels, shifted, config)
        self.assertEqual(after['matches'][0]['distanceMm'], 0)
        self.assertEqual(after['matches'][0]['deltaMl'], 0)
        self.assertEqual(after['matches'][0]['iou'], 1)
        self.assertEqual(assign([], [], labels*0, labels*0, identity, config)['matches'], [])

    def test_splits_merges_and_disappearing_samples(self):
        blob = np.zeros((5,5,9), bool)
        blob[2,2,1:8] = True
        left, first = components(blob, np.eye(4))
        blob[2,2,4] = False
        right, second = components(blob, np.eye(4))
        identity = sitk.Transform(3,sitk.sitkIdentity)
        config = PROTOCOL['tracking']
        split = assign(first, second, left, right, identity, config)
        self.assertEqual(len(split['matches']),1)
        self.assertIn('possibleSplit', split['matches'][0]['flags'])
        self.assertEqual(len(split['unmatchedFollowup']),1)
        merge = assign(second, first, right, left, identity, config)
        self.assertIn('possibleMerge', merge['matches'][0]['flags'])
        missing = assign(first, second, left*0, right, identity, config)
        self.assertEqual(missing['notSampledBaseline'], [1])
        self.assertFalse(missing['matches'])


class SurvivalTests(unittest.TestCase):
    def test_km_censor_and_ties(self):
        times = np.array([2,4,6,8,10])
        events = np.array([1,0,1,0,0],bool)
        np.testing.assert_allclose(km(times,events,[0,2,4,6]), [1,.8,.8,.8*2/3])
        tied = np.array([2,2,6,8,10])
        self.assertAlmostEqual(km(tied,events,2,censoring=True),.75)
        self.assertEqual(km(tied,events,2,censoring=True,before=True),1)

    def test_cox_breslow_ties(self):
        t = np.array([2.,2.,4.,6.])
        e = np.array([1,1,1,0],bool)
        risk, probabilities = cox(np.zeros((4,1)), t, e, np.zeros((1,1)), [0,2,3,4], 1.)
        self.assertEqual(risk[0],0)
        np.testing.assert_allclose(probabilities[0], 1-np.exp(-np.array([0,.5,.5,1.])))

    def test_fold_statistics_and_concordance(self):
        train = np.array([[1.],[3.],[np.nan]])
        _, test = preprocess(train,np.array([[np.nan],[500.]]),False)
        self.assertEqual(test[0,0],0)
        self.assertGreater(test[1,0],100)
        pairs = np.array([[0,1,1],[0,0,1],[0,0,0]],float)
        self.assertEqual(pair_score(pairs,np.array([3.,2.,1.])),1.)
        self.assertEqual(pair_score(pairs,np.ones(3)),.5)
        with self.assertRaises(ValueError):
            pair_score(np.zeros_like(pairs),np.ones(3))

    def test_held_out_reproducibility_and_exclusions(self):
        config = dict(PROTOCOL['survival'], bootstrap=50, horizons={'crlm':[10,20,30]})
        rows = [dict(caseAlias=str(i), time=i+1, event=i%3 != 0, age=40+i%6, sex=i%2,
                     chemo_before_liver_resection=i%4==1, autoLogVolume=i%9, autoLogComponents=i%3,
                     retrospectiveRemnantMl=i) for i in range(60)]
        summary, folds, preds = analyze(rows,'crlm',config)
        for row in rows:
            row['retrospectiveRemnantMl'] *= -100
        other, split, _ = analyze(rows,'crlm',config)
        self.assertEqual(summary,other)
        np.testing.assert_array_equal(folds,split)
        self.assertEqual(len(set(split)),5)
        self.assertTrue((np.diff(preds['combined'],axis=1)>=0).all())
        with self.assertRaises(ValueError):
            analyze(rows+[rows[0]],'crlm',config)

    def test_public_summary_boundary(self):
        published = json.loads((PUBLIC / 'survival.json').read_text())
        groups = published['groups']
        groups['crlm']['private'] = 'excluded'
        self.assertNotIn('private',survival_summary(groups)['groups']['crlm'])
        groups['crlm']['curve'][0]['survival'] = 'excluded'
        with self.assertRaises(ValueError):
            survival_summary(groups)
