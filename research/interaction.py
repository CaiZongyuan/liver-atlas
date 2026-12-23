"""Local nnInteractive v2 correction. Checkpoint license CC BY-NC-SA 4.0."""
import argparse
from importlib.metadata import version
import json
from pathlib import Path
from time import perf_counter

import numpy as np
import SimpleITK as sitk
from scipy import ndimage as ndi
import torch
from nnInteractive.inference.inference_session import nnInteractiveInferenceSession

from atlas.infer import digest
from atlas.metrics import dice

SHA = '72d0ab9e82da353b590aab0983d2f172bcec3de7f7d74f9ea3479a1d5c08442a'


def simulate(mask, target, spacing):
    # Fixed rule: largest connected XOR error, then its most interior voxel.
    error, n = ndi.label(mask ^ target, structure=np.ones((3, 3, 3)))
    if n == 0:
        return None
    label = np.bincount(error.ravel())[1:].argmax() + 1
    box = ndi.find_objects(error)[label-1]
    dt = ndi.distance_transform_edt(np.pad(error[box] == label, 1), sampling=spacing)
    point = np.array(np.unravel_index(dt.argmax(), dt.shape)) - 1 + [s.start for s in box]
    return dict(kji=point.tolist(), include=bool(target[tuple(point)]))


def correct(session, folder, target, events):
    image = sitk.ReadImage(str(folder / 'ct.nii'))
    ct = sitk.GetArrayFromImage(image)
    pred = sitk.GetArrayFromImage(sitk.ReadImage(str(folder / 'prediction.nii.gz'))) == 2
    before = pred.copy()
    rows = []
    session.set_image(ct[None].astype(np.float32))
    output = torch.zeros(ct.shape, dtype=torch.uint8)
    session.set_target_buffer(output)
    session.add_initial_seg_interaction(pred.astype('u1'))
    for step in range(2):
        if events is None:
            prompt = simulate(pred, target, image.GetSpacing()[::-1])
        else:
            prompt = events[step] if step < len(events) else None
        if prompt is None:
            break
        point = prompt['kji']
        if len(point) != 3 or not all(isinstance(v,int) and 0 <= v < size for v, size in zip(point, ct.shape)):
            raise ValueError('invalid point')
        start = perf_counter()
        session.add_point_interaction(tuple(point), include_interaction=prompt['include'])
        pred = output.numpy().astype(bool)
        rows.append(dict(prompt=prompt, seconds=perf_counter()-start, dice=dice(pred, target)))
    return before, pred, rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('weights', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('--case')
    parser.add_argument('--manual', type=Path, help='Recorded prompts in native KJI for one case')
    args = parser.parse_args()
    cases = json.loads(Path(__file__).with_name('fixtures.json').read_text())
    if args.case and args.case not in cases:
        parser.error('unknown case')
    if args.manual and not args.case:
        parser.error('manual replay requires --case')
    if digest(args.weights / 'fold_0/checkpoint_final.pth') != SHA:
        raise ValueError('wrong checkpoint')
    if json.loads((args.source/'config.json').read_text())['task'] != 'liver_vessels':
        raise ValueError('expected 008')
    session = nnInteractiveInferenceSession(device=torch.device('cpu'), torch_n_threads=4, enable_undo=False)
    session.initialize_from_trained_model_folder(str(args.weights.resolve()))
    args.out.mkdir(parents=True, exist_ok=True)
    for key, alias in cases.items():
        if args.case and key != args.case:
            continue
        source = args.source / alias
        with np.load(source / 'reference.npz') as masks:
            target = np.zeros_like(masks['Liver'])
            for label in masks.files:
                if label.startswith('Tumor_'):
                    target |= masks[label]
        events = None
        if args.manual:
            data = json.loads(args.manual.read_text())
            if data['case'] != key or data['source'] != digest(source / 'prediction.nii.gz'):
                raise ValueError('prompt source mismatch')
            events = data['events']
            if not 1 <= len(events) <= 2 or not all(type(e['include']) is bool for e in events):
                raise ValueError('expected one or two signed points')
        before, after, rows = correct(session, source, target, events)
        mode = 'reference' if events is None else 'assisted'
        destination = args.out / (key + '-' + mode)
        np.savez_compressed(destination.with_suffix('.npz'), before=before, after=after)
        report = dict(case=key, mode=mode, before=dice(before, target), after=dice(after, target),
                      interactions=rows, version=version('nninteractive'), device='cpu', checkpoint=SHA,
                      license='CC BY-NC-SA 4.0', source=digest(source/'prediction.nii.gz'))
        destination.with_suffix('.json').write_text(json.dumps(report, indent=2))
        print(key, report['before'], report['after'], flush=True)


if __name__ == '__main__':
    main()
