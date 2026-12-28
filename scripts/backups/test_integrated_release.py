"""Offline safety checks for the Owner-run integrated release."""
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'staging'))
import player_billing as release


class IntegratedRelease(unittest.TestCase):
    def test_reviewed_versions(self):
        paths = release.files()
        versions = [p.name[:14] for p in paths]
        self.assertEqual(len(versions), 13)
        self.assertEqual(versions, sorted(set(versions)))
        self.assertIn('20261221153000', versions)
        self.assertIn('20261224093500', versions)
        self.assertFalse(any('20261225125450' <= v <= '20261226004048' for v in versions))

    def test_duplicate_rejected(self):
        entries = release.RELEASE['migrations']
        with patch.dict(release.RELEASE, migrations=[entries[0], *entries[:-1]]):
            with self.assertRaises(ValueError):
                release.files()

    def test_non_main_apply_fails_before_connection(self):
        with patch.dict(os.environ, GITHUB_WORKFLOW_REF='refs/heads/integration'), \
                patch.object(sys, 'argv', ['player_billing.py', 'apply']), \
                patch.object(release, 'connect_env') as connect:
            with self.assertRaisesRegex(ValueError, 'guarded main'):
                release.main()
            connect.assert_not_called()

    def test_plan_checks_baseline_without_writes(self):
        with patch.dict(os.environ, GITHUB_EVENT_NAME='workflow_dispatch',
                        GITHUB_WORKFLOW_REF='nahrplatform-rgb/academyos-web/.github/workflows/staging-migration-apply.yml@refs/heads/main'), \
                patch.object(sys, 'argv', ['player_billing.py', 'plan']), \
                patch.object(release, 'connect_env', return_value={}) as connect, \
                patch.object(release, 'psql', side_effect=[release.RELEASE['before'], '']) as query, \
                patch.object(release, 'transaction') as write:
            release.main()
            connect.assert_called_once_with(read_only=True)
            query.assert_called_with({}, release.BASE)
            write.assert_not_called()
