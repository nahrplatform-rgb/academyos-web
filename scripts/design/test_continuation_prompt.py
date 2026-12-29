"""Contract tests for single-current routing and independent development/release."""
import copy
import csv
import unittest
from pathlib import Path

from build_continuation_prompt import execution_route, render

ROOT = Path(__file__).resolve().parents[2]


class ContinuationTests(unittest.TestCase):
    def setUp(self):
        with (ROOT / 'docs/06-delivery/experience-execution.csv').open(newline='') as stream:
            self.rows = list(csv.DictReader(stream))
        with (ROOT / 'docs/06-delivery/master-plan-v2/delivery-batches.csv').open(newline='') as stream:
            self.batches = list(csv.DictReader(stream))
        self.active = next(r for r in self.rows if r['execution_state'] == 'current')

    def test_deferred_promotion_does_not_replace_ready_development(self):
        self.active['development_next_action'] = 'READY_CONNECTED_WORK'
        self.active['release_follow_up'] = 'OWNER_DEFERRED_PROMOTION'
        result = render(self.rows, self.batches)
        self.assertLess(result.index('READY_CONNECTED_WORK'), result.index('OWNER_DEFERRED_PROMOTION'))
        self.assertIn('### Ready development action\n\nREADY_CONNECTED_WORK', result)
        self.assertIn('### Separate release follow-up\n\nOWNER_DEFERRED_PROMOTION', result)
        self.assertIn('Never promote', result)

    def test_missing_development_action_is_rejected(self):
        self.active['development_next_action'] = ''
        with self.assertRaises(ValueError):
            render(self.rows, self.batches)

    def test_module_delivery_guide_keeps_focused_checks_and_batch_exit_separate(self):
        result = render(self.rows, self.batches)
        for guidance in (
            '#module-scale-delivery--20-november-2026',
            'Group related Owner decisions; continue independent authorized work',
            'A completed field or control is not a delivery checkpoint.',
            'verify affected authority, migration, transaction and original-recovery boundaries early',
            'candidate verification when the agreed workflow is ready',
            'Preserve required CI and the dedicated offline/PWA deferral.',
            'Players → Schedule → Attendance/QR operating day',
        ):
            with self.subTest(guidance=guidance):
                self.assertIn(guidance, result)

    def test_apex_guidance_preserves_the_independent_ex_route(self):
        self.active['development_next_action'] = 'NEXT_TRACKER_ACTION'
        result = render(self.rows, self.batches)
        for path in (
            '../../CONTINUE.md',
            '../03-design/apex-signature/phases/11-closure.md#implementation-handoff',
            'master-plan-v2/first-release.md',
            'master-plan-v2/product-outcomes-and-simplicity.md#simplify-before-building',
            '../../APEX-START.md',
            '../07-handoff/apex-current-checkpoint.md',
            '../03-design/apex-signature/DESIGN-SYSTEM.md',
            'master-plan-v2/product-outcomes-and-simplicity.md#ten-product-quality-rules',
        ):
            with self.subTest(path=path):
                self.assertIn(f']({path})', result)
        self.assertIn('### Ready development action\n\nNEXT_TRACKER_ACTION', result)
        self.assertNotIn('The Operations reference is light default', result)
        self.assertNotIn('The app-wide UI/UX pass follows core completion.', result)

    def test_missing_release_state_is_rejected(self):
        self.active['release_follow_up'] = ''
        with self.assertRaises(ValueError):
            render(self.rows, self.batches)

    def test_resume_checkpoint_follows_active_evidence_without_changing_priority(self):
        self.active['development_next_action'] = 'REQUIRED_CORRECTION_STILL_OPEN'
        before = copy.deepcopy(self.rows)
        first = self.active['evidence']
        result = render(self.rows, self.batches)
        self.assertTrue(f'Resume checkpoint: [{first}](../../{first})' in result,
                        'The resume link must use the active tracker evidence')
        self.assertEqual(before, self.rows)
        replacement = next(path for path in (
            'docs/07-handoff/ex15-storage-diagnostics-2026-11-13.md',
            'docs/07-handoff/mp-b01-owner-program-return-2026-11-13.md') if path != first)
        self.active['evidence'] = replacement
        updated = render(self.rows, self.batches)
        self.assertIn(f'Resume checkpoint: [{replacement}](../../{replacement})', updated)
        self.assertNotIn(f'Resume checkpoint: [{first}](../../{first})', updated)
        self.assertIn('REQUIRED_CORRECTION_STILL_OPEN', updated)
        self.assertIn(f"Current priority — {self.active['work_id']}", updated)

    def test_missing_or_outside_active_checkpoint_is_rejected(self):
        for evidence in ('', 'docs/07-handoff/absent-resume-test.md',
                         '../AGENTS.md', str(ROOT / 'AGENTS.md')):
            with self.subTest(evidence=evidence):
                self.active['evidence'] = evidence
                with self.assertRaisesRegex(ValueError, 'Current checkpoint'):
                    render(self.rows, self.batches)

    def test_unknown_batch_is_rejected(self):
        self.active['delivery_batch'] = 'MP-B99'
        with self.assertRaises(ValueError):
            render(self.rows, self.batches)

    def test_unknown_product_outcome_is_rejected(self):
        batch = next(b for b in self.batches if b['batch_id'] == self.active['delivery_batch'])
        batch['product_outcome_ids'] = 'VAL-99'
        with self.assertRaises(ValueError):
            render(self.rows, self.batches)

    def test_current_batch_value_is_explained_without_claiming_results(self):
        result = render(self.rows, self.batches)
        self.assertIn('Product value for this batch:', result)
        self.assertIn('save Owner time', result)
        self.assertIn('Market leadership is an ambition, not a measured claim.', result)
        self.assertIn('finance-simplification-and-control.md', result)

    def test_duplicate_current_is_rejected(self):
        other = next(r for r in self.rows if r['execution_state'] == 'queued')
        other['execution_state'] = 'current'
        with self.assertRaises(ValueError):
            execution_route(self.rows)

    def test_earlier_unpassed_checkpoint_is_rejected(self):
        other = next(r for r in self.rows if r['execution_state'] == 'checkpoint_passed')
        other['execution_state'] = 'queued'
        with self.assertRaises(ValueError):
            execution_route(self.rows)

    def test_missing_primary_order_is_rejected(self):
        self.active['execution_order'] = '99'
        with self.assertRaises(ValueError):
            execution_route(self.rows)

    def test_release_update_changes_output_without_losing_development(self):
        self.active['development_next_action'] = 'READY_CONNECTED_WORK'
        before = render(self.rows, self.batches)
        self.active['release_follow_up'] = 'OWNER_REPORTED_PROMOTION_VERIFY_EXACT_SOURCE'
        after = render(self.rows, self.batches)
        self.assertNotEqual(before, after)
        self.assertIn('READY_CONNECTED_WORK', after)
        self.assertIn('OWNER_REPORTED_PROMOTION_VERIFY_EXACT_SOURCE', after)

    def test_next_batch_routes_only_after_explicit_checkpoint_change(self):
        self.active['execution_state'] = 'checkpoint_passed'
        next_row = min((r for r in self.rows if r['execution_state'] == 'queued'), key=lambda r: int(r['execution_order']))
        next_row['execution_state'] = 'current'
        result = render(self.rows, self.batches)
        self.assertIn(f"Current priority — {next_row['work_id']}", result)
        self.assertIn(f"Delivery batch: **{next_row['delivery_batch']}", result)
        self.assertIn('MP-B14', result)

    def test_local_delivery_guidance_preserves_evidence_and_release_boundaries(self):
        result = render(self.rows, self.batches)
        for text in ('local-development-and-verification.md', 'npm run dev',
                     'npm run local:production', 'npm run local:verify',
                     'not the full release gate', 'original timestamp',
                     'live-server smoke always runs fresh',
                     'Resolve routine corrections internally', 'promotions stay Owner-only',
                     'all implemented journeys functional locally',
                     'commits/pushes from this workspace', 'existing wrapping roots in server memory'):
            self.assertIn(text, result)

    def test_render_does_not_mutate_tracker(self):
        before = copy.deepcopy(self.rows)
        render(self.rows, self.batches)
        self.assertEqual(before, self.rows)

    def test_worker_handoff_keeps_parent_priority_and_requires_review(self):
        with (ROOT / 'docs/06-delivery/ai-work-items.csv').open(newline='') as stream:
            tasks = list(csv.DictReader(stream))
        task = next(item for item in tasks if item['task_id'] == 'DS-002')
        parent = next(row for row in self.rows if row['work_id'] == task['parent_work_id'])
        for row in self.rows:
            if row['execution_lane'] == 'primary' and int(row['execution_order']) > int(parent['execution_order']):
                row['execution_state'] = 'queued'
        parent['execution_state'] = 'current'
        before = copy.deepcopy(self.rows)
        result = render(self.rows, self.batches)
        self.assertIn(f"**DS-002** ({task['status']})", result)
        self.assertIn('not Owner feature acceptance', result)
        self.assertEqual(before, self.rows)

    def test_historical_worker_records_survive_a_later_parent_batch(self):
        later = copy.deepcopy(next(b for b in self.batches if b['batch_id'] == self.active['delivery_batch']))
        later['batch_id'] = 'MP-B99'
        self.batches.append(later)
        self.active['delivery_batch'] = 'MP-B99'
        result = render(self.rows, self.batches)
        self.assertIn('Delivery batch: **MP-B99', result)
        self.assertNotIn('**DS-002** (', result)

    def test_unknown_worker_parent_is_rejected(self):
        with (ROOT / 'docs/06-delivery/ai-work-items.csv').open(newline='') as stream:
            tasks = list(csv.DictReader(stream))
        tasks[-1]['parent_work_id'] = 'EX-99'
        with self.assertRaises(ValueError):
            render(self.rows, self.batches, work_items=tasks)

    def test_overlapping_worker_output_ownership_is_rejected(self):
        with (ROOT / 'docs/06-delivery/ai-work-items.csv').open(newline='') as stream:
            tasks = list(csv.DictReader(stream))
        # Exercise two active workers regardless of the ledger's historical status.
        tasks[-1]['status'] = 'running'
        other = copy.deepcopy(tasks[-1])
        other['task_id'] = f"DS-{max(int(item['task_id'][3:]) for item in tasks) + 1:03}"
        tasks.append(other)
        with self.assertRaisesRegex(ValueError, 'Worker output ownership overlaps'):
            render(self.rows, self.batches, work_items=tasks)

    def test_worker_cannot_submit_missing_report_files(self):
        with (ROOT / 'docs/06-delivery/ai-work-items.csv').open(newline='') as stream:
            tasks = list(csv.DictReader(stream))
        tasks[-1]['status'] = 'submitted_for_review'
        tasks[-1]['owned_write_paths'] = 'docs/07-handoff/deepseek/not-created-test-report.md'
        with self.assertRaises(ValueError):
            render(self.rows, self.batches, work_items=tasks)


if __name__ == '__main__':
    unittest.main()
