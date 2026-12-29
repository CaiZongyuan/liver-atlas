"""Local entry points for the second part of Liver Atlas."""
import argparse
import json
from pathlib import Path
import sys

from ..atlas.dicom import check
from .audit import evaluate, run, tables
from .sources import HERE, LOCAL, SOURCES, fetch_pilot, workbook


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('doctor')
    data = commands.add_parser('data')
    data.add_argument('action', choices=['fetch', 'audit'])
    data.add_argument('--dataset', required=True, choices=SOURCES)
    data.add_argument('--pilot', action='store_true', help='Download 3 HCC cases with all source acquisitions')
    experiment = commands.add_parser('run')
    experiment.add_argument('--lesson', type=int, choices=[28, 29], required=True)
    experiment.add_argument('--dataset', choices=SOURCES)
    experiment.add_argument('--native', type=Path)
    for name in ('evaluate', 'export'):
        step = commands.add_parser(name)
        step.add_argument('--run', type=Path, required=True)
        if name == 'export':
            step.add_argument('--profile', choices=['teaching'], required=True)
    args = parser.parse_args()
    try:
        if args.command == 'doctor':
            print('Python', sys.version.split()[0], 'CPU')
            for dataset in SOURCES:
                if (LOCAL / f'{dataset}.xlsx').exists():
                    workbook(dataset)
                    print(dataset, 'verified')
                else:
                    print(dataset, 'not downloaded')
            print('Registry', (HERE / 'registry.json').is_file())
        elif args.command == 'data':
            check(not args.pilot or (args.action == 'fetch' and args.dataset == 'hcc-tace'), 'invalid pilot request')
            if args.action == 'fetch':
                workbook(args.dataset, download=True)
                if args.pilot:
                    fetch_pilot()
            else:
                print(json.dumps(tables(args.dataset)[2]['flow'], indent=2))
        elif args.command == 'run':
            folder = run(args.lesson, args.dataset, args.native)
            print(folder)
            print((folder / 'report.md').read_text(encoding='utf8'))
            return int(bool(json.loads((folder / 'failures.json').read_text())))
        else:
            summary = evaluate(args.run, export=args.command == 'export')
            print(args.command, summary.get('dataset', 'synthetic'), summary.get('flow', {}))
    except (ValueError, KeyError, OSError) as exc:
        parser.error(str(exc))
    return 0


if __name__ == '__main__':
    sys.exit(main())
