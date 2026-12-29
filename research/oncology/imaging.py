"""Read existing CRLM reference masks and audit HCC acquisitions without assigning a contrast phase."""
from collections import Counter, defaultdict
import hashlib
import json

import numpy as np
import pydicom

from ..atlas.dicom import check, close, geometry
from ..atlas.infer import digest
from .sources import LOCAL, PILOT


def native_records(folder):
    manifest = json.loads((folder / 'manifest.json').read_text())
    check(manifest['configSha256'] == digest(folder / 'config.json'), 'native configuration mismatch')
    check(json.loads((folder / 'config.json').read_text())['task'] == 'liver_vessels', 'expected task 008')
    entries = {row['case']: row for row in manifest['results']}
    check(len(entries) == len(manifest['results']), 'duplicate native alias')
    return entries


def verify_native_pair(alias, patient, record):
    check(record and record['case'] == alias and record['model']['task'] == 'liver_vessels', 'missing native case')
    segs = list((LOCAL.parent / 'idc26' / 'cases' / alias / 'seg').glob('*.dcm'))
    check(len(segs) == 1 and digest(segs[0]) == record['segSha256'], 'unverified native SEG')
    ds = pydicom.dcmread(segs[0], stop_before_pixels=True, specific_tags=['PatientID','SeriesInstanceUID','StudyInstanceUID'])
    series = next(s for s in patient['series'] if s['modality'] == 'SEG')
    check(ds.PatientID == patient['key'] and ds.SeriesInstanceUID == series['series']
          and ds.StudyInstanceUID == series['study'], 'foreign native SEG')


def measure(alias, patient, folder, record):
    verify_native_pair(alias, patient, record)
    path = folder / alias / 'reference.npz'
    check(digest(path) == record['outputs']['reference.npz'], 'reference mask hash mismatch')
    spacing = np.asarray(record['spacingKjiMm'])
    check(spacing.shape == (3,) and np.isfinite(spacing).all() and (spacing > 0).all(), 'bad spacing')
    unit = float(np.prod(spacing) / 1000)
    with np.load(path) as data:
        liver = data['Liver']
        check(list(liver.shape) == record['shapeKji'] and liver.dtype == bool and liver.any(), 'bad liver grid')
        union = np.zeros_like(liver)
        lesions = []
        for name in data.files:
            if not name.startswith('Tumor_'):
                continue
            mask = data[name]
            check(mask.shape == liver.shape and mask.dtype == bool and mask.any(), 'invalid label mask')
            union |= mask
            points = np.argwhere(mask)
            lesions.append(dict(label=name, volumeMl=len(points) * unit, centerKji=points.mean(axis=0).tolist(),
                                extentKjiMm=((np.ptp(points, axis=0) + 1) * spacing).tolist()))
        remnant = data['Liver Remnant']
        check(remnant.shape == liver.shape and remnant.dtype == bool, 'bad remnant grid')
        return dict(caseAlias=alias, spacingKjiMm=spacing.tolist(), liverMl=int(liver.sum()) * unit,
                    lesionUnionMl=int(union.sum()) * unit, inLiverMl=int((liver & union).sum()) * unit,
                    retrospectiveRemnantMl=int(remnant.sum()) * unit, labels=lesions,
                    referenceSha256=record['outputs']['reference.npz'])


def frame_alignment(ct, position, orientation, spacing):
    axes = np.asarray(ct.ImageOrientationPatient).reshape(2, 3)
    origin = np.asarray(ct.ImagePositionPatient)
    if not close(spacing, ct.PixelSpacing):
        return 'mismatch'
    if close(orientation, axes) and close(position, origin, .01):
        return 'direct'
    opposite = origin + axes[0] * (ct.Columns-1) * spacing[1] + axes[1] * (ct.Rows-1) * spacing[0]
    if close(orientation, -axes) and close(position, opposite, .01):
        return 'bothAxesReversed'
    return 'mismatch'


def frame_audit(seg, slices):
    refs = seg.ReferencedSeriesSequence
    check(len(refs) == 1 and seg.SegmentationType == 'BINARY', 'unexpected HCC segmentation')
    declared = {s.ReferencedSOPInstanceUID for s in refs[0].ReferencedInstanceSequence}
    check(declared <= slices.keys(), 'missing series-level CT reference')
    shared = seg.SharedFunctionalGroupsSequence[0]
    axes = np.asarray(shared.PlaneOrientationSequence[0].ImageOrientationPatient).reshape(2, 3)
    spacing = np.asarray(shared.PixelMeasuresSequence[0].PixelSpacing)
    counts = Counter()
    links = Counter()
    acquisitions = set()
    for frame in seg.PerFrameFunctionalGroupsSequence:
        sources = {s.ReferencedSOPInstanceUID for derivation in frame.DerivationImageSequence
                   for s in derivation.SourceImageSequence}
        counts['missing' if not sources else 'single' if len(sources) == 1 else 'multiple'] += 1
        position = np.array(frame.PlanePositionSequence[0].ImagePositionPatient)
        for uid in sources:
            check(uid in slices, 'missing frame CT reference')
            ct = slices[uid]
            check(ct.StudyInstanceUID == seg.StudyInstanceUID and ct.SeriesInstanceUID == refs[0].SeriesInstanceUID
                  and (ct.Rows, ct.Columns) == (seg.Rows, seg.Columns),
                  'foreign CT frame')
            if ct.FrameOfReferenceUID != seg.FrameOfReferenceUID:
                links['foreignFrame'] += 1
            acquisitions.add(str(ct.AcquisitionNumber))
            links[frame_alignment(ct, position, axes, spacing)] += 1
            if uid not in declared:
                links['undeclared'] += 1
    check(sum(counts.values()) == seg.NumberOfFrames, 'inconsistent frame count')
    return dict(frames=int(seg.NumberOfFrames), single=counts['single'], multiple=counts['multiple'],
                missing=counts['missing'], linkQC=dict(links), referencedAcquisitions=len(acquisitions),
                uniqueMapping=counts['single'] == seg.NumberOfFrames and len(acquisitions) == 1
                and not links['mismatch'] and not links['undeclared'] and not links['foreignFrame'])


def pilot(alias, patient):
    check(alias in PILOT, 'outside pilot')
    groups = defaultdict(list)
    slices, segmentations, hashes = {}, [], []
    dates = sorted({s['date'] for s in patient['series']})
    for n, series in enumerate(patient['series']):
        paths = sorted((LOCAL / 'hcc' / alias / f'series{n:02}').glob('*.dcm'))
        check(len(paths) == series['count'], 'incomplete HCC download')
        for path in paths:
            hashes.append(digest(path))
            ds = pydicom.dcmread(path, stop_before_pixels=True)
            check(ds.PatientID == patient['key'] and ds.StudyInstanceUID == series['study']
                  and ds.SeriesInstanceUID == series['series'] and ds.Modality == series['modality'], 'mixed HCC series')
            if ds.Modality == 'SEG':
                segmentations.append((ds, dates.index(series['date'])))
                continue
            check(ds.SOPInstanceUID not in slices, 'duplicate CT instance')
            slices[ds.SOPInstanceUID] = ds
            groups[(dates.index(series['date']), n, ds.AcquisitionNumber)].append(ds)
    check(len(segmentations) == 1 and len(dates) == 2, 'unexpected HCC study count')
    seg, timepoint = segmentations[0]
    stacks = []
    for (visit, series_number, acquisition), images in sorted(groups.items()):
        grid = geometry(images)
        stacks.append(dict(visit=visit, series=series_number, acquisition=int(acquisition),
                           spacingKjiMm=grid.spacing.tolist(), shapeKji=list(grid.shape),
                           phase='unknown', descriptionSuggestsPrecontrast='PRE LIVER' in images[0].get('SeriesDescription', '')))
    return dict(caseAlias=alias, ctSlices=len(slices), stacks=stacks, segVisit=timepoint,
                sourceSha256=hashlib.sha256(''.join(sorted(hashes)).encode()).hexdigest(),
                **frame_audit(seg, slices))
