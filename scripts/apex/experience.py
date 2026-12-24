"""Read-only design lookup. Never assign delivery or acceptance status."""
import argparse
import csv
import hashlib
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'docs/03-design/apex-signature'
GUIDE = BASE / 'experience'
DELIVERY = ROOT / 'docs/06-delivery'


def index(path, key):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        records = list(csv.DictReader(stream))
    result = {row[key]: row for row in records}
    if not result or len(result) != len(records) or '' in result:
        raise ValueError(f'Empty or duplicate identifiers in {path}')
    return result


def ids(row, field, pattern):
    return set(re.findall(pattern, row[field]))


def fidelity(screens):
    records = index(GUIDE / 'fidelity.csv', 'screen_id')
    if records.keys() != screens.keys():
        raise ValueError(f'Reference drift: {records.keys() ^ screens.keys()}')
    mirror = Path('design/apex-reference/local-pack')
    manifest = ROOT / 'docs/07-handoff/apex-phase-0.sha256'
    fingerprints = {name: sha for sha, name in
                    (line.split('  ', 1) for line in manifest.read_text().splitlines())}
    modules = {}
    for sid, item in records.items():
        module = item['module']
        if (item['reference_class'] not in ('A', 'B', 'C') or not item['original_scope'].strip()
                or module not in ('application', 'commercial')):
            raise ValueError(f'Invalid design reference for {sid}')
        if module not in modules:
            relative = Path('apex-complete') / f'{module}.html'
            source = ROOT / mirror / relative
            if not source.is_file():
                source = Path.home() / 'Downloads/AcademyOS-Apex-Complete-System-Pack' / relative
            if not source.is_file() or source.is_symlink():
                raise ValueError(f'Original unavailable: {module}')
            raw = source.read_bytes()
            if hashlib.sha256(raw).hexdigest() != fingerprints[str(mirror / relative)]:
                raise ValueError(f'Original changed: {module}')
            modules[module] = (source, set(re.findall(r'function (\w+)\(', raw.decode())))
        source, anchors = modules[module]
        if item['anchor'] not in anchors:
            raise ValueError(f'Unknown original anchor for {sid}')
        item['path'] = source
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('lookup', nargs='?', help='S09 or AO-001')
    key = parser.parse_args().lookup
    screens = index(DELIVERY / 'app-implementation-screen-matrix.csv', 'screen_id')
    actions = index(DELIVERY / 'app-implementation-action-matrix.csv', 'work_item_id')
    reqs = index(DELIVERY / 'master-plan-v2/requirements-crosswalk.csv', 'requirement_id')
    domains = index(DELIVERY / 'master-plan-v2/domain-coverage.csv', 'domain_id')
    apex = index(BASE / 'signature-screen-crosswalk.csv', 'id')
    catalog = index(GUIDE / 'screens.csv', 'screen_id')
    if screens.keys() != catalog.keys() or screens.keys() != apex.keys():
        raise ValueError(f'Screen drift: {screens.keys() ^ catalog.keys()}, {screens.keys() ^ apex.keys()}')
    patterns = re.findall(r'^\| (XP\d+) ', (GUIDE / 'patterns.md').read_text(), re.M)
    if sorted(patterns) != [f'XP{i:02}' for i in range(1, 25)]:
        raise ValueError('Pattern library changed. Reconcile XP01–XP24.')
    for page in GUIDE.glob('*.md'):
        for link in re.findall(r'\]\(([^)#]+)', page.read_text()):
            if '://' not in link and not (page.parent / link).is_file():
                raise ValueError(f'Broken link in {page.name}: {link}')
    workflows = re.findall(r'^\| (W\d+) ', (GUIDE / 'journeys.md').read_text(), re.M)
    linked = {item for row in catalog.values() for item in row['related_workflows'].split()}
    if sorted(workflows) != [f'W{i:02}' for i in range(1, 26)] or linked != set(workflows):
        raise ValueError('Reconcile W01–W25 with screen assignments')
    for sid, row in catalog.items():
        if row['primary_pattern'] not in patterns or not (GUIDE / (row['chapter'] + '.md')).is_file():
            raise ValueError(f'Invalid assignment for {sid}')
    refs = fidelity(screens)
    missing = []
    for table in (screens, reqs):
        for label, row in table.items():
            links = ids(row, 'action_work_items', r'IMP-J\d+-A\d+')
            if not links:
                missing.append(label)
            if links - actions.keys():
                raise ValueError(f'Unknown action at {label}')
    joins = {}
    for rid, row in reqs.items():
        joins[rid] = ids(row, 'screen_ids', r'\bS\d+\b')
        if joins[rid] - screens.keys() or ids(row, 'master_domain_ids', r'\bD\d+\b') - domains.keys():
            raise ValueError(f'Unknown screen or domain at {rid}')
    if not key:
        print(f'{len(catalog)} screens, {len(patterns)} patterns, {len(reqs)} requirements, '
              f'{len(domains)} domains, {len(actions)} actions. Structural check only.')
        print('Original source anchors checked:', len(refs), 'Visual comparisons still required.')
        print('No direct action ID:', ' '.join(missing))
        print('No precise requirement-to-screen link:', ' '.join(k for k, v in joins.items() if not v))
        return
    if key not in reqs and key not in screens:
        parser.error('Use a registered S or AO identifier')
    relevant = [key] if key in reqs else [rid for rid, links in joins.items() if key in links]
    for rid in relevant:
        row = reqs[rid]
        print(rid, row['acceptance_test_id'], row['requirement'], row['master_domain_ids'],
              row['delivery_batch_ids'], row['action_work_items'])
    for sid in sorted(joins[key] if key in reqs else [key]):
        row = screens[sid]
        print(sid, row['screen'], catalog[sid]['chapter'] + '.md', catalog[sid]['primary_pattern'])
        print('Related workflow probes:', catalog[sid]['related_workflows'] or 'See domain contract', '+ C5')
        for field in ('policy_dependency', 'loading_contract_ids', 'security_packet_ids',
                      'action_work_items', 'next_gate'):
            print(field, row[field])
        ref = refs[sid]
        print('Product source hint:', apex[sid]['source'])
        print('Original Apex:', ref['reference_class'], ref['path'], ref['anchor'])
        print('Scope:', ref['original_scope'])
        print('Historical view hint:', apex[sid]['view'], apex[sid]['variant'])
        print('Read experience/fidelity.md. Compare rendered states before acceptance.')
    print('Design lookup only. Check actual handlers and current authority. Missing links stay open.')


if __name__ == '__main__':
    main()
