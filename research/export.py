"""Export reviewed derivatives on the existing teaching grid, never DICOM metadata."""
import argparse
import gzip
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

from atlas.dicom import check
from atlas.infer import digest
from atlas.territory import compare
from compare import read_case
from paired import DATA, HERE, align

OUT = DATA / 'v2'


def write_json(name, obj):
    (OUT / name).write_text(json.dumps(obj, separators=(',', ':'), allow_nan=False), encoding='utf8')


def describe(mask, spacing):
    components, count = ndi.label(mask, np.ones((3, 3, 3)))
    check(count < 256, 'too many components')
    items = []
    for i, box in enumerate(ndi.find_objects(components), 1):
        points = np.argwhere(components[box] == i) + [s.start for s in box]
        middle = points.mean(axis=0)
        nearest = np.linalg.norm((points - middle) * spacing, axis=1).argmin()
        items.append(dict(kji=points[nearest].tolist(), voxels=len(points)))
    return components.astype('u1'), items


def arena(old, new):
    fixtures = json.loads((HERE / 'fixtures.json').read_text())
    cases = json.loads((DATA / 'cases.json').read_text())
    for case, alias in fixtures.items():
        a, ma, pa = read_case(old, alias, 'liver_vessels')
        b, mb, pb = read_case(new, alias, 'liver_lesions')
        check(a['ctSha256'] == b['ctSha256'] and a['segSha256'] == b['segSha256'], 'unpaired')
        meta = cases[case]
        offset = align(case, meta, old / alias, pa, pb)['offsetKji']
        crop = tuple(slice(start, start + size) for start, size in zip(offset, meta['shape']))
        reference = np.frombuffer(gzip.decompress((DATA / (case + '.mask')).read_bytes()), '<u2')
        reference = (reference & 8 > 0).reshape(meta['shape'])
        _, targets = describe(reference, meta['sp'])
        models = []
        payload = []
        for info, row, mask in [(a, ma, pa), (b, mb, pb)]:
            check(mask[crop].sum() == mask.sum(), 'prediction outside teaching crop')
            labels, items = describe(mask[crop], meta['sp'])
            check(len(items) == len(row['candidates']) and len(targets) == len(row['targets']), 'label mismatch')
            payload.append(labels.tobytes())
            fields = ['dice', 'surfaceDice2mm', 'hd95Mm', 'iou0.1', 'iou0.25', 'iou0.5']
            models.append(dict(candidates=items, provenance=info['outputs']['prediction.nii.gz'],
                               **{key: row[key] for key in fields}))
        peak = int(np.argmax((pa[crop] ^ pb[crop]).sum(axis=(1, 2))))
        (OUT / f'{case}-models.bits').write_bytes(gzip.compress(b''.join(payload), mtime=0))
        write_json(f'{case}-models.json', dict(mode='auto', targets=targets, models=models, peak=peak))


def graph_bundle(run):
    cases = json.loads((DATA / 'cases.json').read_text())
    for case in ['case01', 'case02', 'case03']:
        folder = run / case
        meta = cases[case]
        spacing = np.array(meta['sp'])
        labels = np.frombuffer(gzip.decompress((DATA / (case + '-labels.bits')).read_bytes()), 'u1').reshape(meta['shape'])
        reference = json.loads((folder / 'slicer.json').read_text())
        systems = {}
        for system in ['PV','HV']:
            tree = json.loads((folder / (system + '.json')).read_text())
            check(tree['mode'] == 'reference' and not tree['directed'], 'unexpected graph source')
            edges = tree['edges']
            query = []
            for i in range(len(meta['lesions'])):
                points = np.argwhere(labels & (1 << i))
                index = cKDTree(points * spacing)
                nearest = []
                for j, edge in enumerate(edges):
                    distance, target = index.query(edge['kji'] * spacing)
                    step = int(distance.argmin())
                    nearest.append(dict(edge=j, step=step, distanceMm=round(float(distance[step]), 3),
                                        target=points[target[step]].tolist()))
                query.append(sorted(nearest, key=lambda row: row['distanceMm'])[:3])
            for edge in edges:
                del edge['polylineMm']
                edge['radiusMm'] = np.round(edge['radiusMm'], 3).tolist()
            vmtk = reference[system]
            vmtk['xyzMm'] = np.round(vmtk['xyzMm'], 3).tolist()
            systems[system] = dict(tree=tree, vmtk=vmtk, nearest=query)
        write_json(case + '-graph.json', systems)
        bits = np.frombuffer(gzip.decompress((DATA / (case + '.mask')).read_bytes()), '<u2').reshape(meta['shape'])
        liver = bits & 1 > 0
        report = json.loads((folder / 'metrics.json').read_text())['spatial']
        layers = []
        for system in ['PV', 'HV']:
            with np.load(folder / (system + '.npz')) as z:
                layer = z['territory']
                check(layer.max() < 256 and not layer[~liver].any(), 'invalid territory grid')
                layers.append(layer.astype('u1').tobytes())
        pv = json.loads((folder / 'PV.json').read_text())
        with np.load(folder / 'slicer-regions.npz') as regions:
            test, counts = compare(liver, spacing, pv['edges'], regions)
        check(counts['edges'] == reference['territory']['edges'], 'different territory seeds')
        layers.append(test.tobytes())
        write_json(case + '-regions.json', dict(mode='reference', systems=report['systems'], test=counts))
        (OUT / (case + '-regions.bits')).write_bytes(gzip.compress(b''.join(layers), mtime=0))


def plan_bundle(run):
    cases = json.loads((DATA / 'cases.json').read_text())
    for case in ['case01', 'case02', 'case03']:
        folder = run / case
        meta = cases[case]
        bits = np.frombuffer(gzip.decompress((DATA / (case + '.mask')).read_bytes()), '<u2').reshape(meta['shape'])
        liver = bits & 1 > 0
        slicer = json.loads((folder / 'slicer.json').read_text())
        plans = json.loads((folder / 'metrics.json').read_text())['spatial']['plans']
        packed = np.zeros_like(bits, dtype='u1')
        for i, plan in enumerate(plans):
            kind = plan['surface']['type']
            with np.load(folder / (kind + '.npz')) as masks:
                kept, removed = masks['retained'], masks['removed']
                check(np.array_equal(kept | removed, liver) and not (kept & removed).any(), 'invalid partition')
                packed |= removed.astype('u1') << i
            if kind in ('plane', 'bezier'):
                plan['slicerMl'] = slicer['volumetry'][kind]
                plan['uvCheck'] = slicer['distance'][kind]
                uv = np.load(folder / (kind + '-uv.npy'))
                (OUT / f'{case}-{kind}.bits').write_bytes(gzip.compress(uv.tobytes(), mtime=0))
        write_json(case + '-plans.json', dict(mode='reference', plans=plans, version=2,
                   coordinates='crop XYZ mm', uv='KJ', distanceScaleMm=0.01))
        (OUT / (case + '-plans.bits')).write_bytes(gzip.compress(packed.tobytes(), mtime=0))


def interactions(run, new):
    paired = json.loads((new / 'paired.json').read_text())
    cases = {}
    for entry in paired['cases']:
        case = entry['case']
        row = json.loads((run / (case + '-reference.json')).read_text())
        auto = json.loads((OUT / (case + '-models.json')).read_text())['models'][0]
        check(row['source'] == auto['provenance'] and row['mode'] == 'reference', 'wrong click source')
        actions = []
        for step in row['interactions']:
            position = np.subtract(step['prompt']['kji'], entry['offsetKji']).tolist()
            actions.append(dict(kji=position, include=step['prompt']['include'],
                                dice=step['dice'], seconds=step['seconds']))
        cases[case] = dict(before=row['before'], offset=entry['offsetKji'], actions=actions)
    write_json('clicks.json', dict(mode='reference', model='nnInteractive v2.0', cases=cases))


def manifest():
    files = {p.name: digest(p) for p in sorted(OUT.iterdir()) if p.name != 'manifest.json'}
    write_json('manifest.json', dict(version=2, dataset='TCIA CRLM', source='https://doi.org/10.7937/QXK2-QG03',
               license='CC BY 4.0', grid='cases.json cropped KJI', units=['mm', 'mL'],
               models=json.loads((HERE / 'atlas/models.json').read_text()), sha256=files))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('old', type=Path)
    parser.add_argument('new', type=Path)
    parser.add_argument('--spatial', type=Path)
    parser.add_argument('--interactions', type=Path)
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    arena(args.old, args.new)
    if args.interactions:
        interactions(args.interactions, args.new)
    if args.spatial:
        graph_bundle(args.spatial)
        plan_bundle(args.spatial)
    manifest()
