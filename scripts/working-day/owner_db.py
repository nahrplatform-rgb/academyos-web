"""Fictional Owner working-day database and signed RPC transport fixture."""
import datetime
import json
import re
import runpy
import subprocess
import sys
import uuid
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
module = runpy.run_path(str(ROOT / 'scripts/experience-projections/test_boundary.py'))
Boundary = module['ExperienceBoundary']
PublicationBoundary = runpy.run_path(str(ROOT / 'scripts/publication/test_boundary.py'))['PublicationBoundary']
TrainerBoundary = runpy.run_path(str(ROOT / 'scripts/trainers/test_boundary.py'))['TrainerBoundary']
dispatch = runpy.run_path(str(ROOT / 'scripts/offline-register/dispatch_bridge.py'))
literal = dispatch['literal']
ROUTES = {
    'x15_owner_home_v1', 'x15_owner_calendar_v1', 'x16_owner_current_calendar_v1',
    'p5_dates_v1', 'q6_read_v1', 'x20_register_download_v1', 'x20_register_dispatch_v1',
    'x19_owner_register_key_v1', 'x23_owner_register_key_v2', 'a10_roster_v1', 'a10_history_v1', 'a10_register_v1',
    'c12_list_v1', 'c12_context_v1', 'c12_detail_v1', 'c12_decide_v1', 'c12_operation_v1',
    'e14_context_v1', 'e14_queue_v1', 'e14_detail_v1', 'e14_command_v1', 'e14_operation_v1',
    'p5_read_v1', 'p5_list_v1', 'q6_review_v2', 'q6_save_v2', 'q6_operation_v1', 'm1_context_v1',
    's8_owner_dates_v1', 's8_jobs_v1', 's8_read_v1', 's8_create_v1',
    's8_change_v1', 's8_operation_v1', 's8_roster_v1', 'r7_list_v1', 'r7_read_v1', 'r7_create_v1', 'r7_change_v1', 'r7_operation_v1', 'q6_candidates_v1',
}


BILLING_ROUTES = {'b21_manage_subscription_v1','b21_freeze_subscription_v1','q13_card_v1','g3_owner_list_v1','b21_program_v1','b21_save_plan_v1','b21_assign_subscription_v1','b21_desk_context_v1','b21_set_self_pay_v1','b21_direct_entry_v2','b21_direct_operation_v1',
                  'b21_guardian_proofs_v1','b21_submit_proof_v1','b21_review_proof_v1','f21_players_v1','f21_payers_v1','f21_grants_v1','f21_preview_v1',
                  'b21_direct_report_v1','f21_command_v1','f21_operation_v1','f21_statement_v1',
                  'f21_generation_preview_v1','f21_generation_read_v1',
                  'f21_generation_start_v1','f21_generation_process_v1'}
BILLING_ROUTES |= {'g3_command_v1', 'g3_invitation_v1', 'g3_operation_v1', 'g3_set_visibility_v1', 'i2_archived_people_v1', 'i2_candidates_v1', 'i2_correct_player_names_v1', 'i2_find_member_v1', 'i2_operation_v1', 'i2_people_v1', 'i2_private_photo_v1', 'i2_private_profile_v2', 'i2_profile_v1', 'i2_register_v1', 'i2_register_v2', 'i2_save_private_photo_v1', 'i2_save_private_profile_v2', 'i2_set_player_archived_v1', 'p5_create_v1', 'p5_preview_v1', 'p5_step_v1', 'q13_capture_v1', 'q13_card_change_v1', 'q13_context_v1', 'q13_operation_v1', 'q13_resolve_v1', 'q13_sessions_v1', 'q6_candidates_v1'}
COMMERCE_ROUTES = {'x_appearance_get_v1','x_appearance_save_v1','x30_commercial_audit', 'x23_context_v1', 'x23_command_v1', 'x23_operation_v1',
                   'x30_demo_context', 'x30_plan_change_context', 'x30_benefit_migration_context', 'x30_plan_change_v1',
                   'x30_benefit_migration_v1', 'x30_demo_lifecycle_v1', 'x30_create_demo',
                   'x30_use_invitation', 'x30_prepare_demo_delivery', 'x30_set_demo_delivery',
                   'x30_commercial_completion_context', 'x30_commercial_completion_v1',
                   'm1_context_v1', 'm1_platform_list_v1', 'm1_setup_v1', 'm1_operation_v1',
                   'm1_create_v1', 'm1_save_setup_v1', 'm1_manage_invitation_v1', 'm1_invitation_v1',
                   'p5_preview_v1', 'p5_create_v1', 'p5_operation_v1'}
COMPENSATION_ROUTES = {'c22_context_v1', 'c22_period_context_v1', 'c22_payslip_v1', 'c22_staff_context_v1', 'c22_staff_command_v1',
                       'c22_command_v1', 'c22_operation_v1', 'x15_trainer_home_v1', 'q13_context_v1', 'q13_sessions_v1'}
SUPPORT_ROUTES = {'support_list_tickets_v1', 'support_list_messages_v1', 'support_create_ticket_v1',
                  'support_reply_v1', 'support_resolve_v1', 'support_reopen_v1', 'support_operation_v1'}

FAMILY_ROUTES = {
    'p5_preview_v1','p5_create_v1','p5_step_v1','p5_waitlist_list_v1',
    'r7_list_v1',
    'a10_operation_v1', 'i2_people_v1', 'i2_candidates_v1', 'i2_profile_v1', 'i2_register_v1', 'i2_operation_v1',
    'g3_command_v1', 'g3_invitation_v1', 'g3_operation_v1',
    'x15_trainer_home_v1', 'x15_trainer_calendar_v1', 'x15_guardian_home_v1',
    'x15_guardian_calendar_v1', 'g3_links_v1', 'b11_links_v1', 'b11_schedule_v1',
    'b11_detail_v1', 'e14_links_v1', 'e14_family_list_v1', 'e14_family_detail_v1',
    'e14_sessions_v1', 'e14_roster_v1', 'e14_history_v1', 'c12_submit_v1', 'c12_history_v1',
}

PEOPLE_ROUTES = {'i2_people_v1', 'i2_candidates_v1', 'i2_profile_v1', 'i2_register_v1', 'i2_operation_v1'}


def family_day(test):
    # Keep billing on its historical event. C2 starts with a registered child
    # and one private dated plan. Only the Owner browser activates the session.
    zones = ('Africa/Cairo', 'Pacific/Kiritimati', 'America/Adak')
    now = datetime.datetime.now(datetime.timezone.utc)
    local = min((now.astimezone(ZoneInfo(z)) for z in zones), key=lambda t: abs(t.hour - 12))
    zone, day = local.tzinfo.key, local.date().isoformat()
    if '--billing' in sys.argv:
        academy, branch, _, staff, child, _, event, link, _ = test.family()
        scope = {'event': event}
    else:
        academy, branch = test.academy()
        test.sql(f"update academy.academies set timezone={literal(zone)} where id={literal(academy)}")
        staff, _ = test.staff(academy, branch)
        child = test.person(academy, branch)
        _, invite, token, _, _ = test.guardian_command(academy, p=child)
        link = json.loads(test.guardian_recipient(invite, token, 'accept', str(uuid.uuid4())))['link_id']
        test.sql(f"insert into academy.guardian_training_access values('{link}',true)")
        program = test.ready(academy, {
            'name': 'Synthetic program', 'from': day, 'to': day,
            'rules': [{'day': (local.weekday() + 1) % 7, 'start': '22:30', 'end': '23:30'}],
        })
        assert json.loads(test.plan(academy, program, day=day, capacity=3, trainer=staff, add=[child]))['version'] == 1
        scope = {'program': program['id'], 'invite': invite}
    sibling = test.person(academy, branch, 'Fictional second child')
    _, invitation, token, _, _ = test.guardian_command(academy, p=sibling)
    sibling_link = json.loads(test.guardian_recipient(invitation, token, 'accept', str(uuid.uuid4())))['link_id']
    test.sql(f"insert into academy.guardian_training_access values('{sibling_link}',true);"
             f"insert into academy.development_access values('{link}',true),('{sibling_link}',true)")
    if '--billing' in sys.argv:
        test.sql(f"update academy.academies set timezone='{zone}' where id='{academy}'")
        test.sql(f"begin;delete from academy.publication_heads where event_id='{event}';"
                 f"update academy.publication_events set projection=jsonb_set(projection,'{{timezone}}',to_jsonb('{zone}'::text)) where id='{event}';"
                 f"insert into academy.publication_heads select academy_id,program_id,day,id from academy.publication_events where id='{event}';commit")
        test.retime(event, "clock_timestamp()-interval '45 minutes'", "clock_timestamp()-interval '15 minutes'")
        assert test.mark(academy, event, child)['version'] == 1
        scope['sibling'] = sibling
    duplicate = test.person(academy, branch, 'Fictional player outside the assignment')
    return dict(academy=academy, branch=branch, child=child, link=link, siblingLink=sibling_link, **scope,
                unrostered=duplicate, day=day, staff=staff)


def swimming(t, family, later=False, draft=False, program=None):
    a,x,staff=family['academy'],family['child'],family['staff']
    def uid(): return str(uuid.uuid4())
    first='2027-12-01' if later else '2027-07-01'
    last=first[:8]+'31'
    weekdays=[3,4,5] if later else [4,5,6]
    mask='{'+','.join(map(str,weekdays))+'}'
    d=t.definition()
    d.update(name='Winter swim' if later else 'Swimming',rules=[dict(day=n,start='18:00',end='19:00') for n in weekdays])
    d['from']=first
    d['to']=last
    p=dict(id=str(uuid.UUID(program))) if program else t.ready(a,d)
    dates=json.loads(t.sql(f"select json_agg(local_date order by local_date)from academy.training_dates where program_id='{p['id']}'"))
    assert len(dates)==15,dates
    if draft or not program:
        for day in dates:assert json.loads(t.plan(a,p,day=day,capacity=3,trainer=staff,add=[] if draft else [x]))['version']==1
    if draft:return dict(program=p['id'],dates=dates)
    if not program:
        j=json.loads(t.sql(f"select public.s8_create_v1('{a}','{p['id']}','{uid()}','publish','{first}','{last}','{mask}')",'user_owner'))
        out=t.mutate(a,t.prepare_pub(a,j),'activate');assert out.get('state')=='committed',out
    events=json.loads(t.sql(f"select json_agg(event_id order by day desc) from academy.publication_heads where program_id='{p['id']}'"))
    assert len(events)==15
    for e in events:assert json.loads(t.sql(f"select public.s8_roster_v1('{a}','{e}')",'user_trainer'))['players'][0]['id']==x
    return dict(program=p['id'],event=events[0],events=events,dates=dates)


def compensation_day(test):
    academy, branch = test.academy()
    trainer, _ = test.staff(academy, branch)
    email = 'cover-fixture@example.invalid'
    _, invite, token, _, _ = TrainerBoundary.command(test, academy, branch, email=email, name='Fictional scheduled trainer')
    TrainerBoundary.recipient(test, invite, token, 'accept', str(uuid.uuid4()), subject='user_other_trainer', email=email)
    other = test.sql(f"select staff_id from academy.trainer_invitations where id={literal(invite)}")
    test.sql("insert into academy.identities(clerk_subject) values('user_manager') on conflict do nothing;"
             "insert into academy.memberships(identity_id,academy_id,role,status) "
             f"select id,{literal(academy)},'manager','active' from academy.identities where clerk_subject='user_manager'")
    program = test.ready(academy, {'name': 'Fictional compensation program', 'from': '2026-11-15', 'to': '2026-11-21',
                                   'rules': [{'day': n, 'start': '17:00', 'end': '18:00'} for n in range(7)]})
    p, a, b, job = map(literal, (program['id'], academy, branch, uuid.uuid4()))
    test.sql(f"insert into academy.publication_jobs(id,academy_id,program_id,actor,kind,first_date,last_date,weekdays,state) "
             f"values({job},{a},{p},'user_owner','publish','2026-11-15','2026-11-21','{{0,1,2,3,4,5,6}}','committed')")
    # Historical publication fixtures use the actual stored instants. The normal program editor
    # currently creates same-day slots; the overnight boundary here exercises the compensation reader.
    slots = [('overnight', '15', '2026-11-15 23:30+02', '2026-11-16 00:30+02', trainer, False),
             ('cancelled', '17', '2026-11-17 17:00+02', '2026-11-17 18:00+02', trainer, True),
             ('short', '18', '2026-11-18 17:00+02', '2026-11-18 17:45+02', trainer, False),
             ('substitute', '20', '2026-11-20 17:00+02', '2026-11-20 18:00+02', other, False),
             ('absent', '21', '2026-11-21 17:00+02', '2026-11-21 18:00+02', trainer, False)]
    events = {}
    for key, number, starts, ends, assigned, cancelled in slots:
        day = f'2026-11-{number}'
        event = str(uuid.uuid4())
        d, e, s, finish, t = map(literal, (day, event, starts, ends, assigned))
        published = 'false' if cancelled else 'true'
        test.sql(f"update academy.training_dates set starts_at={s},ends_at={finish},canceled=not {published} "
                 f"where program_id={p} and local_date={d};"
                 f"insert into academy.date_plans(academy_id,program_id,local_date,branch_id,capacity,trainer_id,starts_at,ends_at) "
                 f"values({a},{p},{d},{b},10,{t},{s},{finish});"
                 f"insert into academy.publication_events(id,academy_id,program_id,day,job_id,published,plan_version,trainer_id,branch_id,capacity,roster_count,starts_at,ends_at,projection) "
                 f"values({e},{a},{p},{d},{job},{published},1,{t},{b},10,0,{s},{finish},"
                 "'{\"name\":\"Fictional compensation program\",\"timezone\":\"Africa/Cairo\"}');"
                 f"insert into academy.publication_heads values({a},{p},{d},{e})")
        events[key] = {'id': event, 'day': day}
    return dict(academy=academy, branch=branch, trainer=trainer, other=other, events=events)


def seed(test, multi_scope=False):
    now = datetime.datetime.now(datetime.timezone.utc)
    # Keep today's session publishable before retiming the disposable register.
    zones = ('Africa/Cairo', 'Pacific/Kiritimati', 'America/Adak')
    local_times = [now.astimezone(ZoneInfo(zone)) for zone in zones]
    local = min(local_times, key=lambda time: abs(time.hour - 12))
    first = local.date()
    last = first + datetime.timedelta(days=39)
    academy, branch = test.academy()
    test.sql(f'update academy.academies set timezone={literal(local.tzinfo.key)} where id={literal(academy)}')
    other, _ = test.academy('user_other_owner')
    program = test.ready(academy, {
        'name': 'Fictional working-day program', 'from': str(first), 'to': str(last),
        'rules': [{'day': n, 'start': '22:30', 'end': '23:30'} for n in range(7)],
    })
    program_id = literal(program['id'])
    dates = json.loads(test.sql(
        f"select json_agg(local_date order by local_date) from academy.training_dates where program_id={program_id}"))
    assert len(dates) == 40
    test.sql("insert into academy.players(academy_id,branch_id,display_name,normalized_name) "
             f"select {literal(academy)},{literal(branch)},'لاعب خيالي للاختبار في الأكاديمية '||n,"
             "'synthetic owner working day '||n from generate_series(1,18)n")
    players = json.loads(test.sql(f"select json_agg(id order by id) from academy.players where academy_id={literal(academy)}"))
    staff, _ = test.staff(academy, branch)
    for day in dates[:2]:
        plan = json.loads(test.plan(academy, program, capacity=18, trainer=staff, add=players, day=day))
        assert plan['version'] == 1
    job = json.loads(test.sql(f"select public.s8_create_v1({literal(academy)},{program_id},"
                              f"{literal(uuid.uuid4())},'publish',{literal(dates[0])},{literal(dates[1])},"
                              "'{0,1,2,3,4,5,6}')", 'user_owner'))
    assert test.mutate(academy, test.prepare_pub(academy, job), 'activate')['state'] == 'committed'
    events = json.loads(test.sql(
        f"select json_agg(json_build_object('event',event_id,'day',day) order by day) "
        f"from academy.publication_heads where academy_id={literal(academy)}"))
    assert len(events) == 2
    # The Arabic deadline scenario uses an independent academy's registered slot.
    second, second_branch, second_event, _, _ = dispatch['Boundary'].pair(test)
    test.sql("insert into academy.players(academy_id,branch_id,display_name,normalized_name) "
             f"select {literal(second)},{literal(second_branch)},'لاعب خيالي '||n,'second fictional '||n "
             "from generate_series(1,16)n")
    test.sql(f"insert into academy.publication_rosters select {literal(second_event)},id,display_name "
             f"from academy.players p where p.academy_id={literal(second)} and not exists "
             f"(select 1 from academy.publication_rosters r where r.event_id={literal(second_event)} and r.player_id=p.id);"
             f"update academy.publication_events set roster_count=18,capacity=18 where id={literal(second_event)}")
    same_academy_event = {**events[1], 'academy': academy}
    events = [{**events[0], 'academy': academy}, {'event': second_event, 'academy': second}]
    for event in events + ([same_academy_event] if multi_scope else []):
        # Disposable timing setup. Canonical dispatch still uses the real server clock.
        test.retime(event['event'], 'clock_timestamp()')
    return dict(academy=academy, otherAcademy=other, program=program['id'],
                dates=len(dates), events=events, players=len(players), sameAcademyEvent=same_academy_event)


def support_fixture(test, first, second):
    """One synthetic identity in two academies, plus a same-academy peer and an outsider."""
    test.sql("insert into academy.identities(clerk_subject) values('user_multi'),('user_support_peer') on conflict do nothing;")
    for academy in (first, second):
        test.sql(f"insert into academy.memberships(identity_id,academy_id,role,status) "
                 f"select i.id,{literal(academy)},'manager','active' from academy.identities i "
                 f"where i.clerk_subject='user_multi' and not exists (select 1 from academy.memberships m "
                 f"where m.identity_id=i.id and m.academy_id={literal(academy)})")
    test.sql(f"insert into academy.memberships(identity_id,academy_id,role,status) "
             f"select i.id,{literal(first)},'manager','active' from academy.identities i "
             f"where i.clerk_subject='user_support_peer' and not exists (select 1 from academy.memberships m "
             f"where m.identity_id=i.id and m.academy_id={literal(first)})")
    return dict(multi='user_multi', peer='user_support_peer', outsider='user_platform',
                academies=[first, second])


def rpc(test, command):
    name = command['name']
    assert name in ROUTES or ('--family-day' in sys.argv and name in FAMILY_ROUTES) or ('--players' in sys.argv and name in PEOPLE_ROUTES) or ('--billing' in sys.argv and name in BILLING_ROUTES) or ('--compensation' in sys.argv and name in COMPENSATION_ROUTES) or ('--commerce' in sys.argv and name in COMMERCE_ROUTES) or ('--support' in sys.argv and name in SUPPORT_ROUTES)
    args = []
    for key, value in command['args'].items():
        assert re.fullmatch(r'[a-z0-9_]+', key)
        if name == 's8_create_v1' and key == 'weekdays':
            assert all(isinstance(day, int) and 0 <= day <= 6 for day in value)
            encoded = literal('{' + ','.join(map(str, value)) + '}') + '::integer[]'
        elif (name in ('q6_review_v2', 'q6_save_v2', 'r7_change_v1') and key in ('add_ids', 'remove_ids')) or (name in ('q13_resolve_v1', 'q13_capture_v1') and key == 'events'):
            encoded = literal('{' + ','.join(str(uuid.UUID(item)) for item in value) + '}') + '::uuid[]'
        else:
            encoded = 'null' if value is None else literal(json.dumps(value)) + '::jsonb' if isinstance(value, (dict, list)) else literal(value)
        args.append(f'{key}=>{encoded}')
    claims = json.dumps(dict(iss='https://immune-grizzly-7875.clerk.accounts.dev',
                             sub=command['subject'], role='authenticated'))
    headers = json.dumps({'x-academyos-gateway': command['proof']})
    query = ("\\set VERBOSITY verbose\nbegin;set local role authenticated;"
             f"set local request.jwt.claims={literal(claims)};"
             f"set local request.path='/rpc/{name}';set local request.method='POST';"
             f"set local request.headers={literal(headers)};select public.{name}({','.join(args)});commit;")
    result = subprocess.run(test.base, input=query, text=True, capture_output=True)
    if result.returncode:
        match = re.search(r'ERROR:\s+([A-Z0-9]{5}):', result.stderr)
        return {'error': match.group(1) if match else 'XX000'}
    if name == 'x_appearance_get_v1' and not result.stdout.strip():
        return {'data': None}
    return {'data': json.loads(result.stdout.strip())}


if __name__ == '__main__':
    Boundary.setUpClass()
    try:
        for filename in ('20261103165604_owner_register_download_contract.sql',
                         '20261104002448_owner_register_original_dispatch.sql'):
            Boundary.sql((ROOT / 'supabase/migrations' / filename).read_text())
        test = Boundary()
        dispatch['scope']['apply_bound'](test)
        if any(flag in sys.argv for flag in ('--billing', '--compensation', '--commerce')):
            Boundary.sql((ROOT / 'supabase/migrations/20261105003702_owner_workspace_transfer_contract.sql').read_text())
            for suffix in ('player_alternate_name','player_academy_member_number','player_private_profile_details',
                           'player_private_photo','player_name_correction','player_profile_and_lifecycle',
                           'ex21_family_billing'):
                path, = (ROOT / 'supabase/migrations').glob(f'*_{suffix}.sql')
                Boundary.sql(path.read_text())
            if '--billing' in sys.argv:
                generation, = (ROOT / 'supabase/migrations').glob('*_ex21_family_bill_generation.sql')
                Boundary.sql(generation.read_text())
                migrations = ROOT / 'supabase/migrations'
                Boundary.sql((migrations / '20261224093000_guardian_visibility_grants.sql').read_text())
                Boundary.sql((migrations / '20261225150000_staff_and_programs_editability.sql').read_text())
                for path in sorted(migrations.glob('*_wave1*.sql')):
                    Boundary.sql(path.read_text())
                for suffix in ('stabilization_aging', 'r1_direct_entry_recovery', 'r1_session_pack_attendance', 'r1_payment_proof_recovery',
                               'stabilization_direct_report','r1_subscription_recovery','player_program_billing'):
                    path, = migrations.glob(f'*_{suffix}.sql')
                    Boundary.sql(path.read_text())
        if '--compensation' in sys.argv or '--commerce' in sys.argv:
            migration, = (ROOT / 'supabase/migrations').glob('*_ex22_trainer_compensation.sql')
            Boundary.sql(migration.read_text())
            periods, = (ROOT / 'supabase/migrations').glob('*_ex22_trainer_pay_periods.sql')
            Boundary.sql(periods.read_text())
        if '--commerce' in sys.argv:
            migration, = (ROOT / 'supabase/migrations').glob('*_ex23_platform_commerce.sql')
            Boundary.sql(migration.read_text())
            ex30, = (ROOT / 'supabase/migrations').glob('*_ex30_versioned_monthly_offer.sql')
            Boundary.sql(ex30.read_text())
            for filename in ('20261203120000_ex30_benefit_migrations.sql',
                             '20261128120000_ex30_demo_foundation.sql',
                             '20261128140000_ex30_demo_gateway_paths.sql',
                             '20261130120000_ex30_demo_rpcs.sql',
                             '20261130150000_ex30_demo_invitation_safety.sql',
                             '20261204120000_ex30_demo_delivery.sql',
                             '20261204121000_ex30_demo_delivery_gateway.sql',
                             '20261205120000_ex30_plan_changes_demo_workspace.sql',
                             '20261206120000_ex30_functional_commercial_completion.sql',
                             '20261206130000_ex30_synthetic_demo_preview.sql',
                             '20261218120000_apex_user_appearance_preferences.sql'):
                Boundary.sql((ROOT / 'supabase/migrations' / filename).read_text())
        if '--support' in sys.argv:
            migration, = (ROOT / 'supabase/migrations').glob('*_ex24_communications_support.sql')
            Boundary.sql(migration.read_text())
        data = seed(test, '--multi-scope' in sys.argv)
        if '--players' in sys.argv:
            # The owner-day route uses these generated labels in the real
            # prefix search, so keep the disposable index in sync with them.
            test.sql(f"update academy.players set normalized_name=academy.i2_normalize(display_name) "
                     f"where academy_id={literal(data['academy'])}")
        if '--support' in sys.argv:
            data['support'] = support_fixture(test, data['academy'], data['otherAcademy'])
        if '--commerce' in sys.argv:
            data['commerceAcademies'] = [data['academy'], data['otherAcademy']]
        if '--family-day' in sys.argv:
            data['familyDays'] = [family_day(test), family_day(test)]
        if '--compensation' in sys.argv:
            data['compensationDays'] = [compensation_day(test), compensation_day(test)]
            data['compensationWeekly'] = [compensation_day(test), compensation_day(test)]
        print(json.dumps({'ready': data}), flush=True)
        for line in sys.stdin:
            command = json.loads(line)
            if command['action'] == 'close':
                break
            try:
                if command['action'] == 'commerce_program_quota' and '--commerce' in sys.argv:
                    academy = str(uuid.UUID(command['academy']))
                    owner_subject = command.get('subject', 'user_owner')
                    limit = int(command.get('limit', 2))
                    assert limit in (2, 3)
                    before = int(test.sql(f"select count(*) from academy.training_programs where academy_id={literal(academy)}"))
                    definition = {'name': 'Quota approval probe '+uuid.uuid4().hex[:8],
                                  'from': '2026-11-01', 'to': '2027-01-31',
                                  'rules': [{'day': 0, 'start': '17:00', 'end': '18:00'}]}
                    allowed = 0
                    while before + allowed < limit:
                        created = json.loads(test.command(academy, definition={**definition, 'name': definition['name']+str(allowed)}, subject=owner_subject))
                        assert created.get('id'), created
                        allowed += 1
                    blocked = False
                    try:
                        test.command(academy, definition={**definition, 'name': definition['name']+'blocked'}, subject=owner_subject)
                    except AssertionError as error:
                        if 'Program plan limit reached' not in str(error):
                            raise
                        blocked = True
                    total = int(test.sql(f"select count(*) from academy.training_programs where academy_id={literal(academy)}"))
                    value = {'before': before, 'created': allowed, 'limitBlocked': blocked, 'total': total, 'limit': limit}
                elif command['action'] == 'commerce_registration_probe' and '--commerce' in sys.argv:
                    academy = str(uuid.UUID(command['academy']))
                    owner_subject = command.get('subject', 'user_owner')
                    branch = test.sql(f"select branch_id from academy.initial_setup where academy_id={literal(academy)}")
                    before = int(test.sql(f"select count(*) from academy.players where academy_id={literal(academy)}"))
                    registration_error = None
                    try:
                        test.person(academy, branch, 'Restored registration '+uuid.uuid4().hex[:8], subject=owner_subject)
                        allowed = True
                    except AssertionError as error:
                        allowed = False
                        registration_error = str(error)[:450]
                    total = int(test.sql(f"select count(*) from academy.players where academy_id={literal(academy)}"))
                    value = {'allowed': allowed, 'before': before, 'total': total, 'error':registration_error}
                elif command['action'] == 'commerce_restriction_checks' and '--commerce' in sys.argv:
                    academy = str(uuid.UUID(command['academy']))
                    branch = test.sql(f"select branch_id from academy.initial_setup where academy_id={literal(academy)}")
                    owner_subject = command.get('subject', 'user_owner')
                    players_before = int(test.sql(f"select count(*) from academy.players where academy_id={literal(academy)}"))
                    registration_blocked = False
                    try:
                        test.person(academy, branch, 'Restricted registration '+uuid.uuid4().hex[:8], subject=owner_subject)
                    except AssertionError as error:
                        if 'Academy subscription restricts new work' not in str(error):
                            raise
                        registration_blocked = True
                    source_value = test.sql(f"select id from academy.publication_events where academy_id={literal(academy)} order by day limit 1")
                    before_publications = int(test.sql(f"select count(*) from academy.publication_events where academy_id={literal(academy)}"))
                    publication_blocked = None
                    attendance_readable = True
                    if source_value:
                        source = literal(source_value)
                        try:
                            test.sql(
                                "insert into academy.publication_events select (jsonb_populate_record(null::academy.publication_events, "
                                "to_jsonb(e)||jsonb_build_object('id',gen_random_uuid(),'job_id',gen_random_uuid(),'day',e.day+100,"
                                "'published',true,'starts_at',e.starts_at+interval '100 days','ends_at',e.ends_at+interval '100 days'))).* "
                                f"from academy.publication_events e where e.id={source}")
                        except AssertionError as error:
                            if 'Academy subscription restricts new work' not in str(error):
                                raise
                            publication_blocked = True
                        event = data['events'][0]['event']
                        attendance_readable = bool(test.roster(academy, event, who='user_trainer').get('players'))
                    else:
                        calendar = json.loads(test.sql(f"select public.x15_owner_calendar_v1('{academy}','2026-11-29'::date,'2026-11-29'::date)", owner_subject))
                        assert calendar.get('items') == [], calendar
                    after_publications = int(test.sql(f"select count(*) from academy.publication_events where academy_id={literal(academy)}"))
                    value = {'registrationBlocked': registration_blocked, 'publicationBlocked': publication_blocked,
                             'publishedRowsBefore': before_publications, 'publishedRowsAfter': after_publications,
                             'existingAttendanceReadable': attendance_readable,
                             'playersBefore': players_before,
                             'playersAfter': int(test.sql(f"select count(*) from academy.players where academy_id={literal(academy)}"))}
                elif command['action'] == 'commerce_enable_prepaid' and '--commerce' in sys.argv:
                    for filename in ('20261129120000_ex30_multi_academy.sql',
                                     '20261207120000_ex30_manual_prepaid_launch.sql',
                                     '20261208120000_ex30_prepaid_history_documents.sql',
                                     '20261209120000_ex30_owner_settings_and_demo_reactivation.sql',
                                     '20261210120000_ex30_platform_owner_overview.sql',
                                     '20261210121000_ex30_versioned_catalog_administration.sql',
                                     '20261211120000_ex30_capacity_limits_and_audit.sql',
                                     '20261212120000_ex30_credits_refunds_finance_retention.sql',
                                     '20261221153000_apex_platform_portfolio_values.sql'):
                        test.sql((ROOT / 'supabase/migrations' / filename).read_text())
                    value = True
                elif command['action'] == 'commerce_seed_attention' and '--commerce' in sys.argv:
                    # Deterministic rendered-summary precondition. The records are
                    # synthetic fixture data and are discarded with this database.
                    academy = str(uuid.UUID(command.get('academy', data['academy'])))
                    today = datetime.date.fromisoformat(test.sql(
                        f"select academy.x23_local_day({literal(academy)})"))
                    plan = test.sql('select id from academy.platform_plan_versions order by version,id limit 1')
                    if not plan:
                        plan = str(uuid.uuid4())
                        test.sql("insert into academy.platform_plan_versions(id,version,price,trial_days,program_limit,storage_limit_bytes,created_by) "
                                 f"values({literal(plan)},1,100000,14,3,5000000000,'user_platform')")
                    subscription, invoice, claim = (str(uuid.uuid4()) for _ in range(3))
                    trial_start = today - datetime.timedelta(days=30)
                    trial_end = today - datetime.timedelta(days=16)
                    period_start = trial_end + datetime.timedelta(days=1)
                    period_end = today + datetime.timedelta(days=15)
                    due = today - datetime.timedelta(days=1)
                    grace_end = today + datetime.timedelta(days=6)
                    name = 'Fictional attention academy'
                    test.sql(f"update academy.academies set name={literal(name)} where id={literal(academy)};"
                             "insert into academy.platform_subscriptions(id,academy_id,plan_id,trial_start,trial_end,period_start,period_end,due_on,grace_end,created_by) "
                             f"values({literal(subscription)},{literal(academy)},{literal(plan)},{literal(trial_start)},{literal(trial_end)},"
                             f"{literal(period_start)},{literal(period_end)},{literal(due)},{literal(grace_end)},'user_platform');"
                             "insert into academy.platform_invoices(id,academy_id,subscription_id,amount,issued_on,due_on,period_start,period_end,created_by) "
                             f"values({literal(invoice)},{literal(academy)},{literal(subscription)},100000,{literal(period_start)},"
                             f"{literal(due)},{literal(period_start)},{literal(period_end)},'user_platform');")
                    if not command.get('noClaim'):
                        test.sql("insert into academy.platform_claims(id,academy_id,invoice_id,amount,reference,state,version,submitted_on,submitted_by) "
                                 f"values({literal(claim)},{literal(academy)},{literal(invoice)},100000,'Synthetic fixture reference','pending',1,{literal(today)},'user_owner')")
                    value = {'academy': academy, 'name': name, 'invoice': invoice, 'claim': claim,
                             'amount': 100000, 'due': due.isoformat(), 'submitted': today.isoformat()}
                elif command['action'] == 'commerce_seed_historical_claim' and '--commerce' in sys.argv:
                    academy = literal(uuid.UUID(command['academy']))
                    invoice = literal(uuid.UUID(command['invoice']))
                    value = test.sql(
                        "insert into academy.platform_claims(academy_id,invoice_id,amount,reference,state,version,submitted_on,submitted_by) "
                        f"select academy_id,id,amount,'Synthetic historical transfer','pending',1,academy.x23_local_day(academy_id),'user_owner' "
                        f"from academy.platform_invoices where academy_id={academy} and id={invoice} returning id")
                    assert value
                elif command['action'] == 'commerce_seed_covered' and '--commerce' in sys.argv:
                    # A separate active-coverage row keeps the portfolio comparison
                    # distinct from the due invoice and pending-claim attention row.
                    academy = str(uuid.UUID(command.get('academy', data['otherAcademy'])))
                    today = datetime.date.fromisoformat(test.sql(
                        f"select academy.x23_local_day({literal(academy)})"))
                    plan = test.sql('select id from academy.platform_plan_versions order by version,id limit 1')
                    assert plan, 'the commerce fixture must supply a published fictional plan'
                    subscription, invoice = (str(uuid.uuid4()) for _ in range(2))
                    trial_start = today - datetime.timedelta(days=30)
                    trial_end = today - datetime.timedelta(days=16)
                    period_start = trial_end + datetime.timedelta(days=1)
                    period_end = today + datetime.timedelta(days=15)
                    grace_end = period_end + datetime.timedelta(days=7)
                    name = 'Fictional covered academy'
                    test.sql(f"update academy.academies set name={literal(name)} where id={literal(academy)};"
                             "insert into academy.platform_subscriptions(id,academy_id,plan_id,trial_start,trial_end,period_start,period_end,due_on,grace_end,created_by) "
                             f"values({literal(subscription)},{literal(academy)},{literal(plan)},{literal(trial_start)},{literal(trial_end)},"
                             f"{literal(period_start)},{literal(period_end)},{literal(period_end)},{literal(grace_end)},'user_platform');"
                             "insert into academy.platform_invoices(id,academy_id,subscription_id,amount,issued_on,due_on,period_start,period_end,created_by) "
                             f"values({literal(invoice)},{literal(academy)},{literal(subscription)},200000,{literal(period_start)},"
                             f"{literal(period_end)},{literal(period_start)},{literal(period_end)},'user_platform')")
                    value = {'academy': academy, 'name': name, 'invoice': invoice,
                             'periodStart': period_start.isoformat(), 'periodEnd': period_end.isoformat(),
                             'due': period_end.isoformat(), 'amount': 200000}
                elif command['action'] == 'commerce_seed_audit' and '--commerce' in sys.argv:
                    # Two synthetic commercial events prove selected-academy audit filtering.
                    academy = str(uuid.UUID(command['academy']))
                    other = str(uuid.UUID(command['otherAcademy']))
                    selected_op, other_op = (str(uuid.uuid4()) for _ in range(2))
                    test.sql("insert into academy.audit_events(actor,academy_id,action,operation_id) values "
                             f"('user_platform',{literal(academy)},'platform_commerce.issue',{literal(selected_op)}),"
                             f"('user_platform',{literal(other)},'platform_commerce.catalog_publish',{literal(other_op)})")
                    value = True
                elif command['action'] == 'commerce_clock' and '--commerce' in sys.argv:
                    day = datetime.date.fromisoformat(command['day'])
                    academy = literal(uuid.UUID(command['academy']))
                    zone = test.sql(f"select timezone from academy.academies where id={academy}")
                    noon = datetime.datetime.combine(day, datetime.time(12), ZoneInfo(zone))
                    test.sql("create or replace function academy.x23_now() returns timestamptz language sql stable "
                             f"as $$ select {literal(noon.isoformat())}::timestamptz $$")
                    value = True
                elif command['action'] == 'apex_shared_event' and '--family-day' in sys.argv and '--commerce' in sys.argv:
                    # Disposable join for Phase 11.7: attach one current event and
                    # athlete to the academy created through the real admission route.
                    academy_id = str(uuid.UUID(command['academy']))
                    child_id = str(uuid.UUID(command['child']))
                    academy = literal(academy_id)
                    branch = json.loads(test.sql(f"select public.i2_people_v1({academy})", 'user_owner'))['branch_id']
                    zones = ('Africa/Cairo', 'Pacific/Kiritimati', 'America/Adak')
                    now = datetime.datetime.now(datetime.timezone.utc)
                    zone = min(zones, key=lambda item: abs(now.astimezone(ZoneInfo(item)).hour - 12))
                    local = now.astimezone(ZoneInfo(zone))
                    test.sql(f"update academy.academies set timezone={literal(zone)} where id={academy}")
                    day = local.date().isoformat()
                    postgres_weekday = (local.weekday() + 1) % 7
                    staff, _ = test.staff(academy_id, branch)
                    program = test.ready(academy_id, {
                        'name': 'Fictional shared Apex session', 'from': day, 'to': day,
                        'rules': [{'day': postgres_weekday, 'start': '22:30', 'end': '23:30'}],
                    })
                    assert json.loads(test.plan(academy_id, program, capacity=3, trainer=staff,
                                                add=[child_id], day=day))['version'] == 1
                    job = json.loads(test.sql(
                        f"select public.s8_create_v1({academy},{literal(program['id'])},{literal(str(uuid.uuid4()))},"
                        f"'publish',{literal(day)},{literal(day)},'{{{postgres_weekday}}}')", 'user_owner'))
                    job = test.prepare_pub(academy_id, job)
                    activation = test.mutate(academy_id, job, 'activate')
                    assert activation.get('state') == 'committed', activation
                    event = test.schedule(academy_id, first=day, subject='user_trainer')['items'][0]['id']
                    test.retime(event, "clock_timestamp()-interval '45 minutes'",
                                "clock_timestamp()-interval '15 minutes'")
                    assert test.mark(academy_id, event, child_id)['version'] == 1
                    value = {'academy': academy_id, 'branch': branch, 'child': child_id,
                             'program': program['id'], 'staff': staff, 'event': event, 'day': day}
                elif command['action'] == 'commerce_audit' and '--commerce' in sys.argv:
                    academy = literal(uuid.UUID(command['academy']))
                    value = json.loads(test.sql(
                        "select json_build_object('settlements',(select count(*) from academy.platform_settlements "
                        f"where academy_id={academy}),'approvals',(select count(*) from academy.audit_events "
                        f"where academy_id={academy} and action='platform_commerce.review'))"))
                elif command['action'] == 'compensation_arrival_stage' and '--compensation' in sys.argv:
                    # Only these seeded fictional events and the disposable clock can be changed.
                    day = data['compensationDays'][0]
                    stage = command['stage']
                    assert stage in ('arrival', 'complete', 'later', 'cancel')
                    if stage == 'cancel':
                        event = literal(day['events']['substitute']['id'])
                        test.sql("set session_replication_role='replica'; update academy.training_dates d set canceled=true "
                                 f"from academy.publication_events e where e.id={event} and d.program_id=e.program_id and d.local_date=e.day; "
                                 "set session_replication_role='origin'")
                    if stage == 'arrival':
                        for i, key in enumerate(('overnight', 'short', 'absent', 'substitute')):
                            start = '2026-11-15 ' + ('17:00','18:00','19:00','22:00')[i] + '+02'
                            event = literal(day['events'][key]['id'])
                            test.sql(f"set session_replication_role='replica'; update academy.publication_events set starts_at={literal(start)},"
                                     f"ends_at={literal(start)}::timestamptz+interval '1 hour',trainer_id={literal(day['trainer'])} where id={event};"
                                     "update academy.training_dates d set starts_at=e.starts_at,ends_at=e.ends_at "
                                     f"from academy.publication_events e where e.id={event} and d.program_id=e.program_id and d.local_date=e.day; set session_replication_role='origin'")
                    stamp = {'arrival': '16:55', 'complete': '20:05', 'later': '22:05', 'cancel': '23:05'}[stage]
                    test.sql("create or replace function academy.c22_clock() returns timestamptz "
                             "language sql stable security invoker set search_path='' as "
                             f"$$select '2026-11-15 {stamp}+02'::timestamptz$$")
                    value = True
                elif command['action'] == 'compensation_audit' and '--compensation' in sys.argv:
                    academy = literal(uuid.UUID(command['academy']))
                    operation = literal(uuid.UUID(command['operation']))
                    value = json.loads(test.sql(
                        "select json_build_object('lines',(select count(*) from academy.compensation_lines where academy_id=" + academy + "),"
                        "'payouts',(select count(*) from academy.compensation_payouts where academy_id=" + academy + "),"
                        "'operations',(select count(*) from academy.compensation_operations where id=" + operation + "),"
                        "'audits',(select count(*) from academy.audit_events where academy_id=" + academy + " and operation_id=" + operation + "))"))
                elif command['action'] == 'compensation_end_trainer' and '--compensation' in sys.argv:
                    academy = literal(uuid.UUID(command['academy']))
                    test.sql("update academy.memberships m set status='suspended' from academy.identities i "
                             f"where i.id=m.identity_id and i.clerk_subject='user_trainer' and m.academy_id={academy} and m.role='trainer'")
                    value = True
                elif command['action'] == 'swimming' and '--billing' in sys.argv:
                    value = swimming(test,data['familyDays'][command['index']],command.get('later',False),command.get('draft',False),command.get('program'))
                elif command['action'] == 'swim_mark' and '--billing' in sys.argv:
                    family=data['familyDays'][command['index']]
                    event=str(uuid.UUID(command['event']))
                    test.retime(event)
                    try:
                        value=test.mark(family['academy'],event,family['child'])
                    except AssertionError as failure:
                        if 'Training on hold' not in str(failure): raise
                        value='Training on hold'
                elif command['action'] == 'billing_audit' and '--billing' in sys.argv:
                    link = literal(uuid.UUID(command['link']))
                    academy = literal(uuid.UUID(command['academy']))
                    value = json.loads(test.sql(
                        "select json_build_object('entries',coalesce((select json_agg(json_build_object('id',id,'kind',kind,'amount',amount,'bill',bill,'source',source) order by seq) from academy.billing_entries where link=" + link + "),'[]'::json),'proofAudits',(select count(*) from academy.audit_events where action='billing.payment_proof_approved' and academy_id=" + academy + "),'receiptAudits',(select count(*) from academy.audit_events where action='billing.receipt' and academy_id=" + academy + "))"))
                elif command['action'] == 'family_link_access' and '--family-day' in sys.argv:
                    link_id = str(uuid.UUID(command['link']))
                    exists = test.sql(f"select count(*) from academy.guardian_links where id={literal(link_id)}")
                    assert exists == '1', 'Only an accepted fixture Guardian link may receive opt-in rows'
                    test.sql("insert into academy.guardian_training_access(link_id,enabled) values(" +
                             f"{literal(link_id)},true) on conflict(link_id) do update set enabled=true; "
                             "insert into academy.development_access(link_id,enabled) values(" +
                             f"{literal(link_id)},true) on conflict(link_id) do update set enabled=true")
                    value = True
                elif command['action'] in ('family_attendance_window', 'family_end_link') and '--family-day' in sys.argv:
                    family = data['familyDays'][command['index']]
                    if command['action'] == 'family_attendance_window':
                        # Only a committed head in the seeded one-day program can be retimed.
                        event = test.sql("select event_id from academy.publication_heads where "
                                         f"academy_id={literal(family['academy'])} and program_id={literal(family['program'])} "
                                         f"and day={literal(family['day'])}")
                        assert event == command['event'] and not family.get('event')
                        test.retime(event, "clock_timestamp()-interval '45 minutes'", "clock_timestamp()-interval '15 minutes'")
                        family['event'] = event
                    else:
                        test.guardian_command(family['academy'], 'end', family['invite'], version=2, reason='Synthetic day ended')
                    value = True
                elif command['action'] == 'family_day_audit' and '--family-day' in sys.argv:
                    assessment = literal(uuid.UUID(command['assessment']))
                    value = json.loads(test.sql(
                        "select json_build_object('publications',"
                        f"(select count(*) from academy.development_publications where assessment_id={assessment}),"
                        "'submissions',"
                        f"(select count(*) from academy.development_submissions where assessment_id={assessment}),"
                        "'currentPublication',"
                        f"(select publication_id from academy.development_assessments where id={assessment}))"))
                elif command['action'] == 'guard_seed':
                    academy = data['academy']
                    program = data['program']
                    first = test.sql(f"select min(day) from academy.publication_heads where program_id={literal(program)}")
                    last = test.sql(f"select min(local_date) from academy.training_dates where program_id={literal(program)} and local_date>{literal(first)}::date+1")
                    trainer = test.sql(f"select trainer_id from academy.publication_events where program_id={literal(program)} limit 1")
                    player = test.sql(f"select id from academy.players where academy_id={literal(academy)} limit 1")
                    for offset in (3,4):
                        day = str(datetime.date.fromisoformat(first) + datetime.timedelta(days=offset))
                        result = json.loads(test.plan(academy,{'id':program},capacity=18,trainer=trainer,add=[player],day=day))
                        assert result.get('version') == 1, result
                    value = {'program':program,'first':str(datetime.date.fromisoformat(last)+datetime.timedelta(days=1)),'last':str(datetime.date.fromisoformat(first)+datetime.timedelta(days=1))}
                elif command['action'] in ('dated_plan_fixture', 'second_academy_fixture'):
                    if command['action'] == 'second_academy_fixture':
                        academy, _ = test.academy()
                        test.sql(f"update academy.academies set name='Fictional second academy' where id={literal(academy)}")
                        name = 'Fictional second academy session'
                    else:
                        academy = command['academy']
                        name = 'Fictional dated-plan check'
                    day = test.sql(f"select (now() at time zone timezone)::date from academy.academies where id={literal(academy)}")
                    program = test.ready(academy, {
                        'name': name, 'from': day, 'to': day,
                        'rules': [{'day': (datetime.date.fromisoformat(day).weekday() + 1) % 7,
                                   'start': '22:45', 'end': '23:45'}],
                    })
                    value = {'academy': academy, 'program': program['id'], 'day': day}
                elif command['action'] == 'dated_plan_counts':
                    academy = literal(command['academy'])
                    value = json.loads(test.sql(
                        f"select json_build_object('operations',(select count(*) from academy.planning_operations where academy_id={academy}),"
                        f"'audits',(select count(*) from academy.audit_events where academy_id={academy} and action='planning.save'))"))
                elif command['action'] == 'dated_plan_owner':
                    academy = literal(command['academy'])
                    subject = command['subject']
                    assert subject in ('user_owner', 'user_other_owner')
                    owner = literal(subject)
                    value = test.sql(
                        "begin;"
                        f"update academy.memberships set status='suspended' where academy_id={academy} and role='owner' and status='active';"
                        f"insert into academy.memberships(identity_id,academy_id,role,status) "
                        f"select id,{academy},'owner','active' from academy.identities where clerk_subject={owner} "
                        "on conflict (identity_id,academy_id,role) do update set status='active';"
                        "commit;"
                        "select i.clerk_subject from academy.memberships m join academy.identities i on i.id=m.identity_id "
                        f"where m.academy_id={academy} and m.role='owner' and m.status='active';")
                elif command['action'] == 'queue_fixture':
                    academy, branch, event, _, _ = dispatch['Boundary'].pair(test)
                    test.sql("insert into academy.players(academy_id,branch_id,display_name,normalized_name) "
                             f"select {literal(academy)},{literal(branch)},'Synthetic queue player '||n,"
                             "'synthetic queue player '||n from generate_series(1,16)n")
                    test.sql("insert into academy.publication_rosters "
                             f"select {literal(event)},id,display_name from academy.players p "
                             f"where academy_id={literal(academy)} and not exists "
                             "(select 1 from academy.publication_rosters r "
                             f"where r.event_id={literal(event)} and r.player_id=p.id);"
                             f"update academy.publication_events set roster_count=18,capacity=18 where id={literal(event)}")
                    test.retime(event)
                    value = {'academy': academy, 'event': event}
                elif command['action'] == 'review_fixture':
                    kind = command['kind']
                    if kind == 'correction':
                        academy, _, _, _, _, player, _, event = test.attendance_fixture()
                        assert test.mark(academy, event, player)['version'] == 1
                        item = test.request(academy, event, player)['request']
                    elif kind == 'development':
                        academy, _, _, _, player, event, _ = test.development_fixture()
                        item = test.cmd(academy, event, player)['id']
                    else:
                        raise ValueError('Unknown review fixture')
                    value = {'academy': academy, 'event': event, 'player': player, 'id': item}
                elif command['action'] == 'publication_fixture':
                    academy, _, program, *_ = PublicationBoundary.fixture(test)
                    job = PublicationBoundary.pub(test, academy, program)
                    if command['state'] == 'ready':
                        job = PublicationBoundary.prepare_pub(test, academy, job)
                    assert job['state'] == command['state']
                    value = {'academy': academy, 'program': program['id'], 'job': job['job']}
                elif command['action'] == 'retime_live_event':
                    event = str(uuid.UUID(command['event']))
                    mode = command.get('mode', 'live')
                    if mode == 'live':
                        start_sql, end_sql = "clock_timestamp()-interval '10 minutes'", "clock_timestamp()+interval '50 minutes'"
                    elif mode == 'future':
                        start_sql, end_sql = "clock_timestamp()+interval '60 minutes'", "clock_timestamp()+interval '120 minutes'"
                    elif mode == 'ended':
                        start_sql, end_sql = "clock_timestamp()-interval '120 minutes'", "clock_timestamp()-interval '60 minutes'"
                    else:
                        raise ValueError('Unknown retime mode')
                    # Test-only clock adjustment: bypass session/attendance immutability triggers so we can test post-attendance archive/future gates.
                    test.sql(
                        "begin;"
                        "set local session_replication_role='replica';"
                        f"update academy.publication_events set starts_at={start_sql},ends_at={end_sql} where id={literal(event)};"
                        f"update academy.training_dates d set starts_at=e.starts_at,ends_at=e.ends_at from academy.publication_events e where e.id={literal(event)} and d.program_id=e.program_id and d.local_date=e.day;"
                        "commit;"
                    )
                    local_day = test.sql(
                        f"select (e.starts_at at time zone a.timezone)::date::text "
                        f"from academy.publication_events e join academy.academies a on a.id=e.academy_id "
                        f"where e.id={literal(event)}"
                    )
                    value = {'event': event, 'mode': mode, 'day': local_day}
                elif command['action'] == 'expire_guardian_invitation':
                    inv = str(uuid.UUID(command['invitation']))
                    test.sql(f"update academy.guardian_invitations set expires_at=now()-interval '1 minute' where id={literal(inv)}")
                    value = {'invitation': inv, 'expired': True}
                elif command['action'] == 'players_db_snapshot':
                    academy = literal(str(uuid.UUID(command['academy'])))
                    player = literal(str(uuid.UUID(command['player'])))
                    value = json.loads(test.sql(f"""
                        select jsonb_build_object(
                          'player', (select to_jsonb(p) - 'normalized_name' from academy.players p where p.academy_id={academy} and p.id={player}),
                          'private_details', (select jsonb_build_object('version', d.version, 'legacy_id', d.legacy_id, 'school_name', d.school_name, 'date_of_birth', d.date_of_birth, 'primary_phone', d.primary_phone, 'emergency_name', d.emergency_name, 'emergency_phone', d.emergency_phone, 'has_national_id', d.national_id is not null) from academy.player_private_details d where d.academy_id={academy} and d.player_id={player}),
                          'private_photo', (select jsonb_build_object('version', ph.version, 'bytes', octet_length(ph.image)) from academy.player_private_photos ph where ph.player_id={player}),
                          'guardian_invitations', coalesce((select jsonb_agg(jsonb_build_object('id', gi.id, 'state', gi.state, 'version', gi.version, 'link_state', gl.state, 'training_enabled', coalesce(ta.enabled, false), 'development_enabled', coalesce(da.enabled, false)) order by gi.created_at) from academy.guardian_invitations gi left join academy.guardian_links gl on gl.invitation_id=gi.id left join academy.guardian_training_access ta on ta.link_id=gl.id left join academy.development_access da on da.link_id=gl.id where gi.academy_id={academy} and gi.player_id={player}), '[]'::jsonb),
                          'qr_card_head', (select jsonb_build_object('version', h.version, 'active', c.revoked_at is null) from academy.qr_card_heads h join academy.qr_cards c on c.id=h.card_id where h.academy_id={academy} and h.player_id={player}),
                          'attendance_marks', (select count(*) from academy.attendance_marks m where m.academy_id={academy} and m.player_id={player}),
                          'attendance_history', (select count(*) from academy.attendance_history h where h.academy_id={academy} and h.player_id={player}),
                          'subscriptions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'status', s.status, 'payer_kind', s.payer_kind, 'amount_minor', s.amount_minor, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'due', case when s.program_quote is not null then academy.program_due(s) else null end) order by s.starts_on, s.id) from academy.player_subscriptions s where s.academy_id={academy} and s.player_id={player}), '[]'::jsonb),
                          'billing_entries', coalesce((select jsonb_agg(jsonb_build_object('kind', be.kind, 'amount', be.amount) order by be.seq) from academy.billing_entries be where be.academy_id={academy} and be.player={player}), '[]'::jsonb),
                          'direct_entries', coalesce((select jsonb_agg(jsonb_build_object('kind', de.kind, 'amount_minor', de.amount_minor) order by de.created_at) from academy.player_direct_entries de where de.academy_id={academy} and de.player_id={player}), '[]'::jsonb),
                          'people_operations', (select count(*) from academy.people_operations po where po.academy_id={academy})
                        )
                    """))
                elif command['action'] == 'qr_live_session':
                    academy = command['academy']
                    staff = command['staff']
                    players = command['players']
                    zone = test.sql(f"select timezone from academy.academies where id={literal(academy)}")
                    day = test.sql(f"select (now() at time zone {literal(zone)})::date")
                    weekday = (datetime.date.fromisoformat(day).weekday() + 1) % 7
                    program = test.ready(academy, {
                        'name': command.get('name', 'Live QR Training'),
                        'from': day, 'to': day,
                        'rules': [{'day': weekday, 'start': command.get('start', '21:00'), 'end': command.get('end', '22:00')}],
                    })
                    plan_out = json.loads(test.plan(academy, program, day=day, capacity=max(5, len(players)), trainer=staff, add=players))
                    if 'version' not in plan_out:
                        raise ValueError(f"plan_out={plan_out} day={day} weekday={weekday}")
                    assert plan_out['version'] == 1
                    job = json.loads(test.sql(
                        f"select public.s8_create_v1({literal(academy)},{literal(program['id'])},{literal(str(uuid.uuid4()))},"
                        f"'publish',{literal(day)},{literal(day)},'{{{weekday}}}')", 'user_owner'))
                    out = test.mutate(academy, test.prepare_pub(academy, job), 'activate')
                    assert out.get('state') == 'committed', out
                    event = test.sql(f"select event_id from academy.publication_heads where program_id={literal(program['id'])} and day={literal(day)}")
                    test.retime(event, "clock_timestamp()", "clock_timestamp()+interval '60 minutes'")
                    value = {'program': program['id'], 'event': event, 'day': day}
                elif command['action'] == 'future_fixture':
                    # Disposable fixture only: exercise a download before its window.
                    academy, _, event, _, _ = dispatch['Boundary'].pair(test)
                    test.retime(event,"clock_timestamp()+interval '60 seconds'",
                                "clock_timestamp()+interval '3660 seconds'")
                    value = {'academy': academy, 'event': event}
                else:
                    value = rpc(test, command) if command['action'] == 'rpc' else dispatch['execute'](test, command)
                print(json.dumps({'id': command['id'], 'value': value}), flush=True)
            except Exception as error:
                print(json.dumps({'id': command['id'], 'error': f"{type(error).__name__}:{command['action']}:{error}"}),
                      flush=True)
    finally:
        Boundary.tearDownClass()
