"""Lesson 29 audit. All source rows and image-level results are local."""
import csv
from datetime import datetime, timezone
from importlib.metadata import version
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from time import perf_counter

import duckdb
import psutil

from ..atlas.__main__ import fingerprint, write
from ..atlas.dicom import check, InputError
from ..atlas.infer import digest
from ..cohort import INDEX_SHA
from .clinical import audit_rows, DISPLAY, pair_rows, read_table
from .imaging import measure, native_records, pilot
from .physiology import timelines
from .sources import HERE, PILOT, PUBLIC, REGISTRY, RUNS, SOURCES, imaging, workbook

EVENT_TYPES = dict(sourceDataset='VARCHAR', caseAlias='VARCHAR', disease='VARCHAR', cohortVersion='VARCHAR',
                   code='VARCHAR', window='VARCHAR', unit='VARCHAR', rawValue='VARCHAR', quality='VARCHAR',
                   numericValue='DOUBLE', textCategory='VARCHAR', timeAnchor='VARCHAR',
                   collectionTime='DOUBLE', availableTime='DOUBLE')
FLOW = ('clinicalRows', 'missingKeys', 'duplicateRows', 'imagingPatients', 'matched', 'imagingOnly', 'clinicalOnly')
PILOT_FIELDS = ('reviewed', 'ctSlices', 'acquisitions', 'baselineSEG', 'uniqueMapping', 'frames',
                'single', 'multiple', 'missing', 'foreignFrameCases', 'reversedCases')


def parquet(folder, events):
    with duckdb.connect(config={'threads': 2, 'memory_limit': '512MB'}) as con:
        definition = ', '.join(f'"{key}" {kind}' for key, kind in EVENT_TYPES.items())
        con.execute(f'CREATE TABLE events ({definition})')
        rows = [tuple(event[key] for key in EVENT_TYPES) for event in events]
        if rows:
            con.executemany('INSERT INTO events VALUES (' + ','.join('?' * len(EVENT_TYPES)) + ')', rows)
        con.table('events').write_parquet(str(folder / 'events.parquet'))
        con.execute('CREATE TABLE measurements AS SELECT * FROM read_json_auto(?)', [str(folder / 'cases.json')])
        con.table('measurements').write_parquet(str(folder / 'measurements.parquet'))


def tables(dataset):
    patients = imaging(dataset)
    rows, schema = read_table(workbook(dataset), dataset)
    pairs, flow = pair_rows(patients, rows, SOURCES[dataset]['key'])
    metrics, events = audit_rows(dataset, patients, pairs, schema)
    metrics['flow'] = flow
    metrics['ctSeries'] = sum(s['modality'] == 'CT' for p in patients.values() for s in p['series'])
    metrics['segSeries'] = sum(s['modality'] == 'SEG' for p in patients.values() for s in p['series'])
    return patients, pairs, metrics, schema, events


def summarize_pilot(rows):
    return dict(reviewed=len(rows), ctSlices=sum(row['ctSlices'] for row in rows),
                acquisitions=sum(len(row['stacks']) for row in rows), baselineSEG=sum(row['segVisit'] == 0 for row in rows),
                foreignFrameCases=sum(bool(row['linkQC'].get('foreignFrame')) for row in rows),
                reversedCases=sum(bool(row['linkQC'].get('bothAxesReversed')) for row in rows),
                **{k: sum(row[k] for row in rows) for k in ('uniqueMapping', 'frames', 'single', 'multiple', 'missing')})


def cohort_run(folder, dataset, native):
    patients, pairs, metrics, schema, events = tables(dataset)
    crlm = dataset == 'crlm'
    records = native_records(native) if crlm else None
    cases, failures = [], []
    subset = sorted(pairs) if crlm else PILOT
    for alias in subset:
        try:
            check(alias in pairs, 'no unique clinical match')
            if crlm:
                row = measure(alias, patients[alias], native, records.get(alias))
            else:
                row = pilot(alias, patients[alias])
            cases.append(row)
        except Exception as exc:
            failures.append(dict(caseAlias=alias, reason=str(exc) if isinstance(exc, InputError) else type(exc).__name__))
    metrics.update(audited=len(cases), failures=len(failures))
    if not crlm:
        metrics['pilot'] = summarize_pilot(cases)
    write(folder / 'features_schema.json', dict(fields=schema, eventTypes=EVENT_TYPES, timeUnit='days'))
    write(folder / 'cases.json', cases)
    if cases:
        parquet(folder, events)
    with (folder / 'metrics.csv').open('w', encoding='utf8', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['field', 'window', 'observed', 'missing', 'sentinel', 'invalid'])
        for key, counts in metrics['fields'].items():
            writer.writerow([key, schema[key]['window'], *counts.values()])
    return metrics, failures


def peak_mib():
    if sys.platform == 'win32':
        return psutil.Process().memory_info().peak_wset / 2**20
    import resource
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (2**20 if sys.platform == 'darwin' else 1024)


def run(lesson, dataset=None, native=None):
    check((lesson == 28 and not dataset) or (lesson == 29 and dataset in SOURCES), 'select a dataset for lesson 29 only')
    check(bool(native) == (dataset == 'crlm'), 'CRLM requires --native pointing to an existing 008 run')
    start = perf_counter()
    stamp = datetime.now(timezone.utc)
    RUNS.mkdir(parents=True, exist_ok=True)
    destination = RUNS / (f'l{lesson}-{dataset or "synthetic"}-' + stamp.strftime('%Y%m%dT%H%M%S%fZ'))
    config = dict(lesson=lesson, dataset=dataset, started=stamp.isoformat(), split='descriptive', seed=None,
                  registryDate=REGISTRY['checked'], registrySha256=digest(HERE / 'registry.json'))
    if dataset:
        config.update(source=SOURCES[dataset], indexSha256=INDEX_SHA)
        if native:
            config['nativeManifestSha256'] = digest(native / 'manifest.json')
        else:
            config['pilot'] = list(PILOT)
    with TemporaryDirectory(dir=RUNS) as tmp:
        folder = Path(tmp) / 'artifacts'
        folder.mkdir()
        write(folder / 'config.json', config)
        if lesson == 29:
            metrics, failures = cohort_run(folder, dataset, native)
            flow = metrics['flow']
            summary = (f"{flow['matched']} paired records. {metrics['audited']} imaging audits. {len(failures)} read failures. "
                       f"{metrics['verifiedAtAnchor']} events with verified availability at the prediction anchor.")
            if 'pilot' in metrics:
                summary += f" {metrics['pilot']['uniqueMapping']} pilot cases with a unique SEG mapping."
        else:
            metrics, failures = timelines(), []
            flow = dict(syntheticScenarios=len(metrics['cases']))
            summary = 'Two synthetic teaching sequences. ALBI is graded before rounding.'
            write(folder / 'features_schema.json', dict(anchor='diagnosis', day='relative days', albuminGL='g/L',
                                                        bilirubinUmolL='µmol/L', diameterMm='mm'))
            with (folder / 'metrics.csv').open('w', encoding='utf8', newline='') as stream:
                writer = csv.writer(stream)
                writer.writerow(['disease', 'stage', 'day', 'albi'])
                for disease, timeline in metrics['cases'].items():
                    for event in timeline:
                        writer.writerow([disease, event['stage'], event['day'], (event['albi'] or {}).get('score')])
        write(folder / 'cohort_flow.json', flow)
        write(folder / 'metrics.json', metrics)
        write(folder / 'failures.json', failures)
        (folder / 'report.md').write_text(f'# Lesson {lesson} · {dataset or "synthetic"}\n\n{summary}\n', encoding='utf8')
        files = {p.name: digest(p) for p in folder.iterdir()}
        packages = ('numpy', 'pydicom', 'duckdb', 'openpyxl', 'idc-index-data', 'jsonschema', 'psutil')
        code = [*HERE.glob('*.py'), HERE / 'clinical-event.schema.json', HERE.parent / 'cohort.py',
                HERE.parent / 'atlas' / 'dicom.py', HERE.parent / 'atlas' / 'infer.py']
        write(folder / 'manifest.json', dict(files=files, seconds=perf_counter()-start, peakRamMiB=peak_mib(), device='CPU',
                                             codeSha256=fingerprint(code), versions={p: version(p) for p in packages}))
        folder.rename(destination)
    return destination


def counts(record, keys):
    check(isinstance(record, dict) and set(record) == set(keys), 'unexpected aggregate fields')
    check(all(type(v) is int and v >= 0 for v in record.values()), 'expected nonnegative counts')
    return {k: record[k] for k in keys}


def teaching(dataset, metrics):
    """Build a closed schema from counts. No arbitrary source strings or case identifiers."""
    source = SOURCES[dataset]
    flow = counts(metrics['flow'], FLOW)
    n = flow['matched']
    check(flow['imagingPatients'] == source['patients'] == n + flow['imagingOnly'], 'imaging flow mismatch')
    check(flow['clinicalRows'] == n + flow['missingKeys'] + flow['duplicateRows'] + flow['clinicalOnly'], 'clinical flow mismatch')
    check(0 < n <= source['patients'] and metrics['failures'] == 0, 'missing cohort or incomplete imaging audit')
    ages = metrics['ageBands']
    check(len(ages) == 4 and all(type(v) is int and v >= 0 for v in ages), 'invalid age counts')
    fields = {}
    for name in DISPLAY[dataset]:
        cell = counts(metrics['fields'][name], ('observed','missing','sentinel','invalid'))
        check(sum(cell.values()) == n, 'field count mismatch')
        fields[name] = cell
    check(sum(ages) == fields['age']['observed'], 'age distribution mismatch')
    sizes = counts({k: metrics[k] for k in ('ctSeries','segSeries','audited')}, ('ctSeries','segSeries','audited'))
    out = dict(version=1, dataset=dataset, evidence='measured', sourceSha256=source['sha256'],
               flow=flow, **sizes, ageBands=ages, fields=fields)
    if dataset == 'hcc-tace':
        out['intervals'] = counts(metrics['intervals'], ('agree','discordant','ambiguous'))
        check(sum(out['intervals'].values()) == fields['Interval_FU']['observed'], 'interval count mismatch')
        p = counts(metrics['pilot'], PILOT_FIELDS)
        check(p['reviewed'] == len(PILOT) == sizes['audited'] and p['frames'] == p['single'] + p['multiple'] + p['missing'],
              'pilot count mismatch')
        out['pilot'] = p
    else:
        check(sizes['audited'] == n, 'incomplete native audit')
    return out


def evaluate(folder, export=False):
    manifest = json.loads((folder / 'manifest.json').read_text())
    for name in ('config.json', 'metrics.json', 'failures.json'):
        check(name in manifest['files'], 'missing run file')
    for name, sha in manifest['files'].items():
        path = (folder / name).resolve()
        check(path.is_relative_to(folder.resolve()) and path.is_file() and digest(path) == sha, 'stale or incomplete run')
    config = json.loads((folder / 'config.json').read_text(encoding='utf8'))
    metrics = json.loads((folder / 'metrics.json').read_text())
    check(not json.loads((folder / 'failures.json').read_text()), 'inspect failures.json before exporting')
    if config['lesson'] in (30, 31):
        from .study import study_export
        name, data = study_export(folder, config, metrics, manifest)
    elif config['lesson'] == 28:
        check(metrics == timelines(), 'changed synthetic scenarios')
        name, data = 'physiology', timelines()
    else:
        name = config['dataset']
        check(config['lesson'] == 29 and config['source'] == SOURCES[name] and config['indexSha256'] == INDEX_SHA,
              'unverified cohort version')
        data = teaching(name, metrics)
    if export:
        PUBLIC.mkdir(parents=True, exist_ok=True)
        write(PUBLIC / (name + '.json'), data)
    return data
