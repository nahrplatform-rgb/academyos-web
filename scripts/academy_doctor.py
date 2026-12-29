"""Local diagnostic. No installations, authenticated requests or credential output."""
from pathlib import Path
import json
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def read(*command):
    try:
        result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired):
        return ''
    return result.stdout.strip() if result.returncode == 0 else ''


def main():
    py = (sys.executable, '-B')
    local = ('node', 'scripts/local/workflow.mjs')
    pinned = ('node', 'scripts/local/pinned.mjs')
    node = (*pinned, 'node')
    route = read(*py, 'scripts/continue_academyos.py')
    checks = {
        'checkout': read('git', 'rev-parse', '--show-toplevel') == str(ROOT),
        'handoff': any(line.startswith('ROUTE ') for line in route.splitlines()),
        'reference maps': bool(read(*py, 'scripts/apex/experience.py')),
        'selected Node 24': read(*node, '-v').startswith('v24.'),
        'selected npm': read(*pinned, 'npm', '-v') == '11.19.1',
    }
    print('Default shell Node', read('node', '-v') or 'missing', '| Python', sys.version.split()[0])
    for name, ok in checks.items():
        print(name, 'OK' if ok else 'CHECK')
    print('Local CLIs on PATH:', ', '.join(x for x in ('codex','opencode','hermes','antigravity') if shutil.which(x)))
    print('Browser executable paths and review dependencies (presence only)')
    print(read(*node, '-e', """
      const pw=require('playwright');
      for (const k of ['chromium','webkit','firefox'])
        console.log(k,require('node:fs').existsSync(pw[k].executablePath())?'found':'missing');
      for (const k of ['sharp','axe-core']) console.log(k,require.resolve(k)?'found':'missing');
    """) or 'check local dependencies')
    print('Public-only preflight', 'OK' if read(*local, 'preflight', '--public-only') else 'check configuration')
    statuses = read(*local, 'status')
    for line in statuses.splitlines():
        item = json.loads(line)
        print(item['mode'], item['status'])
    if not statuses:
        print('Runtime status unavailable')
    print('Compiled preview inputs', 'match' if read(*node,'scripts/verification/web-build.mjs','--check') else 'missing or stale')
    print('Experience archive', 'inputs match' if read(*node, 'scripts/experience-review/build.mjs', '--check') else 'stale or unavailable')
    print('Not verified: client vision, role, live data, write scope, device or provider readiness.')
    print('\n'.join(x for x in route.splitlines() if x.startswith(('ROUTE ', 'Next:', 'Dependency:'))))
    return 0 if all(checks.values()) else 1


if __name__ == '__main__':
    sys.exit(main())
