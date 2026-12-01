#!/usr/bin/env python3
"""Guarded hosted staging apply + readback for reviewed EX-30 commercial migrations.

Runs ONLY inside the GitHub `staging-backups` environment on `main`. The
database password never appears in logs, arguments or outputs: libpq reads it
from PGPASSWORD inside the process. Two operations:

  plan   – read-only preflight: ledger state, existing schema guards, and exact
           rehearsed migration SHA-256 checksums. Applies nothing.
  apply  – runs the 3 reviewed migrations in one transaction, records all 3
           ledger entries idempotently, and verifies RLS, client revokes,
           and public gateway function privileges.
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
EXPECTED_TAIL_BEFORE = "20261211120000"
APPROVED = [
    ("20261212120000_ex30_credits_refunds_finance_retention.sql", "2a64623c4a0a6c098345eea1d1b38a9c6f5dabbed2ab91fbc1a7c53abe438a41"),
    ("20261213120000_ex30_email_verification_and_notifications.sql", "ad488cdc969d2f454a92ddf61db955b3edd2aa2f851079a406ab2f150e913abf"),
    ("20261214120000_ex30_payment_adapters_paymob_whop.sql", "a1626439a497139f02a151cf5085b0f02f0aa9f3156df3f3892e3cfa59553624"),
]
NEW_TABLES = [
    "platform_credit_allocations",
    "platform_refunds",
    "platform_export_jobs",
    "platform_retention_schedules",
    "platform_email_verifications",
    "platform_notification_log",
    "platform_demo_conversions",
    "platform_provider_subscriptions",
    "platform_webhook_events",
]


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
           and k != "BACKUP_SUPABASE_SECRET_KEY" and not k.startswith("R2_")}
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
        args = ["psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "--single-transaction"]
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
    for name, expected_sha in APPROVED:
        path = ROOT / "supabase/migrations" / name
        if not path.is_file():
            raise ApplyError(f"Approved migration missing: {name}")
        actual_sha = hashlib.sha256(path.read_bytes()).hexdigest()
        if actual_sha != expected_sha:
            raise ApplyError(f"Checksum mismatch for {name}: got {actual_sha}, expected {expected_sha}")
        files.append((path, actual_sha))
    return files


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
    target_versions = [p.name.split("_")[0] for p, _ in files]
    if all(v in versions for v in target_versions):
        return {"action": "plan", "already_applied": True, "ledger_tail": state[-4:]}
    psql(env, "select pg_advisory_lock(hashtextextended('academyos-migration-apply',0))")
    psql(env, "select pg_advisory_unlock(hashtextextended('academyos-migration-apply',0))")
    rls = int(psql(env, "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace "
                        "where n.nspname='academy' and c.relkind='r' and c.relrowsecurity"))
    total_tables = int(psql(env, "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace "
                                 "where n.nspname='academy' and c.relkind='r'"))
    return {
        "action": "plan",
        "already_applied": False,
        "latest_ledger_version": versions[-1] if versions else None,
        "expected_tail_before": EXPECTED_TAIL_BEFORE,
        "approved_files": [{"file": p.name, "sha256": sha} for p, sha in files],
        "academy_tables": total_tables,
        "rls_tables": rls,
    }


def apply():
    env = connect_env(read_only=False)
    files = checked_files()
    state = ledger(env)
    versions = [entry["version"] for entry in state]
    target_versions = [p.name.split("_")[0] for p, _ in files]
    if all(v in versions for v in target_versions):
        return {"action": "apply", "already_applied": True, "ledger_tail": state[-4:]}
    if not versions or versions[-1] != EXPECTED_TAIL_BEFORE:
        raise ApplyError(f"Hosted ledger tail is {versions[-1] if versions else None}, expected {EXPECTED_TAIL_BEFORE}")

    existing = psql(env, "select to_regclass('academy.platform_webhook_events') is not null")
    if existing == "f":
        psql(env, None, single_transaction_files=[p for p, _ in files])

    columns = psql(env, """
    select string_agg(column_name || ':' || data_type, ',' order by ordinal_position)
      from information_schema.columns
      where table_schema='supabase_migrations' and table_name='schema_migrations'
    """)
    if not re.search(r"version:", columns):
        raise ApplyError(f"Unexpected schema_migrations shape: {columns}")
    name_col = ", name" if re.search(r"(^|,)name:", columns) else ""
    stmt_col = ", statements" if re.search(r"(^|,)statements:", columns) else ""
    stmt_val = ", '{}'::jsonb" if "statements:jsonb" in columns else \
               (", ARRAY[]::text[]" if "statements:ARRAY" in columns or "statements:text" in columns else "")

    for p, _ in files:
        ver = p.name.split("_")[0]
        mname = p.stem.split("_", 1)[1]
        name_val = f", '{mname}'" if name_col else ""
        psql(env, f"""
        insert into supabase_migrations.schema_migrations(version{name_col}{stmt_col})
        values ('{ver}'{name_val}{stmt_val})
        on conflict (version) do nothing;
        """)

    state_after = ledger(env)
    versions_after = [entry["version"] for entry in state_after]
    if not all(v in versions_after for v in target_versions):
        raise ApplyError("Ledger tail does not record all 3 applied migrations")

    tables_list = ",".join(f"'{t}'" for t in NEW_TABLES)
    rls_count = int(psql(env, f"""
    select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='academy' and c.relname in ({tables_list}) and c.relrowsecurity
    """))
    grants_blocked = psql(env, "select " + " and ".join(
        f"not has_table_privilege('authenticated','academy.{t}','SELECT') "
        f"and not has_table_privilege('anon','academy.{t}','SELECT') "
        f"and not has_table_privilege('authenticated','academy.{t}','INSERT')"
        for t in NEW_TABLES
    ))
    functions = json.loads(psql(env, """
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', p.proname,
      'execute_authenticated', has_function_privilege('authenticated', p.oid, 'EXECUTE'),
      'execute_anon', has_function_privilege('anon', p.oid, 'EXECUTE'))), '[]')
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in
      ('x23_context_v1','x23_command_v1','x30_commercial_audit',
       'x30_demo_issue_verification_v1','x30_demo_confirm_verification_v1','x30_convert_demo_v2')
    """))
    return {
        "action": "apply",
        "applied_versions": target_versions,
        "ledger_tail": state_after[-4:],
        "new_tables_rls_count": rls_count,
        "expected_new_tables": len(NEW_TABLES),
        "client_grants_blocked": grants_blocked == "t",
        "public_functions": functions,
    }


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
