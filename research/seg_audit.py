"""Audit original SEG objects independently of CT availability or inference."""
import json
from pathlib import Path
import re

import numpy as np
import pydicom

from atlas.dicom import check, InputError
from atlas.infer import digest

ROOT = Path(__file__).resolve().parents[1] / 'data_local' / 'idc26'


def audit(path, pair):
    ds = pydicom.dcmread(path)
    check(ds.SegmentationType == 'BINARY' and ds.Modality == 'SEG', 'expected binary SEG')
    check(ds.SeriesInstanceUID == pair['SEG']['series'] and ds.StudyInstanceUID == pair['CT']['study'],
          'incorrect SEG series')
    series, = ds.ReferencedSeriesSequence
    check(series.SeriesInstanceUID == pair['CT']['series'], 'incorrect referenced CT')
    sources = {item.ReferencedSOPInstanceUID for item in series.ReferencedInstanceSequence}
    check(len(sources) <= pair['CT']['count'], 'too many sources')
    names = {s.SegmentNumber: s.SegmentLabel for s in ds.SegmentSequence}
    required = {'Liver', 'Liver Remnant', 'Portal', 'Hepatic'}
    check(len(names) == len(set(names.values())) == len(ds.SegmentSequence)
          and required <= set(names.values()) and all(re.fullmatch('Tumor_[0-9]+', name)
          for name in set(names.values()) - required), 'unexpected labels')
    measures = ds.SharedFunctionalGroupsSequence[0].PixelMeasuresSequence[0]
    spacing = np.array([measures.SpacingBetweenSlices, *measures.PixelSpacing], float)
    check(np.isfinite(spacing).all() and np.all(spacing > 0), 'invalid SEG spacing')
    unit = float(np.prod(spacing) / 1000)
    frames = ds.PerFrameFunctionalGroupsSequence
    check(len(frames) == ds.NumberOfFrames, 'incorrect frame count')
    seen = set()
    pixels = ds.pixel_array
    volumes = dict.fromkeys(names.values(), 0)
    targets = {}
    for frame, image in zip(frames, pixels, strict=True):
        source, = frame.DerivationImageSequence[0].SourceImageSequence
        uid = source.ReferencedSOPInstanceUID
        label = names[frame.SegmentIdentificationSequence[0].ReferencedSegmentNumber]
        check(uid in sources and (uid, label) not in seen, 'foreign or duplicate SEG frame')
        seen.add((uid, label))
        volumes[label] += np.count_nonzero(image)
        if label.startswith('Tumor_'):
            if uid not in targets:
                targets[uid] = image.copy()
            else:
                targets[uid] |= image
    check(all(volumes.values()), 'empty label')
    union = sum(np.count_nonzero(v) for v in targets.values())
    count = sum(n for label, n in volumes.items() if label.startswith('Tumor_'))
    return dict(segSha256=digest(path), spacingKjiMm=spacing.tolist(), frames=len(frames),
                labels=len(names) - len(required), liverMl=volumes['Liver'] * unit,
                unionMl=union * unit, repeatedMl=(count - union) * unit)


def main():
    index = json.loads((ROOT / 'index.json').read_text())
    records, failures = {}, {}
    for case, pair in index.items():
        try:
            path, = (ROOT / 'cases' / case / 'seg').glob('*.dcm')
            records[case] = audit(path, pair)
        except Exception as exc:
            failures[case] = str(exc) if isinstance(exc, InputError) else type(exc).__name__
    report = dict(verified=len(records), failures=failures, cases=records)
    (ROOT / 'seg-audit.json').write_text(json.dumps(report, indent=2, allow_nan=False))
    print(len(records), 'verified,', len(failures), 'failed')
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
