import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from types import SimpleNamespace

import duckdb
import numpy as np
from openpyxl import Workbook

from research.oncology.audit import parquet, teaching
from research.oncology.clinical import audit_rows, available, describe, pair_rows, quality, read_table, validate_events
from research.oncology.imaging import frame_alignment
from research.oncology.physiology import albi, timelines
from research.oncology.sources import PUBLIC


class PhysiologyTests(unittest.TestCase):
    def test_units_grades_and_missing_values(self):
        expected = albi(40, 17.1)
        self.assertAlmostEqual(expected['score'], -2.586222564, places=5)
        self.assertEqual(expected['grade'], 2)
        self.assertEqual(expected, albi(4, 1, 'g/dL', 'mg/dL'))
        self.assertEqual(albi(41, 13)['grade'], 1)
        self.assertEqual(albi(25, 55)['grade'], 3)
        for albumin, bilirubin in ((None, 10), (41, None), (None, None)):
            self.assertIsNone(albi(albumin, bilirubin))
        for value in (0, -1, True, float('nan'), float('inf'), '32'):
            with self.assertRaises(ValueError):
                albi(value, 10)
        with self.assertRaises(ValueError):
            albi(41, 17, 'g/ml')
        with self.assertRaises(ValueError):
            albi(41, 0)

    def test_published_timelines(self):
        data = json.loads((PUBLIC / 'physiology.json').read_text())
        self.assertEqual(data, timelines())
        self.assertIsNone(data['cases']['HCC'][-1]['albi'])
        for visits in data['cases'].values():
            days = [v['day'] for v in visits]
            self.assertEqual(days, sorted(set(days)))
            self.assertEqual(days[0], 0)


class CohortTests(unittest.TestCase):
    def test_exact_keys_and_duplicates(self):
        people = {'case1': {'key': 'A'}, 'case2': {'key': 'B'}, 'case3': {'key': 'C'}}
        records = [{'key': k} for k in ('A', 'B', 'B', ' C', None, '  ', 'D')]
        pairs, flow = pair_rows(people, records, 'key')
        self.assertEqual(list(pairs), ['case1'])
        self.assertEqual(flow, dict(clinicalRows=7, imagingPatients=3, matched=1, duplicateRows=2,
                                    missingKeys=2, clinicalOnly=2, imagingOnly=2))
        with self.assertRaises(ValueError):
            pair_rows({'case1': {'key': 'A'}, 'case2': {'key': 'A'}}, records, 'key')

    def test_missingness_and_time(self):
        self.assertEqual(quality('clinrisk_score', -999), 'sentinel')
        self.assertEqual(quality('chemotherapy', 'NA'), 'missing')
        self.assertEqual(quality('Interval_FU', -1), 'invalid')
        self.assertEqual(quality('Interval_BL', -1), 'observed')
        self.assertEqual(quality('progression_or_recurrence', 0), 'observed')
        self.assertEqual(describe('crlm', 'necrosis_percent')['window'], 'pathology')
        self.assertEqual(describe('hcc-tace', '1_mRECIST')['window'], 'followup')
        self.assertEqual(describe('crlm', 'overall_survival_months')['unit'], 'months')
        self.assertEqual(describe('hcc-tace', 'OS')['unit'], 'weeks')
        event = dict(window='baseline', quality='observed', collectionTime=-3, availableTime=2)
        self.assertFalse(available(event, 0))
        self.assertTrue(available(event, 2))
        self.assertFalse(available(dict(event, availableTime=None), 3))
        self.assertFalse(available(dict(event, availableTime=-4), 3))
        self.assertFalse(available(dict(event, window='outcome'), 3))

    def test_input_schema_and_local_parquet(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = Workbook()
            book.active.title = 'data table'
            book.active.append(['Patient-ID', 'age'])
            book.create_sheet('glossary')
            book.save(folder / 'wrong.xlsx')
            with self.assertRaises(ValueError):
                read_table(folder / 'wrong.xlsx', 'hcc-tace')
            patients = {'hcc0001': dict(series=[dict(date='2001-01-01'), dict(date='2001-01-15')])}
            values = {'Interval_FU': 2, '1_mRECIST_FU': 12, 'OS': 72}
            schema = {k: describe('hcc-tace', k) for k in values}
            summary, events = audit_rows('hcc-tace', patients, {'hcc0001': values}, schema)
            self.assertEqual(summary['intervals']['agree'], 1)
            self.assertEqual(events[1]['collectionTime'], 14)
            self.assertIsNone(events[1]['availableTime'])
            with self.assertRaises(ValueError):
                validate_events('crlm', events)
            with self.assertRaises(ValueError):
                validate_events('hcc-tace', [dict(events[0], caseAlias='case0001')])
            values['Interval_FU'] = 15
            summary, events = audit_rows('hcc-tace', patients, {'hcc0001': values}, schema)
            self.assertEqual(summary['intervals']['discordant'], 1)
            self.assertIsNone(events[1]['collectionTime'])
            (folder / 'cases.json').write_text(json.dumps([dict(caseAlias='hcc0001')]))
            parquet(folder, events)
            records = duckdb.read_parquet(str(folder / 'events.parquet')).fetchall()
            self.assertEqual(len(records), 3)

    def test_frame_orientation(self):
        axes = np.array([[1., 0, 0], [0, 1, 0]])
        ct = SimpleNamespace(ImageOrientationPatient=axes.ravel(), ImagePositionPatient=[1,2,3],
                             PixelSpacing=[2, .5], Rows=3, Columns=5)
        self.assertEqual(frame_alignment(ct, [1,2,3], axes, [2,.5]), 'direct')
        self.assertEqual(frame_alignment(ct, [3,6,3], -axes, [2,.5]), 'bothAxesReversed')
        self.assertEqual(frame_alignment(ct, [1,2,3], -axes, [2,.5]), 'mismatch')

    def test_only_whitelisted_counts_leave_local_storage(self):
        for dataset in ('crlm', 'hcc-tace'):
            bundle = json.loads((PUBLIC / f'{dataset}.json').read_text())
            metrics = dict(bundle, failures=0, patient='private')
            metrics['fields'] = dict(bundle['fields'], note='private')
            self.assertEqual(teaching(dataset, metrics), bundle)
            with self.assertRaises(ValueError):
                teaching(dataset, dict(metrics, failures=1))
            metrics['fields']['age']['observed'] = 'private'
            with self.assertRaises(ValueError):
                teaching(dataset, metrics)
