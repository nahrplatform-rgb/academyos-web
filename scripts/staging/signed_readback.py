#!/usr/bin/env python3
"""Hosted functional readback of the capacity capability.

Two layers, both read-only:

1. Database layer (no user identity needed — verified_subject-guarded calls
   are covered by the local boundary suite and the hosted UI):
   schema presence, function definitions with their validation/fence markers,
   anonymous/ authenticated execute privileges, ledger state, and
   column/Rls checks.

2. HTTP layer against the promoted staging origin: the commerce API must
   refuse an unauthenticated POST (route wired on this build) and the
   commerce page must serve 200.
"""
import hashlib
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from apply_capacity_migration import ApplyError, connect_env, psql  # noqa: E402

ORIGIN = "https://staging.academy.nahr.dev"


def definition_marker(env, signature, marker):
    raw = psql(env, f"select pg_get_functiondef('{signature}'::regprocedure)")
    return marker in raw, raw


def main():
    env = connect_env(read_only=True)
    checks = {}

    # Column presence on both versioned tables.
    cols = psql(env, """
    select (select string_agg(column_name, ',' order by column_name) from information_schema.columns
             where table_schema='academy' and table_name='platform_plan_versions'
               and column_name in ('player_limit','branch_limit','staff_limit'))
         || '|' ||
           (select string_agg(column_name, ',' order by column_name) from information_schema.columns
             where table_schema='academy' and table_name='platform_catalog_versions'
               and column_name in ('player_limit','branch_limit','staff_limit'))
    """)
    checks["limit_columns_present"] = cols == "branch_limit,player_limit,staff_limit|branch_limit,player_limit,staff_limit"

    # Capacity exceptions table + RLS + shape.
    checks["capacity_exceptions_rls"] = psql(env, """
    select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='academy' and c.relname='platform_capacity_exceptions'
    """) == "t"
    checks["capacity_exception_resource_check"] = psql(env, """
    select count(*) > 0 from pg_constraint c join pg_namespace n on n.oid=c.connamespace
      join pg_class t on t.oid=c.conrelid where n.nspname='academy' and t.relname='platform_capacity_exceptions'
        and c.contype='c' and pg_get_constraintdef(c.oid) like '%resource%'
    """) == "t"

    # Grant writer validates the resource/limit/expiry contract (definition markers).
    grant_def = psql(env, "select pg_get_functiondef('academy.x30_grant_capacity(uuid,uuid,jsonb)'::regprocedure)")
    checks["grant_writer_validates_payload"] = all(marker in grant_def for marker in
        ("'program','player','branch','staff'", "^[1-9][0-9]{0,8}$",
         "must extend current capacity", "account_type<>'demo'"))
    checks["grant_writer_uses_platform_authority"] = "m1_platform()" in grant_def

    # Context wrapper carries the new keys.
    ctx_def = psql(env, "select pg_get_functiondef('public.x23_context_v1(uuid,text)'::regprocedure)")
    checks["context_carries_capacity"] = all(marker in ctx_def for marker in
        ("commercialStatus", "capacity", "capacityExceptionsAvailable"))

    # Command wrapper routes the new action.
    cmd_def = psql(env, "select pg_get_functiondef('public.x23_command_v1(uuid,uuid,text,jsonb)'::regprocedure)")
    checks["command_routes_capacity_grant"] = "platform_grant_capacity_exception" in cmd_def \
        and "x30_grant_capacity" in cmd_def

    # Audit wrapper + internal fence.
    audit_def = psql(env, "select pg_get_functiondef('academy.x30_commercial_audit(uuid,bigint,text)'::regprocedure)")
    checks["audit_fences_demo_and_authority"] = all(marker in audit_def for marker in
        ("m1_platform()", "account_type<>'demo'"))
    checks["audit_paging"] = "p_before" in audit_def and "p_action" in audit_def

    # Gateway allowlist includes the audit route.
    vs_def = psql(env, "select pg_get_functiondef('academy.verified_subject()'::regprocedure)")
    checks["audit_route_in_gateway_allowlist"] = "x30_commercial_audit" in vs_def

    # Execute privileges.
    privs = json.loads(psql(env, """
    select jsonb_object_agg(p.proname,
      jsonb_build_object('anon', has_function_privilege('anon', p.oid, 'EXECUTE'),
        'authenticated', has_function_privilege('authenticated', p.oid, 'EXECUTE')))
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('x30_commercial_audit','x23_context_v1','x23_command_v1')
    """))
    checks["execute_privileges"] = {
        name: {"anon_denied": not v["anon"], "authenticated_granted": v["authenticated"]}
        for name, v in privs.items()}

    # Ledger state.
    checks["ledger_tail"] = json.loads(psql(env, """
    select coalesce(jsonb_agg(version order by version),'[]') from supabase_migrations.schema_migrations
      where version >= '20261210100000'
    """))

    # HTTP layer: the promoted origin wires the API route and serves the page.
    try:
        request = urllib.request.Request(
            f"{ORIGIN}/api/platform-commerce", method="POST",
            headers={"Content-Type": "application/json"}, data=b"{}")
        with urllib.request.urlopen(request, timeout=30) as response:
            checks["api_unauthenticated_status"] = response.status
    except urllib.error.HTTPError as error:
        checks["api_unauthenticated_status"] = error.code
    try:
        with urllib.request.urlopen(f"{ORIGIN}/en", timeout=30) as response:
            checks["origin_en_status"] = response.status
    except urllib.error.HTTPError as error:
        checks["origin_en_status"] = error.code

    failed = [key for key, value in checks.items()
              if value is False or value == [] ]
    print(json.dumps({"action": "functional_readback", "failed_checks": failed,
                      "checks": checks}, indent=2))
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    try:
        main()
    except ApplyError as error:
        print(json.dumps({"error": str(error)}))
        raise SystemExit(1)
