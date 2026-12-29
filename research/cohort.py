"""Resolve the TCIA CRLM release in the pinned public IDC index. Local files only."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
from importlib.metadata import distribution
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
import threading
import xml.etree.ElementTree as ET

import duckdb
import pydicom
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

if __package__:
    from .atlas.dicom import check
    from .atlas.infer import digest
else:
    from atlas.dicom import check
    from atlas.infer import digest

ROOT = Path(__file__).resolve().parents[1] / 'data_local' / 'idc26'
INDEX_SHA = '776043abf0734ae9e75f3309a78b37658cded0548a317257c02cc80ebd81bde8'
BUCKET = 'https://storage.googleapis.com/idc-open-data/'
LOCAL = threading.local()


def idc_index():
    path = distribution('idc-index-data').locate_file('idc_index_data/idc_index.parquet')
    check(digest(path) == INDEX_SHA, 'IDC index hash mismatch')
    return duckdb.read_parquet(str(path))


def cohort():
    rows = idc_index().filter(
        "collection_id='colorectal_liver_metastases' and analysis_result_id is null "
        "and source_DOI='10.7937/qxk2-qg03' and license_short_name='CC BY 4.0'"
    ).order('PatientID, Modality').project(
        'PatientID,StudyInstanceUID,SeriesInstanceUID,Modality,crdc_series_uuid,instanceCount').fetchall()
    patients = {}
    for patient, study, series, modality, prefix, count in rows:
        pair = patients.setdefault(patient, {})
        check(modality in ('CT', 'SEG') and modality not in pair, 'ambiguous series')
        pair[modality] = dict(study=study, series=series, prefix=prefix + '/', count=count)
    check(len(patients) == 197, 'unexpected cohort size')
    for pair in patients.values():
        check(pair['CT']['study'] == pair['SEG']['study'] and pair['SEG']['count'] == 1, 'invalid pair')
    return {f'case{i:04}': pair for i, pair in enumerate(patients.values(), 1)}


def get(url, **kwargs):
    if not hasattr(LOCAL, 'session'):
        session = requests.Session()
        retry = Retry(total=3, backoff_factor=0.4, status_forcelist=[429, 500, 502, 503, 504])
        session.mount('https://', HTTPAdapter(max_retries=retry))
        LOCAL.session = session
    response = LOCAL.session.get(url, timeout=(6, 25), **kwargs)
    response.raise_for_status()
    return response.content


def fetch_file(folder, series, item):
    key = item.findtext('{*}Key')
    etag = item.findtext('{*}ETag').strip('"')
    size = int(item.findtext('{*}Size'))
    check(key.startswith(series['prefix']) and key.endswith('.dcm'), 'foreign object')
    path = folder / Path(key).name
    data = path.read_bytes() if path.exists() else get(BUCKET + key)
    check(len(data) == size and hashlib.md5(data, usedforsecurity=False).hexdigest() == etag, 'object mismatch')
    if not path.exists():
        with NamedTemporaryFile(dir=folder, delete=False) as stream:
            stream.write(data)
        Path(stream.name).replace(path)
    ds = pydicom.dcmread(path, stop_before_pixels=True, specific_tags=['SeriesInstanceUID','StudyInstanceUID'])
    check(ds.SeriesInstanceUID == series['series'] and ds.StudyInstanceUID == series['study'], 'UID mismatch')


def fetch_series(case, modality, series, pool=None, *, root=ROOT / 'cases'):
    folder = root / case / modality.lower()
    folder.mkdir(exist_ok=True, parents=True)
    root = ET.fromstring(get(BUCKET, params={'prefix': series['prefix']}))
    items = [item for item in root.findall('{*}Contents') if item.findtext('{*}Key').endswith('.dcm')]
    check(len(items) == series['count'], 'series count mismatch')
    if pool:
        jobs = [pool.submit(fetch_file, folder, series, item) for item in items]
        for job in as_completed(jobs):
            job.result()
    else:
        for item in items:
            fetch_file(folder, series, item)
    check(len(list(folder.glob('*.dcm'))) == series['count'], 'unexpected local file count')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage', choices=['index', 'seg', 'ct'])
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument('--case', action='append')
    selection.add_argument('--fixtures', action='store_true', help='Only the ten Atlas development cases')
    args = parser.parse_args()
    pairs = cohort()
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT / 'index.json').write_text(json.dumps(pairs, indent=2))
    fixtures = json.loads(Path(__file__).with_name('fixtures.json').read_text())
    cases = list(fixtures.values()) if args.fixtures else args.case or list(pairs)
    check(set(cases) <= pairs.keys(), 'unknown IDC alias')
    print(len(cases), 'cases,', sum(pairs[c]['CT']['count'] for c in cases), 'slices', flush=True)
    if args.stage == 'index':
        return 0
    failures = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        if args.stage == 'seg':
            jobs = {pool.submit(fetch_series, c, 'SEG', pairs[c]['SEG']): c for c in cases}
            for n, job in enumerate(as_completed(jobs), 1):
                if job.exception():
                    failures[jobs[job]] = type(job.exception()).__name__
                if n % 10 == 0:
                    print(n, 'processed,', len(failures), 'failed', flush=True)
        else:
            for case in cases:
                try:
                    fetch_series(case, 'CT', pairs[case]['CT'], pool)
                    print(case, 'verified', flush=True)
                except Exception as exc:
                    failures[case] = type(exc).__name__
    print(len(cases) - len(failures), 'verified,', len(failures), 'failed')
    (ROOT / (args.stage + '-failures.json')).write_text(json.dumps(failures, indent=2))
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
