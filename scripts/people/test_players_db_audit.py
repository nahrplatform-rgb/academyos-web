"""Independent disposable PostgreSQL 17 audit for Players P1-P8 and pinned billing migrations.

Verifies:
1. Checksum & ordering integrity of scripts/staging/player_billing.json (13 migrations).
2. Upgrade path & history preservation (existing players, guardian links, QR cards, attendance).
3. RLS enabled & direct table privileges revoked across academy.* tables.
4. Cross-academy, role, and Trainer/Guardian field-level privacy negative controls.
5. Guardian visibility grant separation (g3_set_visibility_v1) vs payer authority & end-link revocation.
6. QR capture + program billing hold (PB001) atomicity & archive/restore lifecycle preservation.
"""
import hashlib
import json
import runpy
import subprocess
import sys
import unittest
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ExperienceBoundary = runpy.run_path(str(ROOT / 'scripts/experience-projections/test_boundary.py'))['ExperienceBoundary']
literal = runpy.run_path(str(ROOT / 'scripts/onboarding/test_boundary.py'))['literal']
dispatch = runpy.run_path(str(ROOT / 'scripts/offline-register/dispatch_bridge.py'))


def apply_billing_migrations(cls):
    for filename in (
        '20261103165604_owner_register_download_contract.sql',
        '20261104002448_owner_register_original_dispatch.sql',
    ):
        cls.sql((ROOT / 'supabase/migrations' / filename).read_text())
    dispatch['scope']['apply_bound'](cls())
    cls.sql((ROOT / 'supabase/migrations/20261105003702_owner_workspace_transfer_contract.sql').read_text())
    for suffix in (
        'player_alternate_name',
        'player_academy_member_number',
        'player_private_profile_details',
        'player_private_photo',
        'player_name_correction',
        'player_profile_and_lifecycle',
        'ex21_family_billing',
    ):
        path, = (ROOT / 'supabase/migrations').glob(f'*_{suffix}.sql')
        cls.sql(path.read_text())
    for path in sorted((ROOT / 'supabase/migrations').glob('2026122*.sql')):
        if path.name.startswith((
            '20261221180000_',
            '20261224093000_',
            '2026122516',
            '2026122517',
            '2026122518',
            '2026122611',
            '2026122612',
            '2026122714',
            '202612280045',
        )):
            cls.sql(path.read_text())


class PlayersIndependentDbAudit(ExperienceBoundary):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        try:
            apply_billing_migrations(cls)
        except Exception:
            super().tearDownClass()
            raise

    def test_01_pinned_staging_manifest_integrity(self):
        manifest = json.loads((ROOT / 'scripts/staging/player_billing.json').read_text())
        entries = manifest['migrations']
        self.assertEqual(len(entries), 13)
        names = [e['file'] for e in entries]
        self.assertEqual(names, sorted(set(names)))
        for entry in entries:
            path = ROOT / 'supabase/migrations' / entry['file']
            self.assertTrue(path.is_file(), f'Missing migration {path}')
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            self.assertEqual(digest, entry['sha256'], f'Checksum drift on {entry["file"]}')

    def test_02_rls_and_table_revocation(self):
        rls = self.sql(
            "select bool_and(c.relrowsecurity) from pg_class c "
            "join pg_namespace n on n.oid=c.relnamespace "
            "where n.nspname='academy' and c.relkind='r'"
        )
        self.assertEqual(rls, 't')
        for table in (
            'players',
            'player_private_details',
            'player_private_photos',
            'guardian_invitations',
            'guardian_links',
            'guardian_training_access',
            'development_access',
            'qr_cards',
            'qr_card_heads',
            'attendance_marks',
            'attendance_history',
            'billing_entries',
            'player_direct_entries',
            'player_subscriptions',
        ):
            self.sql(f'select * from academy.{table} limit 1', 'user_owner', ok=False)
            self.sql(f'select * from academy.{table} limit 1', 'user_guardian', ok=False)
            self.sql(f'select * from academy.{table} limit 1', 'user_trainer', ok=False)
            priv = self.sql(
                f"select has_table_privilege('anon','academy.{table}','SELECT,INSERT,UPDATE,DELETE') "
                f"or has_table_privilege('authenticated','academy.{table}','SELECT,INSERT,UPDATE,DELETE')"
            )
            self.assertEqual(priv, 'f', f'Direct privilege leak on academy.{table}')

    def test_03_cross_academy_role_and_field_privacy(self):
        academy, branch, _, _, child, _, event, link, _ = self.family()
        other_academy, other_branch = self.academy('user_other_owner')
        self.person(other_academy, other_branch, 'Other Academy Child', subject='user_other_owner')

        # Owner saves sensitive fields & photo
        self.sql(
            f"select public.i2_save_private_profile_v2('{academy}','{child}','{uuid.uuid4()}',0,"
            "'{\"schoolName\":\"Secret School\",\"nationalId\":\"29901011234567\","
            "\"medicalNotes\":\"Allergy note\",\"primaryPhone\":\"+201001234567\","
            "\"emergencyName\":\"Aunt\",\"emergencyPhone\":\"+201009876543\"}')",
            'user_owner',
        )
        self.sql(
            f"select public.i2_save_private_photo_v1('{academy}','{child}','{uuid.uuid4()}',0,'/9j/AA==')",
            'user_owner',
        )

        # Foreign Owner, Trainer & Guardian denied all private/mutation RPCs
        for actor in ('user_other_owner', 'user_trainer', 'user_guardian'):
            self.sql(f"select public.i2_private_profile_v2('{academy}','{child}',true)", actor, ok=False)
            self.sql(
                f"select public.i2_save_private_profile_v2('{academy}','{child}','{uuid.uuid4()}',1,'{{\"schoolName\":\"Hack\"}}')",
                actor, ok=False,
            )
            self.sql(f"select public.i2_private_photo_v1('{academy}','{child}')", actor, ok=False)
            self.sql(
                f"select public.i2_save_private_photo_v1('{academy}','{child}','{uuid.uuid4()}',1,null)",
                actor, ok=False,
            )
            self.sql(
                f"select public.i2_correct_player_names_v1('{academy}','{child}','{uuid.uuid4()}',1,'Hacked','',0,true)",
                actor, ok=False,
            )
            self.sql(
                f"select public.i2_set_player_archived_v1('{academy}','{child}','{uuid.uuid4()}',1,true)",
                actor, ok=False,
            )
            self.sql(
                f"select public.g3_set_visibility_v1('{academy}','{uuid.uuid4()}','{link}',true,true)",
                actor, ok=False,
            )

        # Trainer roster never leaks private fields
        roster_json = self.sql(f"select public.a10_roster_v1('{academy}','{event}')", 'user_trainer')
        for secret in ('Secret School', '29901011234567', 'Allergy note', '+201001234567', '+201009876543', '/9j/AA=='):
            self.assertNotIn(secret, roster_json)

        # Unrelated child in same academy invisible to Guardian
        unrelated = self.person(academy, branch, 'Unrelated Child')
        links = json.loads(self.sql(f"select public.g3_links_v1('{academy}')", 'user_guardian'))['items']
        self.assertEqual(len(links), 1)
        self.assertEqual(links[0]['display_name'], 'Alex Demo')
        self.sql(f"select public.f21_statement_v1('{academy}','{unrelated}')", 'user_guardian', ok=False)

    def test_04_guardian_visibility_separation_idempotency_and_revoke(self):
        academy, branch, _, _, _, _, _, _, _ = self.family()
        child = self.person(academy, branch, 'Fresh Visibility Child')
        _, invitation, token, _, _ = self.guardian_command(academy, p=child, email='fresh-g@example.invalid')
        link = json.loads(
            self.guardian_recipient(invitation, token, 'accept', str(uuid.uuid4()), subject='user_fresh_g', email='fresh-g@example.invalid')
        )['link_id']

        # Before visibility grant: training links & billing grants are both empty
        self.assertEqual(
            json.loads(self.sql(f"select public.b11_links_v1('{academy}')", 'user_fresh_g'))['items'], []
        )
        self.assertEqual(
            json.loads(self.sql(f"select public.f21_grants_v1('{academy}')", 'user_fresh_g'))['items'], []
        )

        # Grant training visibility (development stays off) with idempotent op
        op = str(uuid.uuid4())
        res = json.loads(
            self.sql(f"select public.g3_set_visibility_v1('{academy}','{op}','{link}',true,false)", 'user_owner')
        )
        self.assertEqual(res, {'link_id': link, 'training_enabled': True, 'development_enabled': False})
        # Replay exact op returns same receipt
        self.assertEqual(
            json.loads(
                self.sql(f"select public.g3_set_visibility_v1('{academy}','{op}','{link}',true,false)", 'user_owner')
            ),
            res,
        )
        # Reusing op with changed payload conflicts
        self.sql(
            f"select public.g3_set_visibility_v1('{academy}','{op}','{link}',false,true)", 'user_owner', ok=False
        )

        # Owner list reflects granted flags
        owner_list = json.loads(self.sql(f"select public.g3_owner_list_v1('{academy}','{child}')", 'user_owner'))['items']
        matched = [row for row in owner_list if row.get('link_id') == link][0]
        self.assertTrue(matched['training_enabled'])
        self.assertFalse(matched['development_enabled'])

        # Training link now visible; billing payer grant STILL absent
        self.assertEqual(
            len(json.loads(self.sql(f"select public.b11_links_v1('{academy}')", 'user_fresh_g'))['items']), 1
        )
        self.assertEqual(
            json.loads(self.sql(f"select public.f21_grants_v1('{academy}')", 'user_fresh_g'))['items'], []
        )

        # Ending the Guardian link immediately revokes g3_links, b11_links & f21_grants
        self.sql(
            f"select public.g3_command_v1('{academy}','{uuid.uuid4()}','end','{invitation}',null,null,null,2,'Audit end')",
            'user_owner',
        )
        self.assertEqual(
            json.loads(self.sql(f"select public.g3_links_v1('{academy}')", 'user_fresh_g'))['items'], []
        )
        self.assertEqual(
            json.loads(self.sql(f"select public.b11_links_v1('{academy}')", 'user_fresh_g'))['items'], []
        )
        self.assertEqual(
            json.loads(self.sql(f"select public.f21_grants_v1('{academy}')", 'user_fresh_g'))['items'], []
        )

    def test_05_qr_billing_hold_and_archive_history_preservation(self):
        academy, branch, program, staff, child, _, event, link, _ = self.family()
        self.retime(event, "clock_timestamp()-interval '10 minutes'", "clock_timestamp()+interval '50 minutes'")
        # Issue QR card
        code = 'aos:qr:1:' + uuid.uuid4().hex + uuid.uuid4().hex[:11]
        self.sql(
            f"select public.q13_card_change_v1('{academy}','{child}','issue',0,'{code}','{uuid.uuid4()}')",
            'user_owner',
        )
        # Enable guardian payer & assign program billing for this month
        self.sql(
            f"select public.f21_command_v1('{academy}','{child}','{link}','{uuid.uuid4()}','grant','{{\"enabled\":true}}')",
            'user_owner',
        )
        day = self.sql(f"select day from academy.publication_events where id='{event}'")
        month_start = day[:8] + '01'
        plan = json.loads(
            self.sql(
                f"select public.b21_program_v1('{academy}','save',{literal(json.dumps({'op': str(uuid.uuid4()), 'name': 'Audit Hold Plan', 'amount': 100000, 'policy': {'basis': 'flat', 'first': 'days', 'included': 12, 'rate': 0, 'effective': None, 'next': None}}))})",
                'user_owner',
            )
        )['id']
        quote = json.loads(
            self.sql(
                f"select public.b21_program_v1('{academy}','preview',{literal(json.dumps({'player': child, 'plan': plan, 'program': program['id'], 'start': month_start, 'payer': 'guardian'}))})",
                'user_owner',
            )
        )
        self.sql(
            f"select public.b21_program_v1('{academy}','issue',{literal(json.dumps({'op': str(uuid.uuid4()), 'player': child, 'plan': plan, 'program': program['id'], 'start': month_start, 'payer': 'guardian', 'quote': quote}))})",
            'user_owner',
        )

        # Unpaid program bill causes QR capture to fail atomically with PB001
        hold_sql = (
            "\\set VERBOSITY verbose\nbegin;"
            + self.caller('user_trainer', '/rpc/q13_capture_v1')
            + f"select public.q13_capture_v1('{academy}','{branch}',array['{event}'::uuid],'{code}',null,'{uuid.uuid4()}');commit;"
        )
        hold_res = subprocess.run(self.base, input=hold_sql, text=True, capture_output=True)
        self.assertNotEqual(hold_res.returncode, 0, 'Expected PB001 hold on unpaid program bill')
        self.assertIn('PB001', hold_res.stderr)
        self.assertEqual(self.sql(f"select count(*) from academy.attendance_marks where player_id='{child}'"), '0')

        # Settle bill via owner family receipt -> QR capture succeeds once
        bill_id = self.sql(f"select id from academy.billing_entries where link='{link}' and kind='bill' limit 1")
        amount = int(self.sql(f"select amount from academy.billing_entries where id='{bill_id}'"))
        today = self.sql("select current_date::text")
        self.sql(
            f"select public.f21_command_v1('{academy}','{child}','{link}','{uuid.uuid4()}','receipt',"
            f"{literal(json.dumps({'received': today, 'method': 'cash', 'reference': 'AUDIT-1', 'amount': amount, 'allocations': [{'bill': bill_id, 'amount': amount}]}))})",
            'user_owner',
        )
        scan = json.loads(
            self.sql(
                f"select public.q13_capture_v1('{academy}','{branch}',array['{event}'::uuid],'{code}',null,'{uuid.uuid4()}')",
                'user_trainer',
            )
        )
        self.assertEqual(scan['status'], 'present')
        self.assertFalse(scan['already'])

        # Future commitment blocks archive
        blocked = json.loads(
            self.sql(f"select public.i2_set_player_archived_v1('{academy}','{child}','{uuid.uuid4()}',1,true)", 'user_owner')
        )
        self.assertTrue(blocked.get('commitments'))

        # End all sessions (disposable test clock only) -> archive succeeds, restore keeps ID + history + billing
        self.sql(
            "set session_replication_role='replica'; "
            f"update academy.training_dates set starts_at=now()-interval '2 hours', ends_at=now()-interval '1 hour' where program_id='{program['id']}'; "
            f"update academy.publication_events set starts_at=now()-interval '2 hours', ends_at=now()-interval '1 hour' where program_id='{program['id']}'; "
            "set session_replication_role='origin';"
        )
        archived = json.loads(
            self.sql(f"select public.i2_set_player_archived_v1('{academy}','{child}','{uuid.uuid4()}',1,true)", 'user_owner')
        )
        self.assertTrue(archived['archived'])
        # Roster trigger blocks adding archived player
        self.sql(
            f"insert into academy.date_rosters values('{academy}','{program['id']}','{day}','{child}')", ok=False
        )
        restored = json.loads(
            self.sql(f"select public.i2_set_player_archived_v1('{academy}','{child}','{uuid.uuid4()}',2,false)", 'user_owner')
        )
        self.assertFalse(restored['archived'])
        self.assertEqual(restored['player_id'], child)
        self.assertEqual(self.sql(f"select count(*) from academy.attendance_marks where player_id='{child}'"), '1')
        self.assertEqual(self.sql(f"select count(*) from academy.billing_entries where player='{child}' and kind='receipt'"), '1')


class PlayersUpgradePreservationAudit(ExperienceBoundary):
    """Rehearse upgrading a representative pre-lifecycle/pre-billing academy snapshot."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        try:
            for filename in (
                '20261103165604_owner_register_download_contract.sql',
                '20261104002448_owner_register_original_dispatch.sql',
            ):
                cls.sql((ROOT / 'supabase/migrations' / filename).read_text())
            dispatch['scope']['apply_bound'](cls())
            cls.sql((ROOT / 'supabase/migrations/20261105003702_owner_workspace_transfer_contract.sql').read_text())
        except Exception:
            super().tearDownClass()
            raise

    def test_upgrade_preserves_existing_records(self):
        academy, branch, program, _, child, _, event, link, _ = self.family()
        invitation = self.sql(f"select invitation_id from academy.guardian_links where id='{link}'")
        self.retime(event, "clock_timestamp()-interval '10 minutes'", "clock_timestamp()+interval '50 minutes'")
        self.sql(f"select public.a10_mark_v1('{academy}','{event}','{child}','present',0,null,clock_timestamp(),'{uuid.uuid4()}')", 'user_trainer')
        before_marks = self.sql(f"select count(*) from academy.attendance_marks where player_id='{child}'")
        before_links = self.sql(f"select count(*) from academy.guardian_links where id='{link}'")

        # Apply all Players + Billing migrations forward
        for suffix in (
            'player_alternate_name',
            'player_academy_member_number',
            'player_private_profile_details',
            'player_private_photo',
            'player_name_correction',
            'player_profile_and_lifecycle',
            'ex21_family_billing',
        ):
            path, = (ROOT / 'supabase/migrations').glob(f'*_{suffix}.sql')
            self.sql(path.read_text())
        for path in sorted((ROOT / 'supabase/migrations').glob('2026122*.sql')):
            if path.name.startswith((
                '20261221180000_', '20261224093000_', '2026122516', '2026122517',
                '2026122518', '2026122611', '2026122612', '2026122714', '202612280045',
            )):
                self.sql(path.read_text())

        # Verify preserved records & member-number backfill
        profile = json.loads(self.sql(f"select public.i2_profile_v1('{academy}','{child}')", 'user_owner'))
        self.assertEqual(profile['id'], child)
        self.assertEqual(profile['academy_member_number'], '1')
        self.assertFalse(profile['archived'])
        self.assertEqual(self.sql(f"select count(*) from academy.attendance_marks where player_id='{child}'"), before_marks)
        self.assertEqual(self.sql(f"select count(*) from academy.guardian_links where id='{link}' and state='active'"), before_links)
        self.assertEqual(self.sql(f"select count(*) from academy.guardian_invitations where id='{invitation}' and state='accepted'"), '1')


if __name__ == '__main__':
    suite = unittest.TestSuite([
        PlayersIndependentDbAudit('test_01_pinned_staging_manifest_integrity'),
        PlayersIndependentDbAudit('test_02_rls_and_table_revocation'),
        PlayersIndependentDbAudit('test_03_cross_academy_role_and_field_privacy'),
        PlayersIndependentDbAudit('test_04_guardian_visibility_separation_idempotency_and_revoke'),
        PlayersIndependentDbAudit('test_05_qr_billing_hold_and_archive_history_preservation'),
        PlayersUpgradePreservationAudit('test_upgrade_preserves_existing_records'),
    ])
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    sys.exit(not result.wasSuccessful())
