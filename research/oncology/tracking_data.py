"""Select pairs with independent, versioned BAMF AI segmentations. No corrected masks."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import hashlib

import numpy as np
import pydicom

from ..atlas.dicom import check, geometry
from ..atlas.infer import digest
from ..cohort import fetch_series, idc_index
from .sources import LOCAL, REGISTRY, imaging

# First three IDC v26 aliases with automatic AIMI objects at both dates, before any outcome review.
PAIRS = ('hcc0001', 'hcc0005', 'hcc0006')
AIMI = REGISTRY['additional']['aimi']
AI_DOI = AIMI['doi']


def pair_index():
    patients = imaging('hcc-tace')
    derived = idc_index().filter(
        f"collection_id='hcc_tace_seg' and analysis_result_id='{AIMI['analysisResult']}' "
        f"and source_DOI='{AI_DOI}' and license_short_name='CC BY 4.0' and Modality='SEG' "
        f"and SeriesDescription='{AIMI['description']}'"
    ).order('StudyDate, SeriesInstanceUID').project(
        'PatientID, StudyInstanceUID, SeriesInstanceUID, crdc_series_uuid, instanceCount').fetchall()
    annotations = defaultdict(list)
    for key, study, series, prefix, count in derived:
        annotations[key].append(dict(study=study, series=series, prefix=prefix+'/', count=count))
    selected = {}
    for alias, patient in patients.items():
        dates = {s['study']: s['date'] for s in patient['series'] if s['modality'] == 'CT'}
        masks = [s for s in annotations[patient['key']] if s['study'] in dates]
        if len(set(dates.values())) == 2 and len({dates[s['study']] for s in masks}) == 2:
            selected[alias] = dict(**patient, masks=masks)
        if len(selected) == len(PAIRS):
            break
    check(tuple(selected) == PAIRS, 'paired sample changed')
    return selected


def fetch_pairs():
    with ThreadPoolExecutor(max_workers=5) as pool:
        for alias, data in pair_index().items():
            for n, series in enumerate(data['masks']):
                fetch_series(alias, f'ai{n:02}', series, pool, root=LOCAL / 'hcc')
            print(alias, len(data['masks']), 'AIMI series verified', flush=True)
            for n, series in enumerate(data['series']):
                fetch_series(alias, f'series{n:02}', series, pool, root=LOCAL / 'hcc')
            print(alias, len(data['series']), 'source series verified', flush=True)


def dicom_files(alias, series, name, key):
    paths = sorted((LOCAL / 'hcc' / alias / name).glob('*.dcm'))
    check(len(paths) == series['count'], 'missing series files, run data fetch --pairs')
    for path in paths:
        ds = pydicom.dcmread(path, stop_before_pixels=True)
        check(ds.PatientID == key and ds.StudyInstanceUID == series['study'] and
              ds.SeriesInstanceUID == series['series'], 'foreign study or series')
        yield path, ds


def frame_sources(frame):
    return {s.ReferencedSOPInstanceUID for d in frame.DerivationImageSequence for s in d.SourceImageSequence}


def visit_candidates(alias, patient):
    """Use only acquisitions that explain every frame by SOP reference; never choose by response."""
    choices = defaultdict(dict)
    for i, mask in enumerate(patient['masks']):
        [(path, seg)] = dicom_files(alias, mask, f'ai{i:02}', patient['key'])
        check(len(seg.ReferencedSeriesSequence) == 1, 'multiple referenced series')
        source = seg.ReferencedSeriesSequence[0].SeriesInstanceUID
        [(n, series)] = [(j, s) for j, s in enumerate(patient['series']) if s['series'] == source]
        check(series['study'] == mask['study'] and series['modality'] == 'CT', 'wrong SEG study')
        groups = defaultdict(dict)
        for file, header in dicom_files(alias, series, f'series{n:02}', patient['key']):
            groups[int(header.AcquisitionNumber)][header.SOPInstanceUID] = (file, header)
        check(sum(map(len, groups.values())) == series['count'], 'duplicate acquisition UID')
        frames = [frame_sources(f) for f in seg.PerFrameFunctionalGroupsSequence]
        all_uids = set().union(*groups.values())
        check(all(refs <= all_uids for refs in frames), 'unexpected CT source in AIMI SEG')
        valid = [number for number, group in groups.items() if all(len(refs.intersection(group)) == 1 for refs in frames)]
        if len(valid) != 1:
            continue
        number = valid[0]
        date = series['date']
        check(number not in choices[date], 'duplicate acquisition candidate')
        choices[date][number] = (groups[number], path, sum(len(refs) > 1 for refs in frames))
    check(len(choices) == 2, 'incomplete visit pair')
    first, second = sorted(choices)
    common = choices[first].keys() & choices[second].keys()
    check(common, 'no common acquisition number')
    number = min(common)
    return number, [choices[time][number] for time in (first, second)]


def aligned_frame(pixels, ct, frame, axes, spacing):
    source = np.asarray(ct.ImageOrientationPatient).reshape(2, 3)
    origin = np.array(ct.ImagePositionPatient, dtype=float)
    check(np.allclose(spacing, ct.PixelSpacing, rtol=0, atol=1e-5), 'pixel spacing mismatch')
    for axis, length, step in [(0, ct.Columns, spacing[1]), (1, ct.Rows, spacing[0])]:
        if np.allclose(axes[axis], -source[axis], atol=1e-6):
            origin += source[axis] * (length - 1) * step
            pixels = np.flip(pixels, axis=1-axis)
        else:
            check(np.allclose(axes[axis], source[axis], atol=1e-6), 'incompatible SEG orientation')
    check(np.allclose(frame.PlanePositionSequence[0].ImagePositionPatient, origin, rtol=0, atol=.01),
          'SEG origin does not match the referenced image')
    return pixels


def read_visit(group, path, ambiguous):
    grid = geometry([ds for _, ds in group.values()])
    seg = pydicom.dcmread(path)
    check(seg.FrameOfReferenceUID == grid.frame and seg.SegmentationType == 'BINARY'
          and (seg.Rows, seg.Columns) == grid.shape[1:], 'foreign SEG coordinate frame')
    labels = {s.SegmentNumber: s.SegmentLabel for s in seg.SegmentSequence}
    check(len(labels) == 2 and set(labels.values()) == {'Liver','Mass'}, 'unexpected AI labels')
    shared = seg.SharedFunctionalGroupsSequence[0]
    axes = np.asarray(shared.PlaneOrientationSequence[0].ImageOrientationPatient).reshape(2, 3)
    spacing = np.asarray(shared.PixelMeasuresSequence[0].PixelSpacing)
    masks = {key: np.zeros(grid.shape, bool) for key in labels.values()}
    seen = set()
    for frame, image in zip(seg.PerFrameFunctionalGroupsSequence, seg.pixel_array, strict=True):
        check('PlaneOrientationSequence' not in frame and 'PixelMeasuresSequence' not in frame, 'variable frame grid')
        [uid] = frame_sources(frame).intersection(group)
        z = grid.slices[uid]
        name = labels[frame.SegmentIdentificationSequence[0].ReferencedSegmentNumber]
        check((name, z) not in seen, 'duplicate SEG frame')
        seen.add((name, z))
        masks[name][z] = aligned_frame(image, group[uid][1], frame, axes, spacing)
    liver = masks['Liver'] | masks['Mass']
    check(liver.any(), 'empty AI liver')
    hu = np.empty(grid.shape, dtype='f4')
    hashes = []
    for uid, (file, _) in group.items():
        hashes.append(digest(file))
        image = pydicom.dcmread(file)
        check(image.get('RescaleType', 'HU') == 'HU' and image.RescaleSlope > 0, 'invalid HU scaling')
        hu[grid.slices[uid]] = image.pixel_array.astype('f4') * image.RescaleSlope + image.RescaleIntercept
    check(np.isfinite(hu).all(), 'invalid HU volume')
    meta = dict(mode='auto', phase='unknown', ambiguousFrames=ambiguous, shape=list(grid.shape),
                spacingKjiMm=grid.spacing.tolist(), ijkToLpsMm=grid.ijk_lps.tolist(),
                maskSha256=digest(path), ctSha256=hashlib.sha256(''.join(sorted(hashes)).encode()).hexdigest())
    return hu, liver, masks['Mass'], meta
