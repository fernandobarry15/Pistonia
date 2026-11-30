"""Copia SQLite consistente de una base existente, para ejecutar desde cron/Task Scheduler."""
import argparse
from datetime import date
from pathlib import Path
import sqlite3

parser = argparse.ArgumentParser()
parser.add_argument('database', type=Path)
parser.add_argument('destination', type=Path)
args = parser.parse_args()
if not args.database.is_file():
    parser.error('La base de datos no existe.')
args.destination.mkdir(parents=True, exist_ok=True)
output = args.destination / f'pistonia-{date.today()}.sqlite'
with sqlite3.connect(f'{args.database.resolve().as_uri()}?mode=ro', uri=True) as source:
    with sqlite3.connect(output) as target:
        source.backup(target)
        if target.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('Copia inconsistente')
print(output)
