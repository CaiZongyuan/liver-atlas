"""Single-frame CT and binary, native-grid TCIA SEG. Arrays use KJI."""
from dataclasses import dataclass
import re

import nibabel as nib
import numpy as np
import pydicom


@dataclass
class Grid:
    shape: tuple
    ijk_lps: np.ndarray
    slices: dict
    study: str
    frame: str
    series: str
    patient: str

    @property
    def ras(self):
        return np.diag([-1, -1, 1, 1]) @ self.ijk_lps

    @property
    def spacing(self):
        return np.linalg.norm(self.ijk_lps[:3, :3], axis=0)[::-1]


class InputError(ValueError):
    """Validation error safe to include in a run manifest."""


def check(condition, reason):
    if not condition:
        raise InputError(reason)


def close(a, b, tolerance=1e-5):
    return np.allclose(a, b, atol=tolerance, rtol=0)


def geometry(headers):
    check(len(headers) >= 2, 'CT requires at least two slices')
    first = headers[0]
    orientation = np.asarray(first.ImageOrientationPatient, float)
    i, j = orientation.reshape(2, 3)
    k = np.cross(i, j)
    directions = np.column_stack([i, j, k])
    check(close(directions.T @ directions, np.eye(3)), 'invalid CT axes')
    spacing = np.asarray(first.PixelSpacing, float)
    check(np.all(spacing > 0), 'invalid CT spacing')
    for ds in headers:
        for field in ('StudyInstanceUID', 'SeriesInstanceUID', 'FrameOfReferenceUID',
                      'PatientID', 'Rows', 'Columns'):
            check(getattr(first, field) and getattr(ds, field) == getattr(first, field), 'mixed CT series')
        check(ds.Modality == 'CT' and ds.get('NumberOfFrames', 1) == 1, 'expected single-frame CT')
        check(close(ds.ImageOrientationPatient, orientation) and close(ds.PixelSpacing, spacing),
              'inconsistent CT sampling')
    positions = np.array([ds.ImagePositionPatient for ds in headers], float)
    order = np.argsort(positions @ k)
    positions = positions[order]
    step = ((positions[-1] - positions[0]) @ k) / (len(headers) - 1)
    predicted = positions[0] + np.arange(len(headers))[:, None] * step * k
    check(step > 0 and close(positions, predicted, 0.01), 'duplicate, tilted or irregular slices')
    for ds in headers:
        if 'SpacingBetweenSlices' in ds:
            check(close(abs(ds.SpacingBetweenSlices), step, 0.01), 'missing slices or inconsistent spacing')
    slices = {headers[x].SOPInstanceUID: n for n, x in enumerate(order)}
    check(len(slices) == len(headers) and all(slices), 'invalid CT instance IDs')
    affine = np.eye(4)
    affine[:3, :3] = directions * [spacing[1], spacing[0], step]
    affine[:3, 3] = positions[0]
    return Grid((len(headers), first.Rows, first.Columns), affine, slices,
                first.StudyInstanceUID, first.FrameOfReferenceUID, first.SeriesInstanceUID,
                first.PatientID)


def read_ct(paths):
    grid = geometry([pydicom.dcmread(path, stop_before_pixels=True) for path in paths])
    hu = np.empty(grid.shape, dtype=np.float32)
    for path in paths:
        ds = pydicom.dcmread(path)
        check(ds.get('RescaleType', 'HU') == 'HU' and ds.RescaleSlope > 0, 'invalid HU scaling')
        hu[grid.slices[ds.SOPInstanceUID]] = ds.pixel_array.astype(np.float32) * float(
            ds.RescaleSlope) + float(ds.RescaleIntercept)
    check(np.isfinite(hu).all(), 'nonfinite HU')
    return grid, nib.Nifti1Image(hu.T, grid.ras)


def read_seg(path, grid):
    ds = pydicom.dcmread(path)
    check(ds.Modality == 'SEG' and ds.SegmentationType == 'BINARY', 'expected binary SEG')
    check(ds.FrameOfReferenceUID == grid.frame and ds.StudyInstanceUID == grid.study
          and ds.PatientID == grid.patient, 'foreign SEG')
    check((ds.Rows, ds.Columns) == grid.shape[1:], 'SEG dimensions differ')
    if 'ReferencedSeriesSequence' in ds:
        check({s.SeriesInstanceUID for s in ds.ReferencedSeriesSequence} == {grid.series}, 'foreign CT series')
    shared = ds.SharedFunctionalGroupsSequence[0]
    axes = grid.ijk_lps[:3, :3] / grid.spacing[::-1]
    check(close(shared.PlaneOrientationSequence[0].ImageOrientationPatient, axes.T[:2].ravel()),
          'SEG orientation differs')
    measures = shared.PixelMeasuresSequence[0]
    check(close(measures.PixelSpacing, grid.spacing[1:]), 'SEG spacing differs')
    if 'SpacingBetweenSlices' in measures:
        check(close(measures.SpacingBetweenSlices, grid.spacing[0], 0.01), 'SEG slice spacing differs')
    names = {s.SegmentNumber: s.SegmentLabel for s in ds.SegmentSequence}
    required = {'Liver', 'Liver Remnant', 'Hepatic', 'Portal'}
    check(len(names) == len(set(names.values())) == len(ds.SegmentSequence)
          and required <= set(names.values()), 'ambiguous or missing SEG labels')
    for name in set(names.values()) - required:
        check(re.fullmatch(r'Tumor_[0-9]+', name), 'unknown SEG label')
    masks = {name: np.zeros(grid.shape, bool) for name in names.values()}
    seen = set()
    frames = ds.PerFrameFunctionalGroupsSequence
    check(len(frames) == ds.NumberOfFrames, 'SEG frame count mismatch')
    pixels = ds.pixel_array.reshape(len(frames), ds.Rows, ds.Columns)
    for frame, image in zip(frames, pixels, strict=True):
        check('PixelMeasuresSequence' not in frame and 'PlaneOrientationSequence' not in frame,
              'unsupported per-frame SEG geometry')
        segment = frame.SegmentIdentificationSequence[0].ReferencedSegmentNumber
        sources = [s.ReferencedSOPInstanceUID for d in frame.DerivationImageSequence
                   for s in d.SourceImageSequence]
        check(len(sources) == 1 and sources[0] in grid.slices, 'unmapped SEG frame')
        z = grid.slices[sources[0]]
        pos = frame.PlanePositionSequence[0].ImagePositionPatient
        check(close(pos, (grid.ijk_lps @ [0, 0, z, 1])[:3], 0.01), 'SEG position disagrees with UID')
        check((segment, z) not in seen, 'duplicate SEG frame')
        seen.add((segment, z))
        masks[names[segment]][z] = image
    check({s for s, z in seen} == set(names), 'missing SEG frames')
    return masks
