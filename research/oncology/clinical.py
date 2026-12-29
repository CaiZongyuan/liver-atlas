"""Disease-specific dictionaries, one-to-one joins and local event materialization."""
from collections import Counter
from datetime import date
import json
import math
import warnings

from jsonschema import Draft202012Validator
from openpyxl import load_workbook

from ..atlas.dicom import check
from .sources import HERE, SOURCES

# Only these numeric summaries, with these exact names, can enter the teaching bundle.
DISPLAY = {
    'crlm': ['age', 'chemo_before_liver_resection', 'clinrisk_score', 'necrosis_percent',
             'total_response_percent', 'progression_or_recurrence', 'months_to_DFS_progression',
             'overall_survival_months'],
    'hcc-tace': ['age', 'CPS', 'Tr_Size', 'AFP', 'chemotherapy', 'Interval_FU', '1_mRECIST',
                 '3_mRECIST', 'TTP', 'OS'],
}
SKIP = {'Patient-ID', 'TCIA_ID', 'De-identify Scout Name', 'relevant_notes'}
SURVIVAL = {'TTP', 'OS', 'Death_1_StillAliveorLostToFU_0', 'Censored_0_progressed_1'}
CRLM_BASELINE = {'age', 'sex', 'major_comorbidity', 'chemo_before_liver_resection'}


def describe(dataset, code):
    unit = 'years' if code == 'age' else None
    if dataset == 'crlm':
        if code.startswith(('progression_', 'months_to_', 'vital_status', 'overall_survival')):
            window = 'outcome'
            if code.startswith(('months_to_', 'overall_survival')):
                unit = 'months'
        elif code in CRLM_BASELINE:
            window = 'baseline'
        elif code in ('clinrisk_score', 'clinrisk_stratified', 'extrahep_disease'):
            window = 'uncertain'
        else:
            window = 'pathology'
            if code.endswith('_percent') and code != 'fibrosis_greater_40_percent':
                unit = 'fraction'
    else:
        unit = {'Interval_BL': 'days', 'Interval_FU': 'weeks', 'TTP': 'weeks', 'OS': 'weeks',
                'AFP': 'ng/mL', 'Tr_Size': 'cm'}.get(code, unit)
        if code in SURVIVAL:
            window = 'outcome'
        elif code == 'chemotherapy':
            window = 'treatment'
        elif code == 'Interval_FU' or (code[0].isdigit() and not code.endswith('_BL')):
            window = 'followup'
        elif code in ('Pathology', 'Interval_BL'):
            window = 'uncertain'
        else:
            window = 'baseline'
    return dict(window=window, unit=unit)


def read_table(path, dataset):
    source = SOURCES[dataset]
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        with warnings.catch_warnings():
            warnings.filterwarnings('ignore', message='Unknown extension is not supported.*', category=UserWarning)
            rows = [row for row in book[source['sheet']].values if any(v is not None for v in row)]
            dictionary = {row[0]: list(row[1:]) for row in book[source['dictionary']].values if row[0]}
    finally:
        book.close()
    headers = rows.pop(0)
    check(headers[0] == source['key'] and len(set(headers)) == len(headers), 'invalid clinical header')
    check(set(DISPLAY[dataset]) <= set(headers), 'missing teaching fields')
    columns = [c for c in headers if c not in SKIP]
    check(set(columns) <= set(dictionary), 'undocumented clinical fields')
    schema = {code: dict(**describe(dataset, code), dictionary=dictionary[code]) for code in columns}
    return [dict(zip(headers, row, strict=True)) for row in rows], schema


def pair_rows(patients, rows, key):
    """Exact string keys within a single pinned collection. Quarantine all ambiguous records."""
    counts = Counter(row[key] for row in rows if isinstance(row.get(key), str) and row[key].strip())
    unique = {row[key]: row for row in rows if counts[row.get(key)] == 1}
    keys = [p['key'] for p in patients.values()]
    check(len(set(keys)) == len(keys), 'duplicate imaging key')
    pairs = {alias: unique[p['key']] for alias, p in patients.items() if p['key'] in unique}
    flow = dict(clinicalRows=len(rows), missingKeys=len(rows) - sum(counts.values()),
                duplicateRows=sum(n for n in counts.values() if n > 1), imagingPatients=len(keys),
                matched=len(pairs), imagingOnly=len(keys) - len(pairs), clinicalOnly=len(unique) - len(pairs))
    return pairs, flow


def quality(code, value):
    if value is None or (isinstance(value, str) and value.strip().upper() in ('', 'NA', 'NOT STATED')):
        return 'missing'
    if value == -999:
        return 'sentinel'
    if code in ('Interval_FU', 'OS', 'TTP', 'age', 'Tr_Size') and value <= 0:
        return 'invalid'
    if isinstance(value, float) and not math.isfinite(value):
        return 'invalid'
    return 'observed'


def available(event, cutoff):
    return (event['quality'] == 'observed' and event['window'] == 'baseline'
            and event['availableTime'] is not None and event['availableTime'] <= cutoff
            and (event['collectionTime'] is None or event['collectionTime'] <= event['availableTime']))


def validate_events(dataset, events):
    schema = json.loads((HERE / 'clinical-event.schema.json').read_text(encoding='utf8'))
    validator = Draft202012Validator(schema)
    for event in events:
        check(event['sourceDataset'] == dataset and event['cohortVersion'] == SOURCES[dataset]['version']
              and validator.is_valid(event), 'foreign or invalid clinical event')


def audit_rows(dataset, patients, pairs, schema):
    counts = {name: Counter() for name in schema}
    ages = [0, 0, 0, 0]
    intervals = Counter()
    events = []
    for alias, row in pairs.items():
        dates = sorted({date.fromisoformat(s['date']) for s in patients[alias]['series']})
        interval = row.get('Interval_FU')
        follow = None
        if dataset == 'hcc-tace' and quality('Interval_FU', interval) == 'observed':
            # Comparing the two date gaps is QC, never a way to identify a patient or select a phase.
            if len(dates) != 2:
                intervals['ambiguous'] += 1
            elif abs((dates[1] - dates[0]).days - interval * 7) > 1:
                intervals['discordant'] += 1
            else:
                intervals['agree'] += 1
                follow = interval * 7
        for code, definition in schema.items():
            raw = row[code]
            flag = quality(code, raw)
            counts[code][flag] += 1
            value = raw if flag == 'observed' else None
            if code == 'age' and value is not None:
                ages[sum(value >= boundary for boundary in (50, 60, 70))] += 1
            window = definition['window']
            when = follow if window == 'followup' else None
            if dataset == 'hcc-tace' and code.endswith('_BL'):
                when = 0
            # The tables do not contain per-result release timestamps. Never infer them from collection time.
            events.append(dict(sourceDataset=dataset, caseAlias=alias, disease='HCC' if dataset == 'hcc-tace' else 'CRLM',
                               cohortVersion=SOURCES[dataset]['version'], code=code, window=window, unit=definition['unit'],
                               rawValue=None if raw is None else str(raw), quality=flag,
                               numericValue=value if type(value) in (float, int) else None,
                               textCategory=value if isinstance(value, str) else None,
                               timeAnchor='baselineCT' if dataset == 'hcc-tace' else 'resection',
                               collectionTime=when, availableTime=None))
    fields = {code: {q: values[q] for q in ['observed', 'missing', 'sentinel', 'invalid']}
              for code, values in counts.items()}
    validate_events(dataset, events)
    summary = dict(ageBands=ages, fields=fields, verifiedAtAnchor=sum(available(e, 0) for e in events),
                   intervals={key: intervals[key] for key in ('agree', 'discordant', 'ambiguous')})
    return summary, events
