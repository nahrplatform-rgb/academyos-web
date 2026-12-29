"""Read the Apex handoff from disk without starting servers, writing state or using credentials."""
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
HANDOFF = ROOT / 'docs/07-handoff'
CHECKPOINT = HANDOFF / 'apex-current-checkpoint.md'
PLAN = ROOT / 'docs/03-design/apex-signature/EXECUTION-PLAN.md'
MIRROR = Path('design/apex-reference/local-pack')
ORIGINAL = Path.home() / 'Downloads/AcademyOS-Apex-Complete-System-Pack'

sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'scripts/apex'))
sys.path.insert(0, str(ROOT / 'scripts/design'))
from closure import verify_closed
from build_continuation_prompt import OUTPUT, TRACKER, execution_route, render
from build_master_plan import PACKAGE, source_inventory


def git(*args):
    return subprocess.check_output(['git', '--no-optional-locks', *args], cwd=ROOT, text=True)


def fields(text):
    result = {}
    for key, value in re.findall(r'^\| ([^|\n]+) \| ([^|\n]+) \|$', text, re.M):
        if key in result:
            raise ValueError(f'Duplicate handoff field {key}')
        if not value.strip():
            raise ValueError(f'Empty handoff field {key}')
        result[key] = value.strip()
    return result


def check_inputs(record, issues):
    manifest = HANDOFF / 'apex-phase-0.sha256'
    raw = manifest.read_bytes()
    if hashlib.sha256(raw).hexdigest() != record['Manifest SHA256']:
        raise ValueError('Input list changed. Reconcile original and preserved paths first.')
    refs = []
    protected = fallback = 0
    for line in raw.decode().splitlines():
        expected, name = line.split('  ', 1)
        relative = Path(name)
        if relative.is_absolute() or '..' in relative.parts:
            raise ValueError('Invalid input path')
        path = ROOT / relative
        if MIRROR in relative.parents:
            refs.append(name)
            if not path.is_file():
                path = ORIGINAL / relative.relative_to(MIRROR)
                fallback += 1
        else:
            protected += 1
        if not path.is_file() or path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            issues.append(f'Missing or changed input {name}')
    if git('ls-files', '--', str(MIRROR)):
        issues.append('Private reference files are tracked. Do not publish.')
    ignored = subprocess.run(['git', 'check-ignore', '--no-index', '--', *refs],
                             cwd=ROOT, text=True, stdout=subprocess.PIPE)
    if ignored.returncode or set(ignored.stdout.splitlines()) != set(refs):
        issues.append('Private reference files are missing Git ignore protection. Do not publish.')
    print(f'Inputs checked: {len(refs)} original files ({fallback} from Downloads), {protected} preserved files')


def inspect_checkout():
    if Path.cwd().resolve() != ROOT or Path(git('rev-parse', '--show-toplevel').strip()).resolve() != ROOT:
        raise ValueError(f'Run from the assigned AcademyOS root: {ROOT}')
    for path in ('AGENTS.md', 'CONTINUE.md', 'APEX-START.md', 'docs/03-design/apex-signature/DESIGN-SYSTEM.md',
                 'docs/03-design/apex-signature/IMPLEMENTATION-MANDATE.md'):
        if not (ROOT / path).is_file():
            raise ValueError(f'Missing {path}')
    note = CHECKPOINT.read_text()
    record = fields(note.split('\n## ', 1)[0])
    plan = PLAN.read_text()
    phase = record['Phase']
    headings = re.findall(r'^## Phase (\d+) — (.+)$', plan, re.M)
    if [number for number, _ in headings] != [str(i) for i in range(12)] or phase not in dict(headings):
        raise ValueError('Reconcile phase headings and handoff')
    if record['State'] not in ('ready', 'in progress', 'blocked', 'complete'):
        raise ValueError('Unknown checkpoint state')
    if record['State'] != 'complete' and ('Implementation evidence' in record or 'Evidence SHA256' in record):
        raise ValueError('A frozen Apex handoff cannot be reopened by editing its status')
    issues = []
    with TRACKER.open(newline='') as stream:
        rows = list(csv.DictReader(stream))
    if any(None in row or None in row.values() for row in rows):
        raise ValueError('Malformed EX tracker row')
    active, _ = execution_route(rows)
    if len({row['work_id'] for row in rows}) != len(rows):
        raise ValueError('Duplicate EX work ID')
    with (PACKAGE / 'delivery-batches.csv').open(newline='') as stream:
        owners = [r['execution_work_id'] for r in csv.DictReader(stream)
                  if r['batch_id'] == active['delivery_batch']]
    if owners != [active['work_id']]:
        raise ValueError('Current work does not own its delivery batch')
    primary = active['work_id'] + ' / ' + active['delivery_batch']
    if OUTPUT.read_text() != render(rows):
        issues.append('Generated general continuation is stale')
    branch = git('branch', '--show-current').strip() or 'detached'
    head = git('rev-parse', 'HEAD').strip()
    changes = git('status', '--porcelain=v1', '--no-renames', '--untracked-files=all', '-z')
    items = [s[:2] for s in changes.split('\0') if s]
    print(f'{ROOT} | {branch} | {head}')
    print('Git: %d staged, %d unstaged, %d untracked. Inspect the actual diff and new files.' %
          (sum(s[0] not in ' ?' for s in items), sum(s[1] not in ' ?' for s in items), items.count('??')))
    if any('U' in s or s in ('AA', 'DD') for s in items):
        issues.append('Git has unmerged paths')
    inventory = source_inventory()
    if inventory != json.loads((PACKAGE / 'academy-source-inventory.json').read_text()):
        issues.append('Source inventory differs from disk')
    fingerprint = hashlib.sha256(json.dumps(inventory['files'], sort_keys=True).encode()).hexdigest()
    print(f"Selected product sources: {fingerprint} | {inventory['counts']}")
    if record['State'] == 'complete':
        # EX changes its own source, HEAD and priority. Compare the final report to
        # the frozen handoff, while checking today's inventory and tracker above.
        follow = verify_closed(ROOT, record)
        print(f"Frozen Apex implementation | acceptance and release follow-up: {follow}")
    else:
        for key, actual in [('Branch', branch), ('Base HEAD', head), ('EX context', primary),
                            ('Product SHA256', fingerprint)]:
            if actual != record[key]:
                issues.append(f'Changed since checkpoint: {key}')
    check_inputs(record, issues)
    if issues:
        raise ValueError('\nRECONCILE: '.join(issues))
    return record, active, note, dict(headings)[phase]


def main():
    record, active, _, title = inspect_checkout()
    phase = record['Phase']
    print(f"Recorded Apex handoff | Phase {phase} — {title} | {record['State']}")
    print(f"Step: {record['Step']}")
    print(f"General EX context only: {active['work_id']} / {active['delivery_batch']} | {active['evidence']}")
    print('Handoff checks passed. Review outstanding edits and gates. No runtime or acceptance claim.')
    if record['State'] == 'complete':
        print('Apex implementation verified. For a universal request run python3 scripts/continue_academyos.py.')
    elif record['State'] == 'blocked':
        print('Resolve this dependency first:', record['Next action'])
    else:
        print('Next:', record['Next action'])
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, KeyError, ValueError, TypeError, subprocess.CalledProcessError) as error:
        sys.exit(f'RECONCILE: {error}')
