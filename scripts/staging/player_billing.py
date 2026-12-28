"""Pinned integrated Players release. No remote writes outside the guarded workflow."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile

from apply_capacity_migration import ROOT, connect_env, psql

RELEASE = json.loads(Path(__file__).with_suffix('.json').read_text())
DIGEST = """(select encode(extensions.digest(string_agg(version, ',' order by version collate "C"),'sha256'),'hex')
              from supabase_migrations.schema_migrations)"""
# The hosted wave migrations used different timestamps and split two scripts.
# Check the actual recorded SQL as well as the full version set before and after.
ALIASES = f"""if (select encode(extensions.digest(string_agg(
    version || ':' || encode(extensions.digest(array_to_string(statements,chr(10)),'sha256'),'hex'),
    ',' order by version collate "C"),'sha256'),'hex')
    from supabase_migrations.schema_migrations
    where version between '20261225125450' and '20261226004048')
    is distinct from '{RELEASE["hosted_aliases_sha256"]}'
    then raise exception 'Hosted migration contents changed'; end if;"""
BASE = f"""do $$ begin
 {ALIASES}
 if (select encode(extensions.digest(prosrc,'sha256'),'hex') from pg_proc
     where oid='academy.x30_platform_overview()'::regprocedure)
     is distinct from '5dac65d2521dfacb8e076de2b9a94d4108fab6871ceddf8ec2a56fe86d2b8b60'
 or (select encode(extensions.digest(prosrc,'sha256'),'hex') from pg_proc
     where oid='academy.x15_calendar(uuid,text,uuid,date,date,timestamptz,uuid,date)'::regprocedure)
     is distinct from '7dc1c11c19b9389b9dca5190340e20b5f8b4e62ceeae6a27f450fd2ca03782c4'
 then raise exception 'Unexpected calendar or portfolio definition'; end if;
 if {DIGEST} is distinct from '{RELEASE["before"]}' then raise exception 'Unexpected staging ledger'; end if;
end $$;"""
CHECK = f"""do $$
declare rpc text; target regprocedure;
begin
 {ALIASES}
 foreach target in array array['academy.x30_platform_overview()'::regprocedure,
    'academy.x15_calendar(uuid,text,uuid,date,date,timestamptz,uuid,date)'::regprocedure] loop
    if has_function_privilege('anon',target,'EXECUTE')
       or has_function_privilege('authenticated',target,'EXECUTE')
       or (select prosecdef from pg_proc where oid=target)
    then raise exception 'Internal read access mismatch %',target; end if;
 end loop;
 if (select encode(extensions.digest(prosrc,'sha256'),'hex') from pg_proc
     where oid='academy.x30_platform_overview()'::regprocedure)
     is distinct from '556e5bfdb9a4b12138e24810fe269b933bf979b31ef6becb97651129edb98367'
 or (select encode(extensions.digest(prosrc,'sha256'),'hex') from pg_proc
     where oid='academy.x15_calendar(uuid,text,uuid,date,date,timestamptz,uuid,date)'::regprocedure)
     is distinct from 'fcfb2e47b977057c0cdaa4b6881ce21ae938b2b8389577aea332700078a2798e'
 then raise exception 'Missing integrated read projections'; end if;
 if {DIGEST} is distinct from '{RELEASE["after"]}' then raise exception 'Unexpected final ledger'; end if;
 if (select count(*) from pg_class where relnamespace='academy'::regnamespace and relkind='r'
   and relname in ('billing_generation_runs','billing_generation_operations','billing_generation_items',
     'direct_entry_operations','session_pack_attendance_history','subscription_operations')
   and relrowsecurity and not has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE')
   and not has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE')) <> 6
 then raise exception 'Billing table access mismatch'; end if;
 foreach rpc in array array['b21_program_v1','b21_desk_context_v1','b21_manage_subscription_v1',
   'b21_assign_subscription_v1','b21_freeze_subscription_v1','b21_direct_entry_v2','b21_direct_operation_v1',
   'b21_submit_proof_v1','b21_review_proof_v1','b21_direct_report_v1','b21_guardian_proofs_v1',
   'f21_generation_start_v1','f21_generation_read_v1','f21_generation_preview_v1','f21_generation_process_v1',
   'b21_save_plan_v1','b21_save_offer_v1','b21_set_self_pay_v1','b21_bulk_renew_due_v1',
   'b21_direct_entry_v1','g3_set_visibility_v1'] loop
   select oid::regprocedure into strict target from pg_proc where pronamespace='public'::regnamespace and proname=rpc;
   if has_function_privilege('anon',target,'EXECUTE') or not has_function_privilege('authenticated',target,'EXECUTE')
     or strpos(pg_get_functiondef('academy.verified_subject()'::regprocedure),rpc)=0
   then raise exception 'Signed billing route mismatch %',rpc; end if;
 end loop;
 target := 'public.b21_save_payment_settings_v1(uuid,uuid,text,text,text,text,integer)'::regprocedure;
 if has_function_privilege('anon',target,'EXECUTE') or not has_function_privilege('authenticated',target,'EXECUTE')
   or strpos(pg_get_functiondef('academy.verified_subject()'::regprocedure),'b21_save_payment_settings_v1')=0
 then raise exception 'Payment settings access mismatch'; end if;
 if strpos(pg_get_functiondef('public.b21_desk_context_v1(uuid)'::regprocedure),'program_due')=0
    or strpos(pg_get_functiondef('academy.b21_on_attendance_present()'::regprocedure),'program_quote')=0
 then raise exception 'Missing program billing integration'; end if;
end $$;"""


def files():
    paths = []
    for entry in RELEASE['migrations']:
        name = entry['file']
        if not re.fullmatch(r'[0-9]{14}_[a-z0-9_]+\.sql', name):
            raise ValueError('Invalid migration name')
        path = ROOT / 'supabase/migrations' / name
        if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != entry['sha256']:
            raise ValueError('Migration differs from rehearsal: ' + name)
        paths.append(path)
    if len({path.name[:14] for path in paths}) != 13 or len(paths) != 13 or paths != sorted(paths):
        raise ValueError('Invalid migration order')
    return paths


def transaction(env, paths, execute):
    # Keep DDL, ledger rows and postconditions together. Never mark an unverified batch applied.
    with tempfile.TemporaryDirectory() as tmp:
        start, finish = (Path(tmp) / n for n in ('before.sql', 'after.sql'))
        start.write_text("set local lock_timeout='5s'; lock table supabase_migrations.schema_migrations in share row exclusive mode;\n"+BASE)
        values = []
        for path in paths:
            version, name = path.stem.split('_', 1)
            values.append(f"('{version}','{name}',array[]::text[])")
        finish.write_text('insert into supabase_migrations.schema_migrations(version,name,statements) values '
                          + ','.join(values) + ';\n' + CHECK)
        execute(env, None, [start, *paths, finish])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('operation', choices=['plan', 'apply', 'readback', 'rehearse'])
    parser.add_argument('--payload', type=Path)
    args = parser.parse_args()
    paths = files()
    if args.operation == 'rehearse':
        sys.path.insert(0, str(ROOT / 'scripts/backups'))
        from rehearse_local import rehearse
        from backup import command, BackupError
        def replay(env, reviewed):
            def run(local, _, batch):
                command(['psql','-X','-q','-v','ON_ERROR_STOP=1','--single-transaction',
                         *[arg for path in batch for arg in ('-f',str(path))]], local)
            # Force a failed postcondition on the disposable cluster. DDL and
            # ledger must roll back together before the successful rehearsal.
            def rollback_probe(local, unused, batch):
                with batch[-1].open('a') as output:
                    output.write("\nselect 1 / 0;")
                try:
                    run(local, unused, batch)
                except BackupError:
                    command(['psql','-X','-v','ON_ERROR_STOP=1','-c',BASE],local)
                else:
                    raise BackupError('Rollback probe did not fail')
            # A matching version list alone must not permit altered SQL.
            command(['psql','-X','-v','ON_ERROR_STOP=1','-c',BASE],env)
            try:
                command(['psql','-X','-v','ON_ERROR_STOP=1','-c',
                         "begin; update supabase_migrations.schema_migrations "
                         "set statements=array['drift probe'] where version='20261225125450';"
                         + BASE + "rollback;"],env)
            except BackupError:
                pass
            else:
                raise BackupError('Baseline guard accepted changed wave SQL')
            transaction(env, reviewed, rollback_probe)
            transaction(env, reviewed, run)
            try:
                command(['psql','-X','-v','ON_ERROR_STOP=1','-c',BASE],env)
            except BackupError:
                pass
            else:
                raise BackupError('Baseline guard accepted the migrated ledger')
            command(['psql','-X','-v','ON_ERROR_STOP=1','-c',CHECK],env)
        report = rehearse(args.payload, paths, True, billing_replay=replay)
        report.update(alias_drift_probe=True, rollback_probe=True, ledger_guard=True, postconditions=True)
        print(json.dumps(report))
        return
    if (os.getenv('GITHUB_WORKFLOW_REF') !=
            'nahrplatform-rgb/academyos-web/.github/workflows/staging-migration-apply.yml@refs/heads/main'
            or os.getenv('GITHUB_EVENT_NAME') != 'workflow_dispatch'):
        raise ValueError('Requires the guarded main workflow')
    env = connect_env(read_only=True)
    state = psql(env, 'select '+DIGEST)
    if state == RELEASE['after']:
        psql(env, CHECK)
        print('Integrated Players ledger and access checks passed. Already applied.')
    elif state != RELEASE['before'] or args.operation == 'readback':
        raise ValueError('Ledger differs from expected state')
    elif args.operation == 'plan':
        psql(env, BASE)
        print('Integrated Players ledger matches baseline. Pending:', len(paths))
    else:
        transaction(connect_env(read_only=False), paths, psql)
        psql(env, CHECK)
        print('Integrated Players transaction and readback passed.')


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        # PostgreSQL diagnostics can include restored data.
        sys.exit('Integrated Players check failed: ' + (str(exc) if isinstance(exc, ValueError) else type(exc).__name__))
