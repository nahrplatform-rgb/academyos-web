"""Read-only joins for Apex comparisons. No priority, permission or runtime inference."""
import argparse
import csv
import hashlib
import json
import re
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / 'apps/web/src/app'
SIG = ROOT / 'docs/03-design/apex-signature'
DELIVERY = ROOT / 'docs/06-delivery'
PACK = ROOT / 'design/apex-reference/local-pack/apex-complete'


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def values(records, field, sep=';'):
    return {item.strip() for row in records for item in row[field].split(sep) if item.strip()}


def template(short):
    if short.startswith('W'):
        return '/[locale]/workspace/[academy]' + short[1:]
    return '/[locale]' + short[1:] if short.startswith('L') else short


def candidate_scope(source):
    # The original has no IDs. An ordinal is meaningful only on these exact bytes.
    if hashlib.sha256(source.read_bytes()).hexdigest() != 'dbaa43c68021e27e0c117cd7f26655aa02ed53af996ea4a1fb6d94e816ea452c':
        raise SystemExit('Reconcile candidate ordinals with the original before using the coverage index.')
    elements = rows(source)
    retired = defaultdict(list)
    for ordinal, element in enumerate(elements, 1):
        if not (ROOT / element['source']).is_file():
            retired[element['source']].append(ordinal)
    # Check the index against the source. Existence and correspondence are separate questions.
    index = (ROOT / 'design/apex-reference/README.md').read_text()
    indexed = Counter(n for a, b in re.findall(r'^\| (\d+)–(\d+) \|', index, re.M)
                      for n in range(int(a), int(b)+1))
    if indexed != Counter(n for numbers in retired.values() for n in numbers):
        raise SystemExit('Review the retired source ranges in the Apex coverage index.')
    return elements, retired, index


def corresponds(record, node):
    """Check syntax, including truncated child snippets. Never infer authority or behavior."""
    if node['name'] != record['tag_or_call']:
        return False
    expression = ' '.join(record['source_expression'].split())
    if record['kind'] == 'Behavior candidate':
        return node.get('args') == expression
    if 'attrs' not in node:
        return False
    # The old extraction retained a subset of attributes and 240 characters of body.
    # Match whole attributes in source order. A missing expression carries no identity.
    if not expression:
        return False
    body = node['body'][:240]
    if expression == body:
        return True
    if body and expression.endswith(' · ' + body):
        expression = expression[:-len(body)-3]
    for attr in node['attrs']:
        if expression == attr:
            return True
        if expression.startswith(attr + ' '):
            expression = expression[len(attr)+1:]
    return False


def trace_candidates(elements, retired, index):
    files = sorted({row['source'] for row in elements} - retired.keys())
    locations = json.loads(subprocess.run(
        ['node', 'scripts/apex/locate-controls.mjs'], input=json.dumps(files),
        cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    ranges = re.findall(r'^\| (\d+)–(\d+) \|', index, re.M)
    result = []
    uses = Counter()
    for number, record in enumerate(elements, 1):
        path = record['source']
        hint = {'ordinal': number, 'kind': record['kind'], 'source': path, 'historical_line': int(record['line'])}
        if path in retired:
            a, b = next((a, b) for a, b in ranges if int(a) <= number <= int(b))
            result.append({**hint, 'disposition': 'retired source',
                           'reference': f'design/apex-reference/README.md · {a}–{b}'})
            continue
        nodes = locations[path]['nodes']
        matches = [n['at'] for n in nodes if corresponds(record, n)]
        uses.update((path, at) for at in matches)
        result.append({**hint, 'locations': matches, 'disposition': 'no expression match'})
    for row in result:
        candidates = row.get('locations', [])
        if candidates:
            unique = len(candidates) == 1 and uses[row['source'], candidates[0]] == 1
            row['disposition'] = 'single syntax hint' if unique else 'ambiguous'
    return {'source_hashes': {path: spec['sha256'] for path, spec in locations.items()},
            'summary': Counter(row['disposition'] for row in result), 'records': result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--candidates', action='store_true', help='Emit source-only JSON by CSV ordinal using Node 24')
    args = parser.parse_args()
    if args.candidates:
        source = PACK / 'elements-nov30.csv'
        records, retired, index = candidate_scope(source)
        print(json.dumps(trace_candidates(records, retired, index), ensure_ascii=False, indent=2))
        return
    pages = {'/' + '/'.join(p.parent.relative_to(APP).parts): p
             for p in APP.rglob('page.tsx')}
    table = (SIG / 'phases/02-coverage.md').read_text()
    planned = [template(x) for x in re.findall(r'^\| `([LW/][^`]*)` \|', table, re.M)]
    missing = set(pages).symmetric_difference(planned)
    if missing or len(planned) != len(pages):
        raise SystemExit(f'Check duplicate or unmatched planned templates {sorted(missing)}')
    print('Current page templates and matching plan entries', len(pages))
    print('Other entries', {name: len(list(APP.rglob(name))) for name in
          ('route.ts', 'layout.tsx', 'loading.tsx', 'error.tsx', 'global-error.tsx', 'not-found.tsx')})
    history = rows(SIG / 'signature-route-crosswalk.csv')
    old = values(history, 'route')
    comparable = [r for r in history if re.fullmatch('[a-f0-9]{64}', r['sha'])
                  and pages.get(r['route']) == ROOT / r['source']]
    changed = [r['route'] for r in comparable if
               hashlib.sha256(pages[r['route']].read_bytes()).hexdigest() != r['sha']]
    print('Signature routes', len(old), 'added', sorted(set(pages) - old),
          'historical only', sorted(old - set(pages)), 'different digests', len(changed),
          'of', len(comparable), 'no comparable digest', sorted(old - values(comparable, 'route')))
    actions = rows(DELIVERY / 'app-implementation-action-matrix.csv')
    screens = rows(DELIVERY / 'app-implementation-screen-matrix.csv')
    reference = rows(SIG / 'signature-screen-crosswalk.csv')
    requirements = rows(DELIVERY / 'app-implementation-requirement-links.csv')
    loading = rows(ROOT / 'docs/03-design/screen-data-loading-matrix.csv')
    security = rows(ROOT / 'docs/04-engineering/journey-security-matrix.csv')
    print('Signature screens, product screens, action rows, requirement rows',
          len(reference), len(screens), len(actions), len(requirements))
    for records, source, targets, key in (
        (reference, 'id', screens, 'screen_id'), (screens, 'screen_id', reference, 'id'),
        (reference, 'actions', actions, 'work_item_id'), (actions, 'screen_ids', screens, 'screen_id'),
        (actions, 'requirement_ids', requirements, 'requirement_id'),
        (actions, 'acceptance_case_ids', requirements, 'acceptance_test_id'),
        (actions, 'loading_contract_ids', loading, 'matrix_id'),
        (actions, 'security_packet_ids', security, 'review_family_id'),
    ):
        gap = values(records, source) - values(targets, key)
        print(source, '→', key, 'unresolved', sorted(gap))
    print('Screens with no Signature action', [r['id'] for r in reference if not r['actions'].strip()])
    if not PACK.is_dir():
        raise SystemExit('Original local pack missing. Historical candidates unverified.')
    source = PACK / 'elements-nov30.csv'
    elements, retired, _ = candidate_scope(source)
    identical = defaultdict(list)
    single = 0
    for ordinal, element in enumerate(elements, 1):
        identical[tuple(element.values())].append(ordinal)
        single += len(values([element], 'candidate_routes', '|')) == 1
    print('Single-route, shared-route records', single, len(elements) - single)
    print('Identical records retained at separate ordinals', [v for v in identical.values() if len(v) > 1])
    for path, numbers in retired.items():
        print('Missing historical source', path, 'records', len(numbers), 'ordinals',
              f'{numbers[0]}–{numbers[-1]}' if len(numbers) == numbers[-1]-numbers[0]+1 else numbers)
    counts = Counter(route for row in elements for route in
                     values([row], 'candidate_routes', '|'))
    print('Sequences, card contracts, historical element candidates',
          len(json.loads((PACK / 'sequences.json').read_text())), len(rows(PACK / 'card-contracts.csv')), len(elements))
    print('Current pages without candidates', sorted(set(pages) - counts.keys()))
    print('Historical-only candidate route labels', sorted(counts.keys() - set(pages)))
    print('Candidates can be shared. A match does not establish a rendered action.')
    for name in planned:
        print(f'{counts[name]:4} {name}')


if __name__ == '__main__':
    main()
