"""Validate and retain the evidence for the one-way Apex implementation handoff."""
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import NamedTemporaryFile

CHECKS = ('C1', 'C2', 'C3', 'C4', 'C5', 'R0', 'R1', 'R2', 'R3', 'R4', 'S23', 'visual', 'coverage', 'regression')
BUILD = 'apps/web/.next/academyos-build-source.json'
EVIDENCE = Path('docs/07-handoff/evidence')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique_fields(pairs):
    obj = {}
    for key, value in pairs:
        require(key not in obj, f'Duplicate evidence field {key}')
        obj[key] = value
    return obj


def evidence(root, name, *, decision=False):
    """Only local, preserved evidence can be a handoff input. Never execute a packet."""
    require(isinstance(name, str) and re.fullmatch(r'[\w./-]+', name), 'Invalid evidence path')
    path = Path(name)
    base = Path('docs') if decision else EVIDENCE
    target = root / path
    require(base in path.parents and '..' not in path.parts and path.as_posix() == name
            and target.resolve() == target and target.is_file()
            and path.suffix.lower() in ('.md', '.json', '.csv', '.txt', '.png', '.webp', '.jpg'),
            f'Expected preserved, local evidence under {base}: {name}')
    data = target.read_bytes()
    require(data.strip(), f'Empty evidence: {name}')
    return data


REGISTER = 'docs/07-handoff/evidence/apex-reconciliation.json'
MATRIX = 'docs/06-delivery/app-implementation-screen-matrix.csv'
VARIANTS = {f'{lang}-{size}-{theme}' for lang in ('en', 'ar')
            for size in ('desktop', 'phone') for theme in ('light', 'dark')}


def inventory(root):
    app = root / 'apps/web/src/app'
    with (root / MATRIX).open(encoding='utf-8-sig', newline='') as stream:
        keys = {row['screen_id'] for row in csv.DictReader(stream)}
    require(keys and '' not in keys, 'Missing screen inventory')
    return keys | {str(p.relative_to(app)) for p in app.rglob('page.tsx')}


def scope_digest(root, scope_files):
    require(isinstance(scope_files, list) and scope_files, 'Expected non-empty scope_files list')
    entries = {}
    for rel in sorted(set(scope_files)):
        require(isinstance(rel, str) and re.fullmatch(r'[\w./[\]-]+', rel), f'Invalid scope file: {rel}')
        path = Path(rel)
        target = root / path
        require('..' not in path.parts and path.as_posix() == rel
                and target.resolve() == target and target.is_file(),
                f'Missing scope file: {rel}')
        entries[rel] = digest(target.read_bytes())
    return digest(json.dumps(entries, sort_keys=True).encode())


def packet_fresh(root, record, packet):
    if packet.get('product_sha256') == record['Product SHA256']:
        return True
    files = packet.get('scope_files')
    expected = packet.get('scope_sha256')
    if isinstance(files, list) and files and isinstance(expected, str):
        return scope_digest(root, files) == expected
    return False


def reconcile(root, record, artifacts):
    raw = evidence(root, REGISTER)
    rows = json.loads(raw, object_pairs_hook=unique_fields)
    require(isinstance(rows, dict) and rows, 'Missing reconciliation rows')
    if record['State'] != 'complete':
        require(set(rows) == inventory(root), 'Reconciliation inventory differs')
    artifacts[REGISTER] = digest(raw)
    for key, row in rows.items():
        require(isinstance(row, dict) and row.get('status') in ('verified', 'outside-scope'),
                f'Open reconciliation item {key}')
        path = row.get('evidence')
        require(path != REGISTER and isinstance(path, str) and path.endswith('.json'),
                f'Missing reconciliation evidence for {key}')
        data = evidence(root, path)
        artifacts[path] = digest(data)
        packet = json.loads(data, object_pairs_hook=unique_fields)
        require(isinstance(packet, dict) and packet_fresh(root, record, packet),
                f'Stale reconciliation for {key}')
        case = packet.get('items', {}).get(key)
        require(isinstance(case, dict) and case.get('status') == row['status']
                and case.get('open') == [], f'Incomplete reconciliation for {key}')
        if row['status'] == 'outside-scope':
            require(not key.endswith('page.tsx')
                    and isinstance(case.get('reason'), str) and case['reason'].strip(),
                    f'Invalid exclusion for {key}')
            authority = case.get('authority')
            artifacts[authority] = digest(evidence(root, authority, decision=True))
            continue
        for field in ('reference', 'comparison', 'workflow', 'recovery', 'review'):
            require(isinstance(case.get(field), str) and case[field].strip(),
                    f'Missing {field} for {key}')
        variants = case.get('variants', {})
        require(isinstance(variants, dict) and set(variants) == VARIANTS,
                f'Missing variants for {key}')
        for variant, result in variants.items():
            require(isinstance(result, dict) and result.get('status') in ('passed', 'unsupported')
                    and isinstance(result.get('observed'), str) and result['observed'].strip(),
                    f'Incomplete {key} {variant}')
            link = result.get('evidence')
            require(link not in (path, REGISTER), f'Circular proof for {key}')
            artifacts[link] = digest(evidence(root, link))
        require(any(v['status'] == 'passed' for v in variants.values()), f'No passes for {key}')


def proof(root, record, report):
    """Bind the reviewed counts, decision and linked artifacts to the frozen candidate."""
    raw = evidence(root, report)
    require(report.endswith('.json'), 'Expected a Phase 11 JSON report')
    packet = json.loads(raw, object_pairs_hook=unique_fields)
    require(isinstance(packet, dict) and packet.get('schema') == 'apex-implementation-v1',
            'Missing Apex implementation report schema')
    require(record['Phase'] == '11', 'Apex closure requires Phase 11')
    require(packet['base_head'] == record['Base HEAD'] and packet['product_sha256'] == record['Product SHA256']
            and re.fullmatch('[a-f0-9]{64}', packet['build_sha256']), 'Wrong Apex candidate')
    require(packet['implementation_blockers'] == [], 'Resolve open implementation blockers first')
    decision = packet['s23']
    require(isinstance(decision, dict) and decision.get('decision') in ('authorized', 'deferred_to_ex'),
            'S23 remains deferred until explicitly authorized or explicitly deferred to EX by the Owner')
    owner = evidence(root, decision['record'], decision=True)
    excerpt = decision['excerpt']
    if decision['decision'] == 'authorized':
        require(record['S23'] == 'verified',
                'S23 must have an Owner decision, implementation and verification')
        prefix = 'S23 · Owner authorized · '
    else:
        require(record['S23'] == 'deferred',
                'Deferred-to-EX S23 handoff requires checkpoint S23 | deferred')
        prefix = 'S23 · Owner deferred to EX · '
    require(decision['record'].endswith('.md') and isinstance(excerpt, str)
            and excerpt.startswith(prefix) and excerpt.split(' · ', 2)[-1].strip()
            and excerpt.encode() in owner.splitlines(),
            'Missing exact S23 authorization in the Owner decision record')
    checks = packet['checks']
    required_checks = set(CHECKS) if decision['decision'] == 'authorized' else (set(CHECKS) - {'S23'})
    require(isinstance(checks, dict) and required_checks <= checks.keys(), 'Missing Phase 11 evidence groups')
    # Later decisions may be appended. Bind the exact authorization line.
    artifacts = {report: digest(raw), decision['record']: digest(excerpt.encode())}
    for key, case in checks.items():
        require(isinstance(case, dict) and type(case.get('required')) is int
                and type(case.get('passed')) is int and case['required'] > 0
                and case['passed'] == case['required']
                and not any(case.get(k) for k in ('blocked', 'failed', 'unverified', 'missing')),
                f'{key} has incomplete coverage')
        require(isinstance(case.get('observed'), str) and case['observed'].strip(),
                f'{key} needs an observed result')
        path = case['evidence']
        require(path != report, f'{key} must link underlying evidence')
        artifacts[path] = digest(evidence(root, path))
    follow = packet['acceptance_record']
    require(isinstance(follow, str) and follow not in artifacts and follow.endswith('.md'),
            'Missing separate acceptance and release record')
    follow_bytes = evidence(root, follow)
    if decision['decision'] == 'deferred_to_ex':
        require(b'S23' in follow_bytes, 'Acceptance record must carry deferred S23 follow-up')
    artifacts[follow] = digest(follow_bytes)
    reconcile(root, record, artifacts)
    return digest(json.dumps(artifacts, sort_keys=True).encode()), packet


def verify_closed(root, record):
    require(record['Step'] == '11.8 · Apex implementation verified', 'Incomplete Apex handoff')
    expected, packet = proof(root, record, record['Implementation evidence'])
    require(expected == record['Evidence SHA256'], 'Apex evidence changed. Recover the verified files.')
    return packet['acceptance_record']


def finish(root, checkpoint, original, record, report):
    """The agent requests this once after 11.8. No Git, EX, release or provider writes."""
    require(record['State'] in ('ready', 'in progress')
            and re.match(r'^11\.8\b', record['Step']), 'Finish Apex only at the unblocked 11.8 review')
    fingerprint, packet = proof(root, record, report)
    require(digest((root / BUILD).read_bytes()) == packet['build_sha256'],
            'Report does not match the compiled receipt')
    subprocess.run(['node', 'scripts/verification/web-build.mjs', '--check'], cwd=root, check=True)
    require(digest((root / BUILD).read_bytes()) == packet['build_sha256']
            and proof(root, record, report)[0] == fingerprint, 'Evidence changed during verification')

    header, sep, previous = original.partition('\n## ')
    require(sep and 'Implementation evidence' not in record and 'Evidence SHA256' not in record,
            'Reconcile the Apex handoff before closing')
    for key, value in [('State', 'complete'), ('Step', '11.8 · Apex implementation verified'),
                       ('Next action', 'Resume the live EX development action in universal mode.')]:
        header, changes = re.subn(rf'^\| {key} \| [^|\n]+ \|$', f'| {key} | {value} |', header, flags=re.M)
        require(changes == 1, f'Invalid handoff field {key}')
    successor = header.rstrip() + f"""
| Implementation evidence | {report} |
| Evidence SHA256 | {fingerprint} |

## Apex implementation handoff

The table identifies the frozen Apex candidate. In [universal mode](../../CONTINUE.md) continue
from the [live EX tracker](../06-delivery/experience-execution.csv). Keep the
[acceptance and release follow-up](../../{packet['acceptance_record']}) separate.
This implementation handoff grants no release, deployment or acceptance.

<details>
<summary>Earlier Apex notes, for evidence only</summary>

## {previous.rstrip()}

</details>
"""
    with NamedTemporaryFile('w', dir=checkpoint.parent, delete=False, encoding='utf8') as tmp:
        temp = Path(tmp.name)
        tmp.write(successor)
    try:
        require(not checkpoint.is_symlink() and checkpoint.read_text() == original,
                'Checkpoint changed during verification. Reconcile the writer.')
        temp.chmod(checkpoint.stat().st_mode & 0o777)
        temp.replace(checkpoint)
    finally:
        temp.unlink(missing_ok=True)
