import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import numpy as np
from pydicom.dataset import Dataset

from research.atlas.__main__ import CODE, inference, write
from research.atlas.dicom import geometry, InputError, read_seg
from research.atlas.graph import classify_edges, compress, graph, territories
from research.atlas.infer import digest
from research.atlas.metrics import lesions
from research.atlas.spatial import plan, signed_mm
from research.atlas.surface import controls, heights, reslice


def header(z):
    ds = Dataset()
    ds.update(dict(Modality='CT', PatientID='phantom', StudyInstanceUID='1',
                   SeriesInstanceUID='2', FrameOfReferenceUID='3', SOPInstanceUID=str(z),
                   Rows=3, Columns=5, PixelSpacing=[2, 0.5], ImagePositionPatient=[6, -3, z],
                   ImageOrientationPatient=[0, 1, 0, -1, 0, 0]))
    return ds


class Geometry(unittest.TestCase):
    def test_bezier_orientation_and_invalid_controls(self):
        grid = controls((5, 7, 40), np.array([2., 1., 1.]), 10, 16)
        self.assertAlmostEqual(float(heights(grid, 3., 4.)), 19.)
        bits = np.ones((5, 7, 40), dtype='u2')
        bits[1, 2, 10] |= 14
        flat = controls(bits.shape, np.array([2., 1., 1.]), 10, 0)
        uv = reslice(flat, bits, np.array([2., 1., 1.]))
        np.testing.assert_array_equal(uv[:, 1, 2], [10, 1, 0, 0, 0])
        self.assertEqual(uv[2, 2, 2], 200)
        self.assertEqual(uv[2, 1, 3], 100)
        grid[0], grid[-1] = grid[-1], grid[0]
        with self.assertRaises(ValueError):
            heights(grid, 3., 4.)

    def test_rotated_affine(self):
        grid = geometry([header(z) for z in (8, 0, 4)])
        self.assertEqual(grid.slices['8'], 2)
        np.testing.assert_allclose(grid.spacing, [4, 2, 0.5])
        ijk = [2, 1, 2, 1]
        np.testing.assert_allclose(grid.ijk_lps @ ijk, [4, -2, 8, 1])
        np.testing.assert_allclose(grid.ras @ ijk, [-4, 2, 8, 1])
        np.testing.assert_allclose(np.linalg.inv(grid.ras) @ grid.ras @ ijk, ijk)

    def test_invalid_stack(self):
        for heights in [(0, 1, 3), (1, 1, 2)]:
            with self.assertRaises(InputError):
                geometry(list(map(header, heights)))
        slices = [header(0), header(1)]
        slices[1].FrameOfReferenceUID = '99'
        with self.assertRaises(InputError):
            geometry(slices)

    def test_seg_mapping_requires_uid_and_position(self):
        grid = geometry([header(4), header(0)])
        seg = Dataset()
        seg.update(dict(Modality='SEG', SegmentationType='BINARY', FrameOfReferenceUID='3',
                        StudyInstanceUID='1', PatientID='phantom', Rows=3, Columns=5, NumberOfFrames=4))
        shared = Dataset()
        measures = Dataset()
        measures.PixelSpacing = [2, 0.5]
        shared.PixelMeasuresSequence = [measures]
        shared.PlaneOrientationSequence = [header(0)]
        seg.SharedFunctionalGroupsSequence = [shared]
        seg.SegmentSequence = []
        seg.PerFrameFunctionalGroupsSequence = []
        for index, label in enumerate(['Liver', 'Liver Remnant', 'Portal', 'Hepatic'], 1):
            part = Dataset()
            part.SegmentNumber = index
            part.SegmentLabel = label
            seg.SegmentSequence.append(part)
            frame, segment, source, derivation = Dataset(), Dataset(), Dataset(), Dataset()
            segment.ReferencedSegmentNumber = index
            frame.SegmentIdentificationSequence = [segment]
            frame.PlanePositionSequence = [header(4)]
            source.ReferencedSOPInstanceUID = '4'
            derivation.SourceImageSequence = [source]
            frame.DerivationImageSequence = [derivation]
            seg.PerFrameFunctionalGroupsSequence.append(frame)
        with patch('pydicom.dcmread', return_value=seg), patch.object(
                Dataset, 'pixel_array', np.ones((4, 3, 5), dtype=bool)):
            masks = read_seg('seg', grid)
            self.assertTrue(masks['Hepatic'][1].all())
            self.assertFalse(masks['Hepatic'][0].any())
            source.ReferencedSOPInstanceUID = '0'
            with self.assertRaisesRegex(InputError, 'position disagrees'):
                read_seg('seg', grid)
            source.ReferencedSOPInstanceUID = '9'
            with self.assertRaisesRegex(InputError, 'unmapped'):
                read_seg('seg', grid)

    def test_metrics(self):
        a = np.zeros((3, 3, 5), bool)
        self.assertIsNone(lesions(a, a, [4, 1, 1])['dice'])
        a[0, 1, [1, 3]] = True
        b = np.roll(a, 1, axis=0)
        result = lesions(a, b, [4, 1, 1])
        self.assertEqual(result['hd95Mm'], 4)
        self.assertEqual(result['surfaceDice2mm'], 0)
        b = a.copy()
        b[0, 1, 2] = True
        result = lesions(a, b, [4, 1, 1])
        self.assertEqual(result['iou0.1']['tp'], 1)
        self.assertEqual(result['iou0.1']['fn'], 1)
        self.assertEqual(result['iou0.5']['tp'], 0)

    def test_ring_and_y(self):
        ring = np.array([[0, 1, 0], [0, 2, 1], [0, 1, 2], [0, 0, 1]])
        nodes, paths = compress(ring)
        self.assertEqual(nodes, {0: 2})
        self.assertEqual(paths, [[0, 1, 2, 3, 0]])
        nodes, paths = compress(np.array([[1, 1, 1], [0, 0, 0], [0, 2, 2], [2, 1, 1]]))
        self.assertEqual(nodes[0], 3)
        self.assertEqual(len(paths), 3)

    def test_disconnection_and_bridge(self):
        mask = np.zeros((9, 3, 3), bool)
        mask[:, 1, 1] = True
        mask[4] = False
        spacing = np.array([3, 1, 1])
        broken = graph(mask, spacing, 'PV')
        self.assertEqual(broken['components'], 2)
        self.assertFalse(broken['directed'])
        self.assertEqual(broken['edges'][0]['lengthMm'], 9)
        roi = np.ones_like(mask)
        regions = territories(roi, broken, spacing)
        self.assertTrue((regions[4] == 0).all())
        mask[4, 1, 1] = True
        connected = graph(mask, spacing, 'PV')
        self.assertEqual(connected['components'], 1)
        self.assertEqual(connected['edges'][0]['lengthMm'], 24)
        cut = np.zeros_like(mask)
        cut[2:6] = True
        self.assertEqual(classify_edges(connected, cut)['crossed'], ['PV-1'])

    def test_volumes_and_sign(self):
        liver = np.ones((3, 3, 5), bool)
        labels = np.zeros(liver.shape, np.uint8)
        labels[0, 0, 4] = 3
        plane = dict(type='plane', normal=[2, 0, 0], pointMm=[1, 0, 0])
        result, removed, retained = plan(liver, liver, labels, liver, np.array([4, 2, 0.5]), {}, plane)
        self.assertEqual(removed.sum(), 27)
        self.assertEqual(retained.sum(), 18)
        self.assertAlmostEqual(result['liverMl'], 0.18)
        self.assertAlmostEqual(result['nonTumorFraction'], 18 / 44)
        self.assertEqual(result['byLabel'][0]['signedMinMm'], 1)
        with self.assertRaises(InputError):
            signed_mm(np.zeros((1, 3)), {**plane, 'normal': [0, 0, 0]})
        with self.assertRaises(InputError):
            signed_mm(np.zeros((1, 3)), dict(type='sphere', pointMm=[0, 0, 0], radiusMm=-1))

    def test_cache_rejects_modified_prediction(self):
        with TemporaryDirectory() as tmp:
            args = SimpleNamespace(resume=Path(tmp), device='gpu', task='liver_vessels')
            old = Path(tmp) / 'case01'
            old.mkdir()
            ct = old / 'ct.nii'
            ct.write_bytes(b'ct')
            model = json.loads((CODE / 'models.json').read_text())
            write(old / 'model.json', dict(task=args.task, device='gpu', weights=model[args.task],
                                           dependencies={'TotalSegmentator': model['version']}))
            pred = old / 'prediction.nii.gz'
            pred.write_bytes(b'mask')
            write(old / 'inference.json', dict(ct=digest(ct), worker=digest(CODE / 'infer.py'),
                                               model=digest(old / 'model.json'), prediction=digest(pred)))
            new = Path(tmp) / 'new' / 'case01'
            new.mkdir(parents=True)
            with patch('subprocess.run', side_effect=AssertionError):
                self.assertTrue(inference(args, new, ct)[1])
                pred.write_bytes(b'changed')
                with self.assertRaises(InputError):
                    inference(args, new, ct)
