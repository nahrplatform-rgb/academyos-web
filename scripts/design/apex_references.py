"""Validate private design copies and extract only design contracts for offline mapping."""
import hashlib
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parents[2] / 'design/apex-reference'
TARGET = BASE / 'dec22-contracts.json'


def contracts():
    for version in ('nov30', 'dec22'):
        directory = BASE / 'local-pack' / version
        for name, expected in json.loads((BASE / f'{version}-files.json').read_text()).items():
            path = directory / name
            if path.resolve() != path or directory not in path.parents or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
                raise ValueError(f'Changed Apex reference {version}/{name}')
    def extract(name, key, fields):
        records = json.loads((directory / 'data' / f'{name}.json').read_text())
        out = {r[key]: {k:r[k] for k in fields.split()} for r in records}
        if len(out) != len(records):
            raise ValueError(f'Duplicate IDs in {name}')
        return out
    screens = extract('screens','id','title role composition interactions roles failure verify')
    for key, item in screens.items():
        n = int(key[1:])
        item['scope'] = ('focused proposal' if n in (6,7,11,23,45) else
                         'boundary only' if n in (8,9,10) or 51 <= n <= 58 else 'representative preview')
        item['journeys'] = []
    journeys = extract('journeys','journey_id','title actors operations screen_scope failure_cases')
    for key, record in journeys.items():
        for first,last in re.findall(r'S(\d+)(?:\s*[-–—]\s*S?(\d+))?',record['screen_scope']):
            for i in range(int(first),int(last or first)+1):
                ids = screens[f'S{i:02}']['journeys']
                if key not in ids:
                    ids.append(key)
    return dict(screens=screens, journeys=journeys,
                patterns=extract('design-patterns','id','desktop phone_keyboard failure_acceptance'),
                routes=extract('routes','route','historical_screen_ids'))


if __name__ == '__main__':
    if contracts() != json.loads(TARGET.read_text()):
        raise SystemExit('Supplement differs from approved reference copies')
    print('Both private Apex copies and extracted design contracts verified')
