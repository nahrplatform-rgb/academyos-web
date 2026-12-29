"""Fresh-client tests. All files including Git, build and decisions are disposable fiction."""
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[2]
DELIVERY = Path('docs/06-delivery')
PACKAGE = DELIVERY / 'master-plan-v2'
TRACKER = DELIVERY / 'experience-execution.csv'
HANDOFF = Path('docs/07-handoff')
CHECKPOINT = HANDOFF / 'apex-current-checkpoint.md'
EVIDENCE = HANDOFF / 'evidence/example'
REPORT = (EVIDENCE / 'report.json').as_posix()
CLI = 'scripts/continue_academyos.py'
BUILD = 'apps/web/.next/academyos-build-source.json'


class Continuation(unittest.TestCase):
    def put(self, path, data):
        output = self.root / path
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(data)
        return output

    def command(self, *args, success=True):
        process = subprocess.run(args, cwd=self.root, env=self.env, text=True,
                                 capture_output=True, timeout=30)
        output = process.stdout + process.stderr
        self.assertEqual(process.returncode == 0, success, output)
        if not success:
            self.assertNotIn('ROUTE EX', output)
        return output

    def run_cli(self, *args, success=True):
        return self.command(sys.executable, '-I', '-B', CLI, *args, success=success)

    def inventory(self):
        self.command(sys.executable, '-B', '-c', """
from scripts.design.build_master_plan import PACKAGE, source_inventory, json_text
(PACKAGE / 'academy-source-inventory.json').write_text(json_text(source_inventory()))
""")
        files = json.loads((self.root / PACKAGE / 'academy-source-inventory.json').read_text())['files']
        return sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()

    def write_route(self, generate=True):
        with (self.root / TRACKER).open('w', newline='') as stream:
            writer = csv.DictWriter(stream, fieldnames=self.rows[0].keys())
            writer.writeheader()
            writer.writerows(self.rows)
        if generate:
            self.command(sys.executable, '-B', 'scripts/design/build_continuation_prompt.py')

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.env = dict(PATH=os.environ['PATH'], HOME=str(self.root), GIT_CONFIG_NOSYSTEM='1',
                        LC_ALL='C', PYTHONUTF8='1')
        self.command('git', 'init', '-q', '-b', 'handoff-test')
        self.commit()
        base = self.command('git', 'rev-parse', 'HEAD').strip()
        for name in (CLI, 'scripts/apex/status.py', 'scripts/apex/closure.py',
                     'scripts/design/build_continuation_prompt.py', 'scripts/design/build_master_plan.py',
                     'scripts/verification/web-build.mjs', 'scripts/local/runtime.mjs',
                     PACKAGE / 'delivery-batches.csv', PACKAGE / 'product-outcomes.csv',
                     'docs/03-design/apex-signature/EXECUTION-PLAN.md'):
            self.put(name, (ROOT / name).read_text())
        for name in ('CONTINUE.md', 'AGENTS.md', 'APEX-START.md', 'docs/evidence.md',
                     'docs/03-design/apex-signature/DESIGN-SYSTEM.md',
                     'docs/03-design/apex-signature/IMPLEMENTATION-MANDATE.md',
                     'package.json', 'package-lock.json', 'apps/web/package.json',
                     'apps/web/tsconfig.json', 'apps/web/next.config.ts', 'apps/web/src/example.ts',
                     'apps/web/public/example.js', 'apps/web/.next/static/item.js',
                     'apps/web/.next/BUILD_ID', 'apps/web/.next/server/example.html'):
            self.put(name, 'fixture')
        self.put('.gitignore', 'design/apex-reference/local-pack/\n')
        original = 'design/apex-reference/local-pack/view.html'
        self.put(original, 'fictional')
        manifest = self.put(HANDOFF / 'apex-phase-0.sha256',
                            f"{sha256(b'fictional').hexdigest()}  {original}\n")
        self.put(DELIVERY / 'ai-work-items.csv', 'task_id\n')
        with (ROOT / TRACKER).open(newline='') as stream:
            rows = list(csv.DictReader(stream))
        self.rows = [next(r for r in rows if r['work_id'] == key) for key in ('EX-26', 'EX-27')]
        for i, row in enumerate(self.rows, 1):
            row.update(execution_order=str(i), execution_state='current' if i == 1 else 'queued',
                       evidence='docs/evidence.md', development_next_action=f'RESUME_{i}',
                       release_follow_up='DO_NOT_DEPLOY')
        self.write_route()
        fingerprint = self.inventory()
        self.command('node', '--input-type=module', '-e', """
import {webSourceSnapshot, webArtifactSnapshot, buildReceipt} from './scripts/verification/web-build.mjs'
import {writeFile} from 'node:fs/promises'
const root = process.cwd()
await writeFile(buildReceipt, JSON.stringify({version:1,node:process.version,
  inputs:await webSourceSnapshot(root),artifacts:await webArtifactSnapshot(root)}))
""")
        self.note = f"""# Fictional handoff
| Phase | 11 |
| State | in progress |
| S23 | verified |
| Step | 11.8 · Review |
| Next action | Inspect proof |
| Branch | handoff-test |
| Base HEAD | {base} |
| EX context | EX-26 / MP-B11 |
| Product SHA256 | {fingerprint} |
| Manifest SHA256 | {sha256(manifest.read_bytes()).hexdigest()} |

## Earlier findings
Retain this history.
"""
        self.cp = self.put(CHECKPOINT, self.note)
        rule = 'S23 · Owner authorized · Fictional case for a temporary directory only'
        self.put('docs/decision.md', rule)
        follow = (EVIDENCE / 'follow-up.md').as_posix()
        self.put(follow, 'Human observations and approvals remain pending.')
        self.case = (EVIDENCE / 'results.md').as_posix()
        self.put(self.case, 'Fictional complete case evidence')
        self.packet = {
            'schema': 'apex-implementation-v1', 'base_head': base, 'product_sha256': fingerprint,
            'build_sha256': sha256((self.root / BUILD).read_bytes()).hexdigest(),
            's23': {'decision': 'authorized', 'record': 'docs/decision.md', 'excerpt': rule},
            'checks': {k: dict(required=2, passed=2, observed=f'{k} exercise', evidence=self.case)
                       for k in ('C1', 'C2', 'C3', 'C4', 'C5', 'R0', 'R1', 'R2', 'R3', 'R4', 'S23', 'visual', 'coverage', 'regression')},
            'implementation_blockers': [], 'acceptance_record': follow,
        }
        self.put(REPORT, json.dumps(self.packet))
        self.put(DELIVERY / 'app-implementation-screen-matrix.csv', 'screen_id\nS01\n')
        self.register = HANDOFF / 'evidence/apex-reconciliation.json'
        self.detail = (EVIDENCE / 'review.json').as_posix()
        self.put(self.register, json.dumps({'S01': dict(status='verified', evidence=self.detail)}))
        variants = {f'{lang}-{size}-{theme}': dict(status='passed', observed='fixture', evidence=self.case)
                    for lang in ('en', 'ar') for size in ('desktop', 'phone') for theme in ('light', 'dark')}
        item = dict(status='verified', open=[], reference='fixture', comparison='matched',
                    workflow='saved', recovery='retried', review='checked', variants=variants)
        self.review = dict(product_sha256=fingerprint, items={'S01': item})
        self.put(self.detail, json.dumps(self.review))

    def test_stabilization_required_before_ex(self):
        for key in ('R0', 'R1', 'R2', 'R3', 'R4'):
            case = self.packet['checks'].pop(key)
            self.put(REPORT, json.dumps(self.packet))
            self.refuse('Missing Phase 11 evidence groups')
            self.packet['checks'][key] = case

    def test_reconciliation_blocks_incomplete_handoff(self):
        self.review['items']['S01']['variants'].pop('ar-phone-dark')
        self.put(self.detail, json.dumps(self.review))
        self.refuse('Missing variants')
        self.put(self.register, '{"S01":{"status":"open"}}')
        self.refuse('Open reconciliation')
        self.put(self.register, '{"S02":{"status":"open"}}')
        self.refuse('inventory differs')

    def commit(self):
        self.command('git', '-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
                     'commit', '--allow-empty', '-q', '-m', 'fictional handoff test')

    def finish(self):
        return self.run_cli('--finish-apex', REPORT)

    def refuse(self, expected):
        before = self.cp.read_bytes()
        self.assertIn(expected, self.run_cli('--finish-apex', REPORT, success=False))
        self.assertEqual(before, self.cp.read_bytes())

    def test_active_blocked_and_scoped_resumption(self):
        for state in ('ready', 'in progress', 'blocked'):
            note = self.note.replace('in progress', state).replace('11.8 · Review', '11.6A · Start')
            self.cp.write_text(note)
            result = self.run_cli()
            self.assertIn('ROUTE BLOCKED' if state == 'blocked' else 'ROUTE APEX', result)
            self.assertNotIn('RESUME_1', result)
            self.assertEqual(self.cp.read_text(), note)
            self.refuse('11.8')
        self.cp.write_text(self.note.replace('in progress', 'blocked'))
        self.refuse('11.8')
        self.cp.write_text(self.note.replace('in progress', 'complete'))
        self.assertIn('RECONCILE', self.run_cli(success=False))

    def test_decision_and_case_proof_required(self):
        self.cp.write_text(self.note.replace('S23 | verified', 'S23 | deferred'))
        self.refuse('S23')
        self.cp.write_text(self.note)
        self.put('docs/decision.md', 'S23 remains deferred')
        self.refuse('authorization')
        self.put('docs/decision.md', self.packet['s23']['excerpt'])
        for key, value, expected in [
            ('implementation_blockers', ['missing action'], 'blockers'),
            ('product_sha256', 'wrong', 'candidate'), ('base_head', 'wrong', 'candidate'),
            ('build_sha256', '0' * 64, 'compiled receipt'),
            ('checks', {}, 'groups'), ('acceptance_record', 'docs/missing.md', 'local evidence'),
        ]:
            with self.subTest(key=key):
                self.put(REPORT, json.dumps({**self.packet, key: value}))
                self.refuse(expected)
        case = self.packet['checks']['C2']
        for change, expected in [({'passed': 1}, 'incomplete'), ({'passed': True}, 'incomplete'),
                                 ({'failed': 1}, 'incomplete'), ({'unverified': 1}, 'incomplete'),
                                 ({'required': 0, 'passed': 0}, 'incomplete'), ({'observed': ''}, 'observed'),
                                 ({'evidence': REPORT}, 'underlying'), ({'evidence': '../x'}, 'local evidence')]:
            with self.subTest(change=change):
                self.packet['checks']['C2'] = {**case, **change}
                self.put(REPORT, json.dumps(self.packet))
                self.refuse(expected)

    def test_stale_inputs_and_build_do_not_transition(self):
        self.put('apps/web/.next/static/item.js', 'mutated')
        self.refuse('Compiled web assets differ')
        self.put('apps/web/src/example.ts', 'drift')
        self.refuse('Source inventory differs')
        self.inventory()
        self.refuse('Changed since checkpoint: Product SHA256')

    def test_inconsistent_tracker_or_generated_instructions_block_both_positions(self):
        self.rows[0]['development_next_action'] = 'new work'
        self.write_route(generate=False)
        self.refuse('stale')
        self.rows[1]['execution_state'] = 'current'
        self.write_route(generate=False)
        self.assertIn('Exactly one primary', self.run_cli(success=False))

    def test_transition_survives_interruption_and_later_batch(self):
        held = (self.root / TRACKER).read_bytes()
        result = self.finish()
        self.assertIn('ROUTE EX | EX-26 / MP-B11', result)
        self.assertIn('Next: RESUME_1', result)
        self.assertNotIn('DO_NOT_DEPLOY', result)
        self.assertEqual(held, (self.root / TRACKER).read_bytes())
        closed = self.cp.read_text()
        self.assertIn('Retain this history.', closed)
        self.cp.write_text(closed.replace('| State | complete |', '| State | in progress |'))
        self.assertIn('cannot be reopened', self.run_cli(success=False))
        self.cp.write_text(closed)
        self.put('docs/decision.md', self.packet['s23']['excerpt'] + '\nNew separate EX decision')
        self.assertIn('Next: RESUME_1', self.run_cli())
        self.refuse('11.8')
        self.commit()
        self.put('apps/web/src/example.ts', 'legitimate later module')
        self.inventory()
        self.rows[0]['execution_state'] = 'checkpoint_passed'
        self.rows[1]['execution_state'] = 'current'
        self.write_route(generate=False)
        self.assertIn('stale', self.run_cli(success=False))
        self.write_route()
        result = self.run_cli()
        self.assertIn('ROUTE EX | EX-27 / MP-B12', result)
        self.assertIn('Next: RESUME_2', result)
        self.assertNotIn('RESUME_1', result)
        self.assertEqual(self.cp.read_text(), closed)
        self.put(self.case, 'altered historical result')
        self.assertIn('evidence changed', self.run_cli(success=False))

    def test_scoped_packet_and_explicit_s23_deferral(self):
        # 1. Scoped reconciliation packet survives unrelated product edits without recapturing
        scoped_file = 'apps/web/src/portal_a.ts'
        other_file = 'apps/web/src/portal_b.ts'
        self.put(scoped_file, 'portal-a-v1')
        self.put(other_file, 'portal-b-v1')
        scope_hash = sha256(json.dumps({
            scoped_file: sha256(b'portal-a-v1').hexdigest(),
        }, sort_keys=True).encode()).hexdigest()
        scoped_review = {'scope_files': [scoped_file], 'scope_sha256': scope_hash,
                         'items': self.review['items']}
        self.put(self.detail, json.dumps(scoped_review))
        # Edit unrelated portal_b and refresh global fingerprint + build receipt
        self.put(other_file, 'portal-b-v2-polish')
        new_fp = self.inventory()
        self.command('node', '--input-type=module', '-e', """
import {webSourceSnapshot, webArtifactSnapshot, buildReceipt} from './scripts/verification/web-build.mjs'
import {writeFile} from 'node:fs/promises'
const root = process.cwd()
await writeFile(buildReceipt, JSON.stringify({version:1,node:process.version,
  inputs:await webSourceSnapshot(root),artifacts:await webArtifactSnapshot(root)}))
""")
        new_build = sha256((self.root / BUILD).read_bytes()).hexdigest()
        # 2. Explicit Owner deferred_to_ex S23 rule transitions cleanly when carried in acceptance_record
        defer_rule = 'S23 · Owner deferred to EX · Calendar-wide cross-period rollups carry to EX-26/EX-28'
        self.put('docs/decision.md', defer_rule)
        follow = self.packet['acceptance_record']
        self.put(follow, 'Human observations pending. S23 cross-period rollups carried forward.')
        cp_note = re.sub(r'\| Product SHA256 \| [a-f0-9]+ \|', f'| Product SHA256 | {new_fp} |',
                         self.note.replace('S23 | verified', 'S23 | deferred'))
        self.cp.write_text(cp_note)
        checks_no_s23 = {k: v for k, v in self.packet['checks'].items() if k != 'S23'}
        deferred_packet = {
            **self.packet,
            'product_sha256': new_fp,
            'build_sha256': new_build,
            's23': {'decision': 'deferred_to_ex', 'record': 'docs/decision.md', 'excerpt': defer_rule},
            'checks': checks_no_s23,
        }
        self.put(REPORT, json.dumps(deferred_packet))
        # Modifying scoped_file invalidates scoped_review
        self.put(scoped_file, 'portal-a-mutated')
        mut_fp = self.inventory()
        self.command('node', '--input-type=module', '-e', """
import {webSourceSnapshot, webArtifactSnapshot, buildReceipt} from './scripts/verification/web-build.mjs'
import {writeFile} from 'node:fs/promises'
const root = process.cwd()
await writeFile(buildReceipt, JSON.stringify({version:1,node:process.version,
  inputs:await webSourceSnapshot(root),artifacts:await webArtifactSnapshot(root)}))
""")
        mut_build = sha256((self.root / BUILD).read_bytes()).hexdigest()
        self.cp.write_text(re.sub(r'\| Product SHA256 \| [a-f0-9]+ \|', f'| Product SHA256 | {mut_fp} |', cp_note))
        self.put(REPORT, json.dumps({**deferred_packet, 'product_sha256': mut_fp, 'build_sha256': mut_build}))
        self.refuse('Stale reconciliation')
        # Restoring scoped_file lets finish() succeed and route straight to EX-26
        self.put(scoped_file, 'portal-a-v1')
        restored_fp = self.inventory()
        self.command('node', '--input-type=module', '-e', """
import {webSourceSnapshot, webArtifactSnapshot, buildReceipt} from './scripts/verification/web-build.mjs'
import {writeFile} from 'node:fs/promises'
const root = process.cwd()
await writeFile(buildReceipt, JSON.stringify({version:1,node:process.version,
  inputs:await webSourceSnapshot(root),artifacts:await webArtifactSnapshot(root)}))
""")
        restored_build = sha256((self.root / BUILD).read_bytes()).hexdigest()
        self.cp.write_text(re.sub(r'\| Product SHA256 \| [a-f0-9]+ \|', f'| Product SHA256 | {restored_fp} |', cp_note))
        self.put(REPORT, json.dumps({**deferred_packet, 'product_sha256': restored_fp, 'build_sha256': restored_build}))
        result = self.finish()
        self.assertIn('ROUTE EX | EX-26 / MP-B11', result)

    def test_one_prompt_and_catalog_coverage(self):
        guide = (ROOT / 'CONTINUE.md').read_text()
        prompts = re.findall(r'```text\n(.+?)\n```', guide, re.S)
        self.assertEqual(len(prompts), 1)
        for text in ('/Users/moamenghareeb/AcademyOS', 'AGENTS.md', 'CONTINUE.md',
                     'python3 -B scripts/continue_academyos.py --refresh-map', 'automatically', 'live EX tracker'):
            self.assertIn(text, prompts[0])
        self.assertNotIn('\\', prompts[0])
        plan = (ROOT / PACKAGE / 'first-release.md').read_text()
        with (ROOT / PACKAGE / 'delivery-batches.csv').open(newline='') as stream:
            ids = [row['batch_id'] for row in csv.DictReader(stream)]
        self.assertCountEqual(ids, re.findall(r'^\| (MP-B\d+) \|', plan, re.M))


if __name__ == '__main__':
    unittest.main()
