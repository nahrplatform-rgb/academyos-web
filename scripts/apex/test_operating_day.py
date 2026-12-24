"""Apex C2 on one fictional player and publication in disposable PostgreSQL 17.

The boundary fixture applies its local migration set through the experience reads.
This is one database journey. The Next working-day checks cover separate UI legs.
"""
import json
from pathlib import Path
import runpy
import unittest
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
experience = runpy.run_path(str(ROOT / 'scripts/experience-projections/test_boundary.py'))
trainers = runpy.run_path(str(ROOT / 'scripts/trainers/test_boundary.py'))


class OperatingDay(unittest.TestCase):
    def test_one_player_one_publication(self):
        boundary = experience['ExperienceBoundary']
        boundary.setUpClass()
        self.addCleanup(boundary.tearDownClass)
        db = boundary()
        academy, branch = db.academy()
        player = db.person(academy, branch)
        directory = json.loads(db.sql(f"select public.i2_people_v1('{academy}')", 'user_owner'))
        self.assertEqual([row['id'] for row in directory['items']], [player])
        trainer, _ = db.staff(academy, branch)
        # A second active Trainer in this same academy has no assignment.
        other = trainers['TrainerBoundary']
        email = 'other-coach@example.invalid'
        _, invite, token, _, _ = other.command(db, academy, branch, email=email, name='Second Trainer')
        other.recipient(db, invite, token, 'accept', str(uuid4()), subject='user_other_trainer', email=email)
        _, invite, token, _, _ = db.guardian_command(academy, p=player)
        link = json.loads(db.guardian_recipient(invite, token, 'accept', str(uuid4())))['link_id']
        db.sql(f"insert into academy.guardian_training_access values('{link}',true)")

        day = '2099-11-01'
        definition = db.definition()
        definition.update({'from': day, 'to': day})
        program = db.ready(academy, definition)
        plan = dict(day=day, capacity=3, trainer=trainer, add=[player])
        self.assertTrue(json.loads(db.plan(academy, program, review=True, **plan))['reviewed'])
        db.plan(academy, program, **plan)
        saved = json.loads(db.planning_read(academy, program, day=day))
        self.assertEqual([row['id'] for row in saved['players']], [player])
        db.sql(f"select public.q6_read_v1('{academy}','{program}','{day}',null)",
               'user_other_trainer', ok=False)
        db.sql(f"select public.q6_read_v1('{academy}','{program}','{day}',null)",
               'user_guardian', ok=False)
        self.assertTrue(saved['trainer']['eligible'])
        self.assertEqual(db.calendar(academy)['items'][0]['state'], 'draft')
        prepared = db.prepare_pub(academy, db.pub(academy, program, first=day, last=day))
        self.assertEqual(db.schedule(academy)['items'], [])
        self.assertEqual(db.calendar(academy, 'guardian', 'user_guardian', link=link)['items'], [])
        print('PASS directory and dated roster share the player, private preparation hidden')

        activation = str(uuid4())
        outcome = db.mutate(academy, prepared, 'activate', activation)
        self.assertEqual(outcome['state'], 'committed')
        self.assertEqual(db.mutate(academy, prepared, 'activate', activation), outcome)
        assigned = db.schedule(academy)['items']
        self.assertEqual(len(assigned), 1)
        event = assigned[0]['id']
        self.assertEqual(db.schedule(academy, subject='user_other_trainer')['items'], [])
        snapshot = json.loads(db.sql(f"select public.s8_roster_v1('{academy}','{event}')", 'user_trainer'))
        self.assertEqual([row['id'] for row in snapshot['players']], [player])
        self.assertTrue(db.calendar(academy,'trainer','user_trainer')['items'][0]['published'])
        print('PASS activation replay, assigned Trainer roster, other Trainer excluded')

        # Advance the test event into the open marking window using the established
        # fixture helper. Keep the publication and player identities unchanged.
        db.retime(event)
        db.roster(academy, event, who='user_other_trainer', ok=False)
        db.mark(academy, event, player, who='user_other_trainer', ok=False)
        def family():
            return db.family_read(academy, link, day, event=event)['item']
        self.assertIsNone(family()['status'])
        original = str(uuid4())
        # Simulate an unknown result at the database caller. Before replaying
        # anything, resolve the original with the RPC used by /api/attendance.
        db.mark(academy, event, player, op=original)
        reconcile = f"select public.a10_operation_v1('{academy}','{event}','{original}')"
        db.sql(reconcile, 'user_other_trainer', ok=False)
        mark = json.loads(db.sql(reconcile, 'user_trainer'))
        self.assertEqual(mark, {'event': event, 'player': player, 'version': 1, 'status': 'present'})
        self.assertEqual(db.mark(academy, event, player, op=original), mark)
        self.assertEqual(db.mark(academy, event, player, op=original, status='absent')['error'], 'conflict')
        self.assertEqual(db.sql(f"select count(*) from academy.audit_events where academy_id='{academy}' "
                                f"and operation_id='{original}' and action='attendance.record'"), '1')
        self.assertEqual(len(db.history(academy, event, player)['items']), 1)
        self.assertEqual(family()['status'], 'present')
        request = db.request(academy, event, player)['request']
        db.decide(academy, event, request, who='user_trainer', ok=False)
        self.assertEqual(family()['status'], 'present')
        decision = str(uuid4())
        approved = db.decide(academy, event, request, op=decision)
        self.assertEqual(db.decide(academy, event, request, op=decision), approved)
        self.assertEqual([r['status'] for r in db.history(academy, event, player)['items']], ['absent', 'present'])
        corrected = family()
        self.assertEqual(corrected['status'], 'absent')
        self.assertTrue(corrected['corrected'])
        self.assertEqual(json.loads(db.sql(reconcile, 'user_trainer')), mark)
        self.assertEqual(family()['status'], 'absent')
        print('PASS receipt recovery before replay and after correction, one audit, changed replay refused')
        for field in ('reason', 'history', 'actor', 'players', 'capacity'):
            self.assertNotIn(field, corrected)
        for private in ('Synthetic request', 'Synthetic decision', trainer, 'user_trainer', 'user_owner'):
            self.assertNotIn(private, json.dumps(corrected))
        db.guardian_command(academy, 'end', invite, version=2, reason='Synthetic day ended')
        db.family_read(academy, link, day, event=event, ok=False)
        print('PASS unmarked, present once, independent correction, family privacy and link termination')


if __name__ == '__main__':
    unittest.main()
