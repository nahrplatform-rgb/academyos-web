"""Index historical behavior calls without executing product code.

Whitespace-normalized call arguments are syntax hints only. Review the
containing task, authorization and executed evidence before claiming parity.
"""
import argparse
import csv
import hashlib
import io
import json
import re
import subprocess
from pathlib import Path

from coverage import ROOT, PACK, candidate_scope

OUTPUT = ROOT / 'design/apex-reference/behavior-hints.csv'


def render():
    elements, retired, _ = candidate_scope(PACK / 'elements-nov30.csv')
    paths = sorted({r['source'] for r in elements
                    if r['kind'] == 'Behavior candidate' and r['source'] not in retired})
    source = json.loads(subprocess.run(
        ['node', 'scripts/apex/locate-controls.mjs'], cwd=ROOT,
        input=json.dumps(paths), capture_output=True, text=True, check=True).stdout)
    compact = lambda value: re.sub(r'\s+', '', value)
    rows = []
    for ordinal, row in enumerate(elements, 1):
        if row['kind'] != 'Behavior candidate':
            continue
        path = row['source']
        if path in retired:
            rows.append([ordinal, path, '', '', 'retired source'])
            continue
        matches = [node['at'] for node in source[path]['nodes']
                   if node['name'] == row['tag_or_call'] and 'args' in node
                   and compact(node['args']) == compact(row['source_expression'])]
        rows.append([ordinal, path, source[path]['sha256'], ' | '.join(matches),
                     'single syntax hint' if len(matches) == 1 else
                     'multiple syntax hints' if matches else 'review required'])
    out = io.StringIO(newline='')
    writer = csv.writer(out)
    writer.writerow(['historical_ordinal', 'source', 'source_sha256', 'locations', 'disposition'])
    writer.writerows(rows)
    return out.getvalue().encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    result = render()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_bytes() != result:
            raise SystemExit('Behavior hint index is stale. Regenerate and review changed sources.')
        print('PASS behavior syntax hints current')
    else:
        OUTPUT.write_bytes(result)
        print('Updated historical behavior syntax hints')
