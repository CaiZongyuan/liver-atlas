"""One record per patient. Input features are explicitly whitelisted for each retrospective analysis."""
import csv
import hashlib
from io import TextIOWrapper
import json
import math
from tempfile import NamedTemporaryFile
from zipfile import ZipFile

import numpy as np

from ..atlas.dicom import check
from ..atlas.infer import digest
from ..cohort import get
from .clinical import pair_rows, read_table
from .imaging import native_records, verify_native_pair
from .sources import LOCAL, REGISTRY, SOURCES, imaging, workbook

RAD_SHA = REGISTRY['additional']['radiomics']['sha256']
RAD_URL = REGISTRY['additional']['radiomics']['url']


def radiomics_file(fetch=False):
    path = LOCAL / 'radiomics.zip'
    if fetch and not path.exists():
        LOCAL.mkdir(exist_ok=True, parents=True)
        data = get(RAD_URL)
        check(hashlib.sha256(data).hexdigest() == RAD_SHA, 'radiomics download version changed')
        with NamedTemporaryFile(dir=LOCAL, delete=False) as f:
            f.write(data)
        Path(f.name).replace(path)
    check(path.exists() and digest(path) == RAD_SHA, 'missing or stale radiomics archive')
    return path


def radiomics():
    with ZipFile(radiomics_file()) as archive:
        def read(name, columns):
            with TextIOWrapper(archive.open(name), encoding='utf-8-sig') as f:
                records = {}
                for row in csv.DictReader(f):
                    key = row['ID']
                    check(key and key not in records, 'ambiguous radiomics key')
                    records[key] = [float(row[k]) for k in columns]
                return records
        patients = read('AuxiliaryData.csv', ['TTR_durations', 'TTR_events', 'CRS'])
        shapes = read('Largest.csv', ['original_shape_VoxelVolume', 'original_shape_Maximum3DDiameter'])
    check(patients.keys() == shapes.keys() and len(patients) == 251, 'unpaired radiomics rows')
    rows = []
    for i, key in enumerate(sorted(patients), 1):
        time, event, score = patients[key]
        volume, diameter = shapes[key]
        rows.append(dict(caseAlias=f'rad{i:04}', time=time, event=event, CRS=score,
                         logLargestVolume=math.log1p(volume), logMaxDiameter=math.log1p(diameter)))
    return rows, dict(releasedRows=len(rows), paperSample=241, sampleReconciled=False, timeUnitVerified=False)


def paired(dataset):
    data, _ = read_table(workbook(dataset), dataset)
    patients = imaging(dataset)
    pairs, flow = pair_rows(patients, data, SOURCES[dataset]['key'])
    check(flow['matched'] == SOURCES[dataset]['patients'] and flow['matched'] == len(data), 'unpaired table')
    return patients, pairs


def crlm(native):
    patients, pairs = paired('crlm')
    records = native_records(native)
    rows = []
    recurrence, competing = 0, 0
    for alias, row in pairs.items():
        entry = records[alias]
        path = native / alias / 'metrics.json'
        check(entry['mode'] == 'auto' and entry['model']['task'] == 'liver_vessels'
              and digest(path) == entry['outputs']['metrics.json'], 'unverified auto features')
        verify_native_pair(alias, patients[alias], entry)
        # Only use the model's prediction totals. Reference labels and retrospective remnant are excluded.
        data = json.loads(path.read_text())
        candidates = data['candidates']
        check(data['case'] == alias and np.isclose(data['predMl'], sum(v['volumeMl'] for v in candidates)),
              'inconsistent component volume')
        recurred, died = row['progression_or_recurrence'], row['vital_status']
        event = int(bool(recurred or died))
        check(recurred in (0, 1) and died in (0, 1) and row['vital_status_DFS'] == event,
              'ambiguous DFS outcome')
        recurrence += recurred
        competing += int(died and not recurred)
        rows.append(dict(caseAlias=alias, time=row['months_to_DFS_progression'], event=event,
                         age=row['age'], sex=row['sex'], chemo_before_liver_resection=row['chemo_before_liver_resection'],
                         autoLogVolume=math.log1p(data['predMl']), autoLogComponents=math.log1p(len(candidates))))
    return rows, dict(recurrence=recurrence, deathWithoutRecurrence=competing,
                      emptyPredictions=sum(r['autoLogComponents'] == 0 for r in rows))


def hcc():
    _, pairs = paired('hcc-tace')
    rows, readers = [], []
    for alias, row in pairs.items():
        check(row['CPS'] in ('A','B','C') and row['AFP'] >= 0, 'unexpected baseline category')
        size = row['1_RECIST_BL']
        rows.append(dict(caseAlias=alias, time=row['TTP'], event=row['Censored_0_progressed_1'], age=row['age'],
                         Sex=row['Sex'], ChildPughBC=int(row['CPS'] != 'A'), logAFP=math.log1p(row['AFP']),
                         **{'1_RECIST_BL': np.nan if size is None else float(size)}))
        readers.append([row[f'{i}_mRECIST'] for i in range(1, 4)])
    complete = [codes for codes in readers if None not in codes]
    return rows, dict(completeReadings=len(complete), unanimousReadings=sum(len(set(codes)) == 1 for codes in complete),
                      responseCodeMappingVerified=False, missingBaselineSize=sum(math.isnan(r['1_RECIST_BL']) for r in rows))
