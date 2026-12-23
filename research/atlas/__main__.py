import argparse
import csv
from datetime import datetime, timezone
import gzip
import hashlib
from importlib.metadata import version
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from time import perf_counter

import nibabel as nib
import numpy as np

from .dicom import InputError, check, close, read_ct, read_seg
from .infer import digest
from .metrics import lesions, summarize, vessels

CODE = Path(__file__).resolve().parent
ROOT = CODE.parents[1]
DATA = ROOT / 'public' / 'data'


def write(path, value):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(value, indent=2, allow_nan=False), encoding='utf8')
    temp.replace(path)


def fingerprint(files):
    return hashlib.sha256(''.join(sorted(map(digest, files))).encode()).hexdigest()


def fixture(case, meta, folder, spatial):
    path = DATA / (case + '.mask')
    bits = np.frombuffer(gzip.decompress(path.read_bytes()), '<u2').reshape(meta['shape'])
    spacing = np.array(meta['sp'])
    # Spacing is rounded to six decimals in the teaching export.
    lower, upper = (np.prod(spacing + d) / 1000 for d in (-5e-7, 5e-7))
    check(lower <= meta['unit'] <= upper, 'invalid voxel volume')
    liver, portal, hepatic, target, pred, combined = [(bits & bit) > 0 for bit in (1, 2, 4, 8, 32, 64)]
    row = lesions(target, pred, spacing)
    row.update(vessels(liver, portal, hepatic, combined))
    expected = meta['veins']
    baseline = dict(dice=meta['tumor']['dice'], vesselDice=expected['base']['dice'],
                    clDice=expected['base']['cl'], pvCoverage=expected['p']['coverage'],
                    hvCoverage=expected['h']['coverage'])
    row['delta'] = {key: row[key] - value for key, value in baseline.items()}
    row['labelCount'] = len(meta['lesions'])
    row['zeroLabels'] = sum(label['hit'] == 0 for label in meta['lesions'])
    inputs = [path, DATA / 'cases.json']
    if spatial:
        from .spatial import experiment
        labels = DATA / (case + '-labels.bits')
        inputs.append(labels)
        individual = np.frombuffer(gzip.decompress(labels.read_bytes()), 'u1').reshape(bits.shape)
        check(np.array_equal(individual > 0, target), 'source label mismatch')
        row['spatial'] = experiment(folder, bits, individual, spacing)
    return row, dict(inputsSha256=fingerprint(inputs), shapeKji=list(bits.shape),
                     spacingKjiMm=spacing.tolist(), source='legacy cropped masks, TotalSegmentator 2.14.0',
                     labelCountsSource='cases.json', mode='reference')


def inference(args, folder, ct_path):
    previous = args.resume / folder.name if args.resume else None
    if previous and (previous / 'inference.json').is_file():
        cache = json.loads((previous / 'inference.json').read_text())
        model = json.loads((previous / 'model.json').read_text())
        registry = json.loads((CODE / 'models.json').read_text())
        check(cache['ct'] == digest(ct_path) and cache['worker'] == digest(CODE / 'infer.py')
              and cache['model'] == digest(previous / 'model.json')
              and cache['prediction'] == digest(previous / 'prediction.nii.gz')
              and model['device'] == args.device and model['task'] == args.task
              and model['weights'] == registry[args.task]
              and model['dependencies']['TotalSegmentator'] == registry['version'], 'incompatible cache')
        for file in ['prediction.nii.gz', 'model.json', 'inference.json']:
            shutil.copyfile(previous / file, folder / file)
        return model, True
    command = [args.python, CODE / 'infer.py', ct_path, args.task, folder, args.weights, args.device]
    with (folder / 'inference.log').open('wb') as log:
        status = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT)
    check(status.returncode == 0, 'inference failed, see local inference.log')
    model = json.loads((folder / 'model.json').read_text())
    write(folder / 'inference.json', dict(ct=digest(ct_path), worker=digest(CODE / 'infer.py'),
                                         prediction=digest(folder / 'prediction.nii.gz'),
                                         model=digest(folder / 'model.json')))
    return model, False


def native(case, args, folder, patients):
    source = args.data / case
    ct = sorted((source / 'ct').rglob('*.dcm'))
    seg = list((source / 'seg').rglob('*.dcm'))
    check(len(seg) == 1, 'expected one SEG')
    grid, image = read_ct(ct)
    check(grid.patient not in patients, 'duplicate patient')
    patients.add(grid.patient)
    ct_path = folder / 'ct.nii'
    nib.save(image, ct_path)
    model, reused = inference(args, folder, ct_path)
    output = nib.load(folder / 'prediction.nii.gz')
    check(output.shape == image.shape and close(output.affine, grid.ras, 0.001), 'prediction grid mismatch')
    raw = np.asarray(output.dataobj).T
    tumor_id = 2 if args.task == 'liver_vessels' else 1
    check(np.isin(raw, range(tumor_id + 1)).all(), 'unexpected model class')
    refs = read_seg(seg[0], grid)
    np.savez_compressed(folder / 'reference.npz', **refs)
    target = np.zeros(grid.shape, bool)
    for key, mask in refs.items():
        if key.startswith('Tumor_'):
            target |= mask
    row = lesions(target, raw == tumor_id, grid.spacing)
    if args.task == 'liver_vessels':
        row.update(vessels(refs['Liver'], refs['Portal'], refs['Hepatic'], raw == 1))
    return row, dict(mode='auto', reusedPrediction=reused, ctSha256=fingerprint(ct), segSha256=digest(seg[0]),
                     shapeKji=list(grid.shape), spacingKjiMm=grid.spacing.tolist(),
                     ijkToLpsMm=grid.ijk_lps.tolist(), ijkToRasMm=grid.ras.tolist(),
                     preprocessing='native HU, task default predicted crop, no extra filtering', model=model)


def batch(args):
    if args.command == 'native':
        cases = args.case or sorted(path.name for path in args.data.iterdir() if path.is_dir())
        if args.resume:
            check((args.resume / 'config.json').is_file(), 'expected a previous run directory')
    else:
        meta = json.loads((DATA / 'cases.json').read_text())
        cases = args.case or (['case01', 'case02', 'case03'] if args.command == 'spatial' else list(meta))
    check(cases and len(set(cases)) == len(cases) and all(re.fullmatch('case[0-9]{2,4}', c) for c in cases),
          'expected unique pseudonyms caseNN to caseNNNN')
    run = ROOT / 'runs' / (args.command + '-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
    run.mkdir(parents=True)
    print(run.name, flush=True)
    config = dict(command=args.command, cases=cases, split='development', dataset='TCIA CRLM',
                  seed=0, trainingOverlap='unknown', iou=[0.1, 0.25, 0.5], surfaceMm=2)
    if args.command == 'native':
        config.update(task=args.task, device=args.device)
    write(run / 'config.json', config)
    manifest = dict(configSha256=digest(run / 'config.json'),
                    codeSha256=fingerprint([*CODE.glob('*.py'), CODE / 'models.json']),
                    dependencies={p: version(p) for p in ('numpy', 'scipy', 'scikit-image', 'nibabel', 'pydicom')},
                    warnings=['Development cases only. Training overlap unknown. Components are proxies.'],
                    results=[], failures=[])
    rows = []
    patients = set()
    for case in cases:
        start = perf_counter()
        folder = run / case
        folder.mkdir()
        try:
            if args.command == 'native':
                row, info = native(case, args, folder, patients)
            else:
                row, info = fixture(case, meta[case], folder, args.command == 'spatial')
                if any(abs(delta) > 0.00001 for delta in row['delta'].values()):
                    write(folder / 'mismatch.json', row)
                    raise InputError('legacy regression mismatch')
            row.update(case=case, seconds=perf_counter() - start)
            write(folder / 'metrics.json', row)
            info.update(case=case, outputs={p.name: digest(p) for p in folder.iterdir() if p.is_file()})
            manifest['results'].append(info)
            rows.append(row)
            print(case, row['dice'], flush=True)
        except Exception as exc:
            # Native exception messages may contain UIDs or private filenames.
            reason = str(exc) if isinstance(exc, InputError) else type(exc).__name__
            manifest['failures'].append(dict(case=case, error=reason))
            print(case, 'failed', reason, file=sys.stderr)
        write(run / 'manifest.json', manifest)
        write(run / 'failures.json', manifest['failures'])
    columns = ['case', 'dice', 'refMl', 'predMl', 'hd95Mm', 'surfaceDice2mm', 'maxErrorSliceK',
               'tp', 'fp', 'fn', 'vesselDice', 'clDice', 'pvCoverage', 'hvCoverage', 'seconds']
    with (run / 'metrics.csv').open('w', newline='') as stream:
        writer = csv.DictWriter(stream, columns, extrasaction='ignore')
        writer.writeheader()
        for row in rows:
            writer.writerow({**row, **row['iou0.1']})
    summary = summarize(rows)
    write(run / 'metrics.json', dict(summary=summary, cases=rows))
    print(summary)
    return int(bool(manifest['failures']))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['benchmark', 'native', 'spatial'])
    parser.add_argument('--case', action='append')
    parser.add_argument('--resume', type=Path, help='Previous native run for verified prediction reuse')
    parser.add_argument('--data', type=Path, default=ROOT / 'data_local' / 'crlm')
    parser.add_argument('--python', default=sys.executable, help='Python with TotalSegmentator installed')
    parser.add_argument('--weights', type=Path, default=Path.home() / '.totalsegmentator/nnunet/results')
    parser.add_argument('--task', choices=['liver_vessels', 'liver_lesions'], default='liver_vessels')
    parser.add_argument('--device', choices=['cpu', 'gpu'], default='gpu')
    return batch(parser.parse_args())


if __name__ == '__main__':
    sys.exit(main())
