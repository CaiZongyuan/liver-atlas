"""Verify downloaded comparisons against the Python kernel and paired native CT/SEG caches."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from .__main__ import CODE, ROOT, write
from .dicom import check
from .infer import digest
from .metrics import dice
from .plan import evaluate, load_case


def aligned(inputs, run):
    alias = json.loads((CODE.parent / 'fixtures.json').read_text())[inputs.case_id]
    records = [r for r in json.loads((run / 'manifest.json').read_text())['results'] if r['case'] == alias]
    check(len(records) == 1, 'missing or duplicate native case')
    row = records[0]
    path = run / alias / 'reference.npz'
    sha = digest(path)
    check(sha == row['outputs']['reference.npz'], 'stale native reference')
    affine = np.asarray(row['ijkToLpsMm'], dtype=float)
    check(affine.shape == (4, 4) and np.isfinite(affine).all() and
          np.allclose(affine[3], [0, 0, 0, 1]) and
          np.allclose(affine[:3, :3].T @ affine[:3, :3], np.diag(inputs.spacing[::-1]**2), atol=1e-6, rtol=0),
          'native grid is not an isometric crop')
    offset = inputs.native_offset
    crop = tuple(slice(start, start + n) for start, n in zip(offset, inputs.liver.shape))
    check(all(v >= 0 for v in offset), 'invalid crop offset')
    with np.load(path) as refs:
        names = {'Tumor_' + i: m for i, m in inputs.labels.items()}
        check(set(names) == {key for key in refs.files if key.startswith('Tumor_')}, 'different target set')
        for key, mask in {'Liver': inputs.liver, **names}.items():
            full = refs[key]
            check(list(full.shape) == row['shapeKji'] and np.array_equal(full[crop], mask)
                  and full.sum() == mask.sum(), 'native label mismatch')
    return dict(shapeKji=row['shapeKji'], cropOffsetKji=offset, referenceSha256=sha,
                ijkToLpsMm=affine.tolist(), voxelMl=float(abs(np.linalg.det(affine[:3, :3])) / 1000)), crop, path


def verify(browser, result):
    for key in ['planId', 'revision', 'constraintChecks']:
        check(browser[key] == result[key], f'comparison mismatch for {key}')
    for key in ['retainedVoxels', 'removedVoxels', 'liverVoxels', 'retainedTargetMl', 'retainedLesionUnionMl']:
        check(abs(browser['volumetry'][key] - result['volumetry'][key]) < 1e-9, f'volume mismatch for {key}')
    differences = []
    for a, b in zip(browser['byTarget'], result['byTarget'], strict=True):
        for key in ['labelId', 'retainedVoxels', 'removedVoxels']:
            check(a[key] == b[key], f'target mismatch for {key}')
        if a['signedMinMm'] is None or b['signedMinMm'] is None:
            check(a['signedMinMm'] == b['signedMinMm'], 'missing distance')
        else:
            differences.append(abs(a['signedMinMm'] - b['signedMinMm']))
    for system in ['PV', 'HV']:
        a, b = browser['vesselImpact'][system], result['vesselImpact'][system]
        for key in ['events', 'knownVoxels', 'atRiskMl', 'unknownMl']:
            check(a[key] == b[key], f'{system} mismatch for {key}')
        for edge, crossings in b['crossingEvidence'].items():
            for local, web in zip(crossings, a['crossingEvidence'][edge], strict=True):
                check(local['labelIds'] == web['labelIds'] and abs(local['distanceMm'] - web['distanceMm']) < 1e-8,
                      'nearest label mismatch')
    check(max(differences, default=0) < 1e-8, 'distance mismatch')
    return differences


def replay(file, native, runs):
    comparison = json.loads(file.read_text(encoding='utf8'))
    check(comparison['version'] == 1 and len(comparison['plans']) == len(comparison['results']) == 4,
          'expected a four-plan export')
    inputs = load_case(comparison['caseId'], vascular=True)
    alignment, crop, path = aligned(inputs, native)
    rows = []
    errors = []
    runs.mkdir(parents=True, exist_ok=True)
    output = runs / ('replay-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
    with TemporaryDirectory(dir=runs) as tmp:
        stage = Path(tmp) / 'output'
        stage.mkdir()
        for letter, spec, browser in zip('ABCD', comparison['plans'], comparison['results'], strict=True):
            result, removed, retained = evaluate(spec, inputs)
            errors.extend(verify(browser, result))
            native_mask = np.zeros(alignment['shapeKji'], dtype='u1')
            native_mask[crop] = removed.astype('u1') + 2 * retained
            with np.load(path) as refs:
                check(np.array_equal(native_mask > 0, refs['Liver']), 'native partition mismatch')
                if 'retrospective' in browser:
                    measured = dice(native_mask == 2, refs['Liver Remnant'])
                    check(abs(measured - browser['retrospective']['dice']) < 1e-9, 'retrospective mismatch')
                    result['retrospectiveDice'] = measured
            filename = letter + '.npz'
            np.savez_compressed(stage / filename, removed=native_mask == 1, retained=native_mask == 2)
            result['removedMaskRef'] = filename + '#removed'
            result['retainedMaskRef'] = filename + '#retained'
            result['provenance']['maskGrid'] = 'native KJI'
            for target in result['byTarget']:
                point = target['evidence']
                if point:
                    ijk = [*point['nativeKji'][::-1], 1]
                    point['lpsMm'] = (np.array(alignment['ijkToLpsMm']) @ ijk)[:3].tolist()
            rows.append(dict(slot=letter, plan=spec, result=result, nativeMaskSha256=digest(stage / filename),
                             nativeRetainedMl=int(np.count_nonzero(native_mask == 2)) * alignment['voxelMl']))
        summary = dict(caseId=inputs.case_id, plans=len(rows), distanceSamples=len(errors),
                       maxDeltaMm=max(errors) if errors else None,
                       p95DeltaMm=float(np.percentile(errors, 95)) if errors else None)
        write(stage / 'report.json', dict(summary=summary, alignment=alignment, comparisonSha256=digest(file), rows=rows))
        stage.rename(output)
    print(output.name, summary, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native', type=Path, required=True)
    parser.add_argument('comparisons', type=Path, nargs='+')
    args = parser.parse_args()
    for file in args.comparisons:
        replay(file, args.native, ROOT / 'runs')
