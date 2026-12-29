"""Local study runners and explicit aggregate exports for lessons 30 and 31."""
import csv
from datetime import datetime, timezone
import json
from importlib.metadata import version
import math
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

import numpy as np

from ..atlas.__main__ import fingerprint, write
from ..atlas.dicom import check, InputError
from ..atlas.infer import digest
from ..cohort import INDEX_SHA
from .audit import peak_mib
from .sources import HERE, RUNS
from .tracking_data import AI_DOI, PAIRS, pair_index

PROTOCOL = json.loads((HERE / 'protocol.json').read_text())


def tracking_summary(rows):
    check(tuple(row['caseAlias'] for row in rows) == PAIRS, 'incomplete tracking pilot')
    methods = {}
    for name in PROTOCOL['tracking']['methods']:
        metrics = [row['methods'][name] for row in rows]
        methods[name] = dict(medianDice=float(np.median([m['liverDice'] for m in metrics])),
                             minDice=min(m['liverDice'] for m in metrics),
                             folds=sum(m['foldedVoxels'] for m in metrics),
                             noMatchCases=sum(not m['matches'] for m in metrics),
                             notSampled=sum(len(m['notSampledBaseline'])+len(m['notSampledFollowup']) for m in metrics),
                             candidates=sum(len(m['matches']) for m in metrics),
                             unmatchedLeft=sum(len(m['unmatchedBaseline']) for m in metrics),
                             unmatchedRight=sum(len(m['unmatchedFollowup']) for m in metrics),
                             medianSeconds=float(np.median([m['seconds'] for m in metrics])))
    return dict(version=1, evidence='auto', cases=len(rows), methods=methods,
                ambiguousCases=sum(any(r[t]['ambiguousFrames'] for t in ['baseline','followup']) for r in rows),
                phaseConfirmed=0, independentTracks=0, precision=None, recall=None, treMm=None, mRECIST=None)


def run_tracking(folder):
    from .tracking import track
    rows, failures, table = [], [], []
    for alias, patient in pair_index().items():
        case_dir = folder / alias
        case_dir.mkdir()
        try:
            row = track(alias, patient, PROTOCOL['tracking'], case_dir)
            write(case_dir / 'case.json', row)
            rows.append(row)
            for name, m in row['methods'].items():
                table.append([alias, name, m['liverDice'], m['foldedVoxels'], len(m['matches']), m['seconds']])
            print(alias, 'complete', flush=True)
        except Exception as exc:
            reason = str(exc) if isinstance(exc, InputError) else type(exc).__name__
            failures.append(dict(caseAlias=alias, reason=reason))
            print(alias, reason, flush=True)
    with (folder / 'metrics.csv').open('w', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['alias','method','liverDice','folds','candidatePairs','seconds'])
        writer.writerows(table)
    write(folder / 'cohort_flow.json', dict(selected=len(PAIRS), completed=len(rows), failed=len(failures)))
    write(folder / 'features_schema.json', dict(direction='baseline LPS mm to follow-up LPS mm',
          native='26-connected AI components, voxel-center axial chords in mm and native volume in mL',
          comparison='nearest-neighbor labels on baseline comparison lattice'))
    return (tracking_summary(rows) if not failures else {}), failures


def run_study(lesson, native=None):
    start = perf_counter()
    stamp = datetime.now(timezone.utc)
    RUNS.mkdir(parents=True, exist_ok=True)
    output = RUNS / (f'l{lesson}-' + stamp.strftime('%Y%m%dT%H%M%S%fZ'))
    config = dict(lesson=lesson, started=stamp.isoformat(), indexSha256=INDEX_SHA, protocol=PROTOCOL)
    with TemporaryDirectory(dir=RUNS) as temp:
        folder = Path(temp) / 'output'
        folder.mkdir()
        if lesson == 30:
            config.update(aimi=AI_DOI, simpleITK=version('SimpleITK'))
            summary, failures = run_tracking(folder)
        else:
            from .survival import run_survival
            summary, failures = run_survival(folder, native, config)
        write(folder / 'config.json', config)
        write(folder / 'metrics.json', summary)
        write(folder / 'failures.json', failures)
        (folder / 'report.md').write_text(f'# L{lesson} · CPU\n\n' + json.dumps(summary, indent=2), encoding='utf8')
        files = {p.relative_to(folder).as_posix():digest(p) for p in folder.rglob('*') if p.is_file()}
        code = [*HERE.glob('*.py'), HERE / 'protocol.json', HERE / 'registry.json',
                HERE.parent / 'atlas' / 'dicom.py', HERE.parent / 'cohort.py']
        packages = ('numpy', 'pydicom', 'scipy', 'scikit-learn', 'idc-index-data', 'SimpleITK', 'duckdb', 'openpyxl')
        write(folder / 'manifest.json', dict(files=files, codeSha256=fingerprint(code),
              versions={key:version(key) for key in packages}, device='CPU', seconds=perf_counter()-start, peakRamMiB=peak_mib()))
        folder.rename(output)
    print(output, flush=True)
    return int(bool(failures))


def bounded(value, upper=1):
    check(type(value) in (int, float) and math.isfinite(value) and 0 <= value <= upper, 'invalid numerical summary')
    return value


def interval(values):
    check(isinstance(values, list) and len(values) == 2, 'expected two bounds')
    lo, hi = map(bounded, values)
    check(lo <= hi, 'reversed interval')
    return [lo, hi]


def score(item):
    return dict(value=bounded(item['value']), ci95=interval(item['ci95']))


def count(value, limit):
    check(type(value) is int, 'expected integer count')
    return bounded(value, limit)


def survival_summary(groups):
    """Only copy known counts, probabilities and fixed time points into the public artifact."""
    results = {}
    audits = {'crlm': ('recurrence', 'deathWithoutRecurrence', 'emptyPredictions'),
              'hcc-tace': ('completeReadings', 'unanimousReadings', 'missingBaselineSize'),
              'radiomics': ('releasedRows', 'paperSample')}
    for name, n in [('crlm',197), ('hcc-tace',105), ('radiomics',251)]:
        source = groups[name]
        events = count(source['events'], n)
        check(source['n'] == n and source['censored'] == n-events, 'cohort size changed')
        audit = {k:count(source['audit'][k], n) for k in audits[name]}
        horizons = PROTOCOL['survival']['horizons'][name]
        curve = []
        for row, x in zip(source['curve'], np.linspace(0, max(horizons), 25), strict=True):
            check(row['at'] == x, 'unexpected time point')
            curve.append(dict(at=float(x), survival=bounded(row['survival']), atRisk=count(row['atRisk'], n),
                              events=count(row['events'], events), censored=count(row['censored'], n-events)))
        models = {}
        for model in ('clinical','imaging','combined'):
            metrics = source['models'][model]
            estimates = []
            for point, at in zip(metrics['horizons'], horizons, strict=True):
                check(point['at'] == at, 'unexpected horizon')
                calibration = [dict(n=count(r['n'], n), predicted=bounded(r['predicted']), observed=bounded(r['observed']))
                               for r in point['calibration']]
                check(len(calibration) == 3 and sum(c['n'] for c in calibration) == n, 'invalid calibration')
                estimates.append(dict(at=at, auc=score(point['auc']), brier=bounded(point['brier']),
                                      brierCI=interval(point['brierCI']), calibration=calibration))
            models[model] = dict(concordance=score(metrics['concordance']),
                                 clippedConcordance=bounded(metrics['clippedConcordance']), horizons=estimates)
        results[name] = dict(n=n, events=events, censored=n-events, models=models, curve=curve, audit=audit)
    return dict(version=1, evidence='retrospective', groups=results)


def study_export(folder, config, metrics, manifest):
    check(config['protocol'] == PROTOCOL and config['indexSha256'] == INDEX_SHA, 'study protocol mismatch')
    if config['lesson'] == 30:
        check(config['aimi'] == AI_DOI, 'unexpected automatic annotation source')
        rows = []
        for case in PAIRS:
            file = f'{case}/case.json'
            check(file in manifest['files'], 'missing pair report')
            rows.append(json.loads((folder / file).read_text()))
        summary = tracking_summary(rows)
        check(metrics == summary, 'invalid tracking summary')
        for method in summary['methods'].values():
            bounded(method['medianDice'])
            bounded(method['minDice'])
            bounded(method['medianSeconds'], 86400)
            count(method['folds'], 10**8)
        return 'tracking', summary
    from .outcomes import RAD_SHA
    from .sources import SOURCES
    check(config['workbooks'] == {k:v['sha256'] for k, v in SOURCES.items()}
          and config['radiomicsSha256'] == RAD_SHA, 'outcome sources changed')
    return 'survival', survival_summary(metrics['groups'])
