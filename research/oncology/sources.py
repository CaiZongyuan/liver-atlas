"""Pinned public releases. Identifiers and clinical files stay in data_local."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

from ..atlas.dicom import check
from ..atlas.infer import digest
from ..cohort import fetch_series, get, idc_index

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LOCAL = ROOT / 'data_local' / 'oncology'
RUNS = ROOT / 'runs' / 'oncology'
PUBLIC = ROOT / 'public' / 'data' / 'oncology'
PILOT = ('hcc0001', 'hcc0002', 'hcc0003')
REGISTRY = json.loads((HERE / 'registry.json').read_text(encoding='utf8'))
SOURCES = REGISTRY['datasets']


def workbook(dataset, download=False):
    entry = SOURCES[dataset]
    path = LOCAL / f'{dataset}.xlsx'
    if download and not path.exists():
        LOCAL.mkdir(parents=True, exist_ok=True)
        data = get(entry['url'])
        check(hashlib.sha256(data).hexdigest() == entry['sha256'], 'new workbook version, review required')
        with NamedTemporaryFile(dir=LOCAL, delete=False) as stream:
            stream.write(data)
        Path(stream.name).replace(path)
    check(path.is_file(), 'clinical table missing, run data fetch')
    check(digest(path) == entry['sha256'], 'clinical workbook hash mismatch')
    return path


def imaging(dataset):
    source = SOURCES[dataset]
    rows = idc_index().filter(
        f"collection_id='{source['collection']}' and analysis_result_id is null "
        f"and source_DOI='{source['doi']}' and license_short_name='CC BY 4.0'"
    ).order('PatientID, StudyDate, StudyInstanceUID, SeriesInstanceUID').project(
        'PatientID, StudyInstanceUID, SeriesInstanceUID, Modality, crdc_series_uuid, instanceCount, StudyDate').fetchall()
    patients = defaultdict(list)
    for key, study, series, modality, prefix, count, date in rows:
        check(key and study and series and modality in ('SEG', 'CT'), 'invalid source identifiers')
        patients[key].append(dict(study=study, series=series, modality=modality, prefix=prefix+'/', count=count, date=date))
    check(len(patients) == source['patients'], 'unexpected IDC sample size')
    prefix = 'case' if dataset == 'crlm' else 'hcc'
    indexed = {f'{prefix}{i:04}': dict(key=key, series=series)
               for i, (key, series) in enumerate(patients.items(), 1)}
    if dataset == 'crlm':
        recorded = LOCAL.parent / 'idc26' / 'index.json'
        if recorded.is_file():
            cached = json.loads(recorded.read_text())
            check(cached.keys() == indexed.keys(), 'cached aliases differ')
            for alias, data in indexed.items():
                check(len(data['series']) == 2, 'unexpected CRLM series count')
                for row in data['series']:
                    original = cached[alias][row['modality']]
                    check(all(row[k] == v for k, v in original.items()), 'cached series differ')
    return indexed


def fetch_pilot():
    patients = imaging('hcc-tace')
    with ThreadPoolExecutor(max_workers=8) as pool:
        for alias in PILOT:
            for n, series in enumerate(patients[alias]['series']):
                fetch_series(alias, f'series{n:02}', series, pool, root=LOCAL / 'hcc')
                print(alias, n, series['modality'], series['count'], 'verified', flush=True)
