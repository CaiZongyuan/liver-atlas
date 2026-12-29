"""Recompute a reference PlanSpec on the lossless teaching crop with explicit input revisions."""
import argparse
from dataclasses import dataclass
from datetime import datetime, timezone
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from uuid import uuid4

import numpy as np
from scipy.spatial import cKDTree

from .__main__ import CODE, DATA, ROOT, fingerprint, write
from .dicom import check
from .infer import digest
from .impact import SYSTEMS, estimate, load_layers, rooted, select_region
from .metrics import fraction
from .spatial import legacy_geometry, partition, volumetry


@dataclass
class PlanInputs:
    case_id: str
    liver: np.ndarray
    segments: np.ndarray
    labels: dict[str, np.ndarray]
    spacing: np.ndarray
    refs: dict
    native_offset: list[int] | None = None
    layers: dict | None = None

    def context(self, assisted=False):
        return dict(schemaVersion=2 if self.layers else 1, caseId=self.case_id,
                    mode='assisted' if assisted else 'reference',
                    coordinateFrameId=f'{self.case_id}:crop-xyz-mm-v1',
                    grid=dict(shapeKji=list(self.liver.shape), spacingKjiMm=self.spacing.tolist()),
                    inputRefs=self.refs.copy())


def read_reference(name):
    data = (DATA / 'v2' / name).read_bytes()
    manifest = json.loads((DATA / 'v2/manifest.json').read_text())
    check(hashlib.sha256(data).hexdigest() == manifest['sha256'].get(name), 'stale v2 input')
    record = json.loads(data)
    check(record['mode'] == 'reference' and manifest['version'] == 2, 'unexpected asset source')
    return record


def load_case(case, vascular=False):
    meta = json.loads((DATA / 'cases.json').read_text()).get(case)
    check(meta and 'counts' in meta, 'expected a spatial teaching case (case01–case03)')
    packed = (DATA / f'{case}.mask').read_bytes()
    marks = (DATA / f'{case}-labels.bits').read_bytes()
    bits = np.frombuffer(gzip.decompress(packed), '<u2').reshape(meta['shape'])
    labels = np.frombuffer(gzip.decompress(marks), 'u1').reshape(bits.shape)
    count = len(meta['lesions'])
    check(count <= 8 and int(labels.max()) < 1 << count, 'label count exceeds teaching encoding')
    check(np.array_equal(labels > 0, bits & 8 > 0), 'label union mismatch')
    masks = {str(i + 1): labels & (1 << i) > 0 for i in range(count)}
    check(all(np.count_nonzero(m) == row['n'] for m, row in zip(masks.values(), meta['lesions'])),
          'label count mismatch')
    refs = dict(maskSha256=hashlib.sha256(packed).hexdigest(), labelsSha256=hashlib.sha256(marks).hexdigest())
    # The paired CT alignment used for the click exercise also locates our crop in native KJI.
    offset = read_reference('clicks.json')['cases'][case]['offset']
    inputs = PlanInputs(case, bits & 1 > 0, (bits >> 8) & 15, masks, np.array(meta['sp']), refs, offset)
    if vascular:
        load_layers(inputs)
    return inputs


def make_spec(inputs, geometry):
    spec = dict(**inputs.context(), planId=uuid4().hex, revision=1, geometry=geometry,
                targetLabelIds=list(inputs.labels), researchConstraints={})
    if inputs.layers:
        spec['vascularReview'] = {}
    return spec


def validate(spec, inputs):
    check(isinstance(spec, dict), 'expected PlanSpec')
    reviews = spec.get('vascularReview', {})
    check(isinstance(reviews, dict) and set(reviews) <= set(SYSTEMS)
          and all(isinstance(rows, list) and rows for rows in reviews.values()), 'invalid vascular review')
    context = inputs.context(bool(reviews))
    fields = {'planId', 'revision', 'geometry', 'targetLabelIds', 'researchConstraints'}
    if inputs.layers:
        fields.add('vascularReview')
    check(set(spec) == set(context) | fields, 'invalid PlanSpec fields')
    for key, value in context.items():
        check(spec[key] == value, f'PlanSpec {key} mismatch')
    check(type(spec['schemaVersion']) is int, 'invalid schema version')
    check(isinstance(spec['planId'], str) and re.fullmatch(r'[A-Za-z0-9_.-]{1,128}', spec['planId']),
          'invalid plan ID')
    check(type(spec['revision']) is int and 1 <= spec['revision'] < 2**53, 'invalid revision')
    ids = spec['targetLabelIds']
    check(isinstance(ids, list) and all(isinstance(i, str) and i in inputs.labels for i in ids)
          and len(ids) == len(set(ids)), 'unknown or duplicate target label')
    constraints = spec['researchConstraints']
    supported = {'requestedMarginMm'}
    if inputs.layers:
        supported.update(['protectedBranchIds', 'minimumCoverage'])
    check(isinstance(constraints, dict) and set(constraints) <= supported, 'unsupported constraints')
    coverage = constraints.get('minimumCoverage', 0)
    check(type(coverage) in (float, int) and 0 <= coverage <= 1, 'invalid minimum coverage')
    if 'protectedBranchIds' in constraints:
        keys = {e['id'] for layer in inputs.layers.values() for e in layer['tree']['edges']}
        protected = constraints['protectedBranchIds']
        check(isinstance(protected, list) and all(isinstance(k, str) and k in keys for k in protected)
              and len(set(protected)) == len(protected), 'invalid protected branch')
    margin = constraints.get('requestedMarginMm', 0)
    check(type(margin) in (float, int) and math.isfinite(margin) and margin >= 0, 'invalid requested margin')
    liver = inputs.liver
    check(liver.ndim == 3 and liver.dtype == bool and liver.any(), 'expected nonempty binary liver')
    check(inputs.spacing.shape == (3,) and np.isfinite(inputs.spacing).all() and (inputs.spacing > 0).all(),
          'invalid KJI spacing')
    segments = inputs.segments
    check(segments.shape == liver.shape and segments.dtype.kind in 'iu' and np.array_equal(segments != 0, liver)
          and segments.min() >= 0 and segments.max() <= 8, 'invalid adjusted segments')
    check(all(m.shape == liver.shape and m.dtype == bool for m in inputs.labels.values()), 'invalid label grid')


def cut_faces(removed, retained, spacing):
    """Only faces shared by the two in-liver sets. Internal seams of unions disappear."""
    centers = []
    for axis in range(3):
        lo, hi = [slice(None)] * 3, [slice(None)] * 3
        lo[axis], hi[axis] = slice(None, -1), slice(1, None)
        a, b = tuple(lo), tuple(hi)
        border = (removed[a] & retained[b]) | (retained[a] & removed[b])
        kji = np.argwhere(border).astype(float)
        kji[:, axis] += 0.5
        centers.append(kji * spacing)
    points = np.concatenate(centers)
    return cKDTree(points) if len(points) else None


def target_metrics(label, mask, removed, inputs, interface, unit):
    inside = np.argwhere(mask & inputs.liver)
    count = len(inside)
    cut = removed[tuple(inside.T)]
    n = int(cut.sum())
    row = dict(labelId=label, inLiverVoxels=count, removedVoxels=n, retainedVoxels=count - n,
               removedMl=n * unit, retainedMl=(count - n) * unit, coverage=fraction(n, count),
               outsideLiverMl=(np.count_nonzero(mask) - count) * unit, signedMinMm=None, evidence=None)
    if count and interface is not None:
        distance, nearest = interface.query(inside * inputs.spacing)
        signed = np.where(cut, distance, -distance)
        index = signed.argmin()
        point = inside[index]
        row['signedMinMm'] = float(signed[index])
        row['evidence'] = dict(cropKji=point.tolist(), interfacePointMm=interface.data[nearest[index], ::-1].tolist())
        if inputs.native_offset is not None:
            row['evidence']['nativeKji'] = (point + inputs.native_offset).tolist()
    return row


def crossing_evidence(inputs, events):
    points = {key: row['crossingsKji'] for key, row in events.items() if row['crossingsKji']}
    evidence = {}
    if not points:
        return evidence
    labels = {key: np.argwhere(mask & inputs.liver) for key, mask in inputs.labels.items()}
    trees = {key: cKDTree(positions * inputs.spacing) for key, positions in labels.items() if len(positions)}
    for key, crossings in points.items():
        evidence[key] = []
        for point in crossings:
            distances = {k: float(tree.query(point * inputs.spacing)[0]) for k, tree in trees.items()}
            distance = min(distances.values(), default=None)
            nearest = [label for label, mm in distances.items() if abs(mm - distance) <= 1e-8]
            row = dict(labelIds=nearest, distanceMm=distance)
            if inputs.native_offset is not None:
                row['nativeKji'] = np.add(point, inputs.native_offset).tolist()
            evidence[key].append(row)
    return evidence


def constraint_checks(constraints, targets, impact, bound):
    checks = []
    for name in ('requestedMarginMm', 'minimumCoverage'):
        if name not in constraints:
            continue
        for target in targets or [None]:
            label = target['labelId'] if target else None
            value = target['signedMinMm' if name == 'requestedMarginMm' else 'coverage'] if target else None
            status = 'unknown'
            if value is not None:
                error = bound if name == 'requestedMarginMm' else 0
                if value + error < constraints[name]:
                    status = 'unmet'
                elif value - error >= constraints[name]:
                    status = 'met'
            checks.append(dict(name=name, labelId=label, status=status))
    for key in constraints.get('protectedBranchIds', []):
        layer = impact[key.split('-')[0]]
        status = layer['events'][key]['status']
        checks.append(dict(name='protectedBranchIds', branchId=key,
                           status={'crossing': 'unmet', 'fullyRemoved': 'unmet', 'intact': 'met'}.get(status, 'unknown')))
    return checks


def evaluate(spec, inputs, risk_masks=None):
    validate(spec, inputs)
    liver, spacing = inputs.liver, inputs.spacing
    reviews = spec.get('vascularReview', {})
    region = None
    if inputs.layers:
        forests = {s: rooted(inputs.layers[s], reviews.get(s, [])) for s in SYSTEMS}

        def region(geometry):
            return select_region(inputs.layers['PV'], forests['PV'], geometry, liver)

    removed, retained = partition(liver, inputs.segments, spacing, spec['geometry'], region)
    unit = float(np.prod(spacing) / 1000)
    interface = cut_faces(removed, retained, spacing)
    lesions = np.zeros_like(liver)
    selected = np.zeros_like(liver)
    for label, mask in inputs.labels.items():
        lesions |= mask
        if label in spec['targetLabelIds']:
            selected |= mask
    volumes = volumetry(liver, removed, retained, lesions, unit, selected)
    volumes.update(liverVoxels=int(np.count_nonzero(liver)), removedVoxels=int(np.count_nonzero(removed)),
                   retainedVoxels=int(np.count_nonzero(retained)),
                   nonTumorDenominatorMl=np.count_nonzero(liver & ~lesions) * unit,
                   retainedLesionUnionMl=np.count_nonzero(retained & lesions) * unit,
                   removedTargetMl=np.count_nonzero(removed & selected) * unit)
    targets = [target_metrics(i, inputs.labels[i], removed, inputs, interface, unit)
               for i in spec['targetLabelIds']]
    warnings = ['noFunctionalAssessment']
    impact = dict(PV='unknown', HV='unknown')
    if inputs.layers:
        impact, masks = estimate(inputs.layers, forests, liver, removed, retained, unit)
        for key in SYSTEMS:
            impact[key]['crossingEvidence'] = crossing_evidence(inputs, impact[key]['events'])
        if risk_masks is not None:
            risk_masks.update(masks)
        if impact['unknownEitherMl']:
            warnings.append('incompleteVascularEvidence')
    if len(reviews) < 2:
        warnings.append('unverifiedVascularRoots')
    if interface is None:
        warnings.append('noInternalCutInterface')
    if any(row['outsideLiverMl'] for row in targets):
        warnings.append('targetOutsideLiver')
    if any(not row['inLiverVoxels'] for row in targets):
        warnings.append('emptyTargetInLiver')
    # Half the largest face diagonal bounds the center-sampling error on the voxel interface only.
    bound = float(np.linalg.norm(np.sort(spacing)[1:]) / 2)
    grid = [spec['coordinateFrameId'], inputs.liver.shape, spacing.tolist()]
    result = dict(**inputs.context(bool(reviews)), planId=spec['planId'], revision=spec['revision'],
                  gridId=hashlib.sha256(json.dumps(grid).encode()).hexdigest(),
                  removedMaskRef='masks.npz#removed', retainedMaskRef='masks.npz#retained',
                  volumetry=volumes, byTarget=targets, researchConstraints=spec['researchConstraints'],
                  vesselImpact=impact, constraintChecks=constraint_checks(spec['researchConstraints'], targets, impact, bound),
                  uncertainty=dict(method='target voxel centers to internal face centers',
                                   sign='positive on removed side', faceSamplingBoundMm=bound),
                  validation=dict(disjoint=True, coversLiver=True, warnings=warnings),
                  provenance=dict(grid='teaching crop', cropOffsetKji=inputs.native_offset,
                                  specSha256=hashlib.sha256(json.dumps(spec, sort_keys=True).encode()).hexdigest(),
                                  segments='TotalSegmentator 2.14.0 task 570, reference liver fill',
                                  review='operator annotations' if reviews else 'unreviewed'))
    return result, removed, retained


def export(spec, result, removed, retained, runs, risk_masks=None):
    runs.mkdir(parents=True, exist_ok=True)
    run = runs / ('plan-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
    with TemporaryDirectory(dir=runs) as temp:
        folder = Path(temp) / 'output'
        folder.mkdir()
        write(folder / 'plan.json', spec)
        np.savez_compressed(folder / 'masks.npz', removed=removed, retained=retained, **(risk_masks or {}))
        write(folder / 'result.json', result)
        write(folder / 'manifest.json', dict(codeSha256=fingerprint(CODE.glob('*.py')),
                                             sha256={p.name: digest(p) for p in folder.iterdir()}))
        folder.rename(run)
    return run


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case', help='Spatial case for a new plan')
    parser.add_argument('--vascular', action='store_true', help='Include graph events and versioned territories')
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--spec', type=Path, help='Recompute an exported PlanSpec JSON')
    source.add_argument('--segments', type=int, nargs='*', help='Legacy removed IDs, empty to retain all')
    source.add_argument('--preset', choices=['segments', 'plane', 'sphere', 'bezier'])
    args = parser.parse_args()
    try:
        if args.spec:
            check(args.case is None, 'case is already specified in PlanSpec')
            spec = json.loads(args.spec.read_text(encoding='utf8'))
            check(isinstance(spec, dict) and isinstance(spec.get('caseId'), str), 'missing case ID')
            check(not args.vascular or spec.get('schemaVersion') == 2, 'cannot attach graphs to a v1 spec')
            inputs = load_case(spec['caseId'], spec.get('schemaVersion') == 2)
        else:
            inputs = load_case(args.case, args.vascular)
            if args.preset:
                bundle = read_reference(f'{args.case}-plans.json')
                presets = {p['surface']['type']: p['surface'] for p in bundle['plans']}
                geometry = legacy_geometry(presets[args.preset])
            else:
                geometry = dict(kind='segments', ids=args.segments)
            spec = make_spec(inputs, geometry)
        risk_masks = {}
        result, removed, retained = evaluate(spec, inputs, risk_masks)
        run = export(spec, result, removed, retained, ROOT / 'runs', risk_masks)
    except (ValueError, OSError, OverflowError, RecursionError) as exc:
        parser.error(str(exc))
    print(run.name)
    print(json.dumps(result['volumetry'], indent=2))
    print('QC', *result['validation']['warnings'])


if __name__ == '__main__':
    main()
