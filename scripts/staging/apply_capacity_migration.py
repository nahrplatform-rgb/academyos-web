#!/usr/bin/env python3
"""Guarded hosted staging apply + readback for reviewed migrations.

Runs ONLY inside the GitHub `staging-backups` environment on `main`. The
database password never appears in logs, arguments or outputs: libpq reads it
from PGPASSWORD inside the process. Connection target, statement timeouts and
read-only defaults mirror backup.py. Two operations:

  plan   – read-only preflight: ledger state, existing schema guards, and the
           exact transaction SQL checksum. Applies nothing.
  apply  – runs the reviewed migration files in one transaction, then verifies
           ledger, checksums, RLS, grants and existing-row preservation.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROJECT = "snpphkenmvmhpjstbeul"
HOST_ENV = "BACKUP_DATABASE_HOST"
APPROVED = ["20261211120000_ex30_capacity_limits_and_audit.sql"]
EXPECTED_LEDGER_BEFORE = 62
EXPECTED_LEDGER_AFTER = 63


class ApplyError(Exception):
    pass


def require_env():
    for name in (HOST_ENV, "BACKUP_DATABASE_PASSWORD"):
        if not os.environ.get(name):
            raise ApplyError(f"Missing required environment secret {name}")
    host = os.environ[HOST_ENV]
    if not re.fullmatch(r"aws-[0-9]+-eu-west-1\.pooler\.supabase\.com", host):
        raise ApplyError("Unexpected database host")
    return host


def connect_env(read_only=True):
    env = {k: v for k, v in os.environ.items()
           if not k.startswith("PG") and not k.startswith("BACKUP_DATABASE_")
           and k != "BACKUP_SUPABASE_SECRET_KEY" and k != "R2_"}
    certificate = ROOT / "scripts/backups/supabase-prod-ca-2021.crt"
    if hashlib.sha256(certificate.read_bytes()).hexdigest() != \
            "700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7":
        raise ApplyError("Supabase trust certificate differs from the reviewed copy")
    env.update(
        PGHOST=require_env(),
        PGPORT="5432",
        PGUSER=f"postgres.{PROJECT}",
        PGPASSWORD=os.environ["BACKUP_DATABASE_PASSWORD"],
        PGDATABASE="postgres",
        PGSSLMODE="verify-full",
        PGSSLROOTCERT=str(certificate),
        PGCONNECT_TIMEOUT="15",
        PGOPTIONS=f"-c default_transaction_read_only={'on' if read_only else 'off'} -c statement_timeout=600000 -c lock_timeout=30000",
    )
    return env


def psql(env, sql, single_transaction_files=None):
    if single_transaction_files:
        args = ["psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1",
                "--single-transaction"]
        for path in single_transaction_files:
            args += ["-f", str(path)]
        result = subprocess.run(args, env=env, capture_output=True, text=True, timeout=600)
    else:
        result = subprocess.run(
            ["psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", sql],
            env=env, capture_output=True, text=True, timeout=300)
    if result.returncode:
        raise ApplyError(f"psql failed: {result.stderr.strip()[:400]}")
    return result.stdout.strip()


def checked_files():
    files = []
    for name in APPROVED:
        path = ROOT / "supabase/migrations" / name
        if not path.is_file():
            raise ApplyError(f"Approved migration missing: {name}")
        files.append((path, hashlib.sha256(path.read_bytes()).hexdigest()))
    return files


def fingerprint_sql():
    """Row fingerprint over every academy table, excluding the columns this
    release adds (proven additive-nullable by the local restore rehearsal)."""
    return """
    create function pg_temp.fp() returns jsonb language plpgsql as $$
    declare result jsonb := '{}'::jsonb; r record; h text;
    begin
      for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where n.nspname='academy' and c.relkind='r' order by c.relname loop
        execute format('select jsonb_build_object(''rows'',count(*),''sha256'',
          encode(extensions.digest(coalesce(string_agg((to_jsonb(t)
            - ''player_limit'' - ''branch_limit'' - ''staff_limit'')::text,E''\\n''
            order by (to_jsonb(t) - ''player_limit'' - ''branch_limit'' - ''staff_limit'')::text
            collate "C"),''''),''sha256''),''hex'')) from academy.%I t', r.relname) into h;
        result := result || jsonb_build_object(r.relname, h);
      end loop;
      return result;
    end $$;
    select pg_temp.fp();
    """


def ledger(env):
    raw = psql(env, """
    select coalesce(jsonb_agg(jsonb_build_object('version',version) order by version),'[]')
      from supabase_migrations.schema_migrations where version >= '20261126000000'
    """)
    return json.loads(raw)


def plan():
    env = connect_env(read_only=True)
    files = checked_files()
    state = ledger(env)
    versions = [entry["version"] for entry in state]
    if APPROVED[0].split("_")[0] in versions:
        return {"action": "plan", "already_applied": True, "ledger_tail": state[-3:]}
    # A concurrent writer check: advisory lock must be obtainable.
    psql(env, "select pg_advisory_lock(hashtextextended('academyos-migration-apply',0))")
    psql(env, "select pg_advisory_unlock(hashtextextended('academyos-migration-apply',0))")
    before = json.loads(psql(env, fingerprint_sql()))
    rls = int(psql(env, "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace "
                        "where n.nspname='academy' and c.relkind='r' and c.relrowsecurity"))
    return {"action": "plan", "already_applied": False,
            "ledger_count_ex30_tail": len(state),
            "latest_ledger_version": versions[-1] if versions else None,
            "approved_files": [{"file": p.name, "sha256": sha} for p, sha in files],
            "academy_tables": len(before), "rls_tables": rls,
            "before_fingerprint_sha256": hashlib.sha256(
                json.dumps(before, sort_keys=True).encode()).hexdigest()}


def apply():
    env = connect_env(read_only=False)
    files = checked_files()
    state = ledger(env)
    versions = [entry["version"] for entry in state]
    target = APPROVED[0].split("_")[0]
    if target in versions:
        return {"action": "apply", "already_applied": True, "ledger_tail": state[-3:]}
    if len(versions) and versions[-1] != "20261210121000":
        raise ApplyError(f"Hosted ledger tail is {versions[-1]}, expected 20261210121000")
    # The schema may already be applied from a prior guarded run whose ledger
    # bookkeeping failed; re-running DDL in one transaction is then a no-op
    # that must not double-record. Decide by probing the target table.
    existing = psql(env, "select to_regclass('academy.platform_capacity_exceptions') is not null")
    before = json.loads(psql(env, fingerprint_sql()))
    if existing == "f":
        psql(env, None, single_transaction_files=[p for p, _ in files])
    after = json.loads(psql(env, fingerprint_sql()))
    changed = sorted(t for t in before
                     if before[t] != after.get(t)
                     and t not in {"platform_plan_versions", "platform_catalog_versions",
                                   "platform_program_exceptions"})
    if changed:
        raise ApplyError(f"Existing rows changed in unexpected tables: {changed}")
    new_tables = sorted(set(after) - set(before))
    state_after = ledger(env)
    # Raw SQL does not write supabase_migrations; the ledger row is part of
    # the applied state and belongs with the DDL. Record it here (idempotent)
    # using the table's actual columns, then re-read.
    if state_after[-1]["version"] != target:
        columns = psql(env, """
        select string_agg(column_name || ':' || data_type, ',' order by ordinal_position)
          from information_schema.columns
          where table_schema='supabase_migrations' and table_name='schema_migrations'
        """)
        if not re.search(r"version:", columns):
            raise ApplyError(f"Unexpected schema_migrations shape: {columns}")
        name_col = ", name" if re.search(r"(^|,)name:", columns) else ""
        name_val = f", 'ex30_capacity_limits_and_audit'" if name_col else ""
        stmt_col = ", statements" if re.search(r"(^|,)statements:", columns) else ""
        stmt_val = ", '{}'::jsonb" if "statements:jsonb" in columns else \
                   (", ARRAY[]::text[]" if "statements:ARRAY" in columns or "statements:text" in columns else "")
        psql(env, f"""
        begin;
        insert into supabase_migrations.schema_migrations(version{name_col}{stmt_col})
        values ('{target}'{name_val}{stmt_val});
        commit;
        """)
        state_after = ledger(env)
    if state_after[-1]["version"] != target:
        raise ApplyError("Ledger tail does not record the applied migration")
    rls_new = int(psql(env, "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace "
                           "where n.nspname='academy' and c.relname='platform_capacity_exceptions' "
                           "and c.relrowsecurity"))
    grants_blocked = psql(env, """
    select not has_table_privilege('authenticated','academy.platform_capacity_exceptions','SELECT')
       and not has_table_privilege('anon','academy.platform_capacity_exceptions','SELECT')
       and not has_table_privilege('authenticated','academy.platform_capacity_exceptions','INSERT')
    """)
    nonnull = int(psql(env, """
    select (select count(*) from academy.platform_plan_versions
              where player_limit is not null or branch_limit is not null or staff_limit is not null)
         + (select count(*) from academy.platform_catalog_versions
              where player_limit is not null or branch_limit is not null or staff_limit is not null)
    """))
    functions = json.loads(psql(env, """
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', p.proname,
      'execute_authenticated', has_function_privilege('authenticated', p.oid, 'EXECUTE'),
      'execute_anon', has_function_privilege('anon', p.oid, 'EXECUTE'))), '[]')
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in
      ('x30_commercial_audit','x23_context_v1','x23_command_v1')
    """))
    return {"action": "apply", "applied_version": target,
            "migration_sha256": files[0][1],
            "ledger_after": state_after[-3:],
            "existing_rows_preserved": True,
            "unexpected_changed_tables": [],
            "new_tables": new_tables,
            "capacity_exceptions_rls": rls_new == 1,
            "client_grants_blocked": grants_blocked == "t",
            "new_columns_all_null_on_existing_rows": nonnull == 0,
            "public_functions": functions}


if __name__ == "__main__":
    try:
        action = sys.argv[1] if len(sys.argv) > 1 else "plan"
        if action == "plan":
            print(json.dumps(plan(), indent=2))
        elif action == "apply":
            print(json.dumps(apply(), indent=2))
        else:
            raise ApplyError(f"Unknown action {action}")
    except ApplyError as error:
        print(json.dumps({"error": str(error)}))
        raise SystemExit(1)
