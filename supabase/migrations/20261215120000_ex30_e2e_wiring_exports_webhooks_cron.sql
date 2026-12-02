-- EX-30 E2E Wiring: real export payload generator, webhook-to-DB settlement,
-- real daily commercial lifecycle cron, and catalog provider plan ID mapping.

-- 1. Real Academy Owner / Platform Owner export payload builder (vision §22).
create function public.x30_build_export_payload_v1(p_academy_id uuid, p_export_id uuid)
returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='15s' set lock_timeout='3s' as $$
declare
  subject_id text;
  job academy.platform_export_jobs;
  bundle jsonb := '{}'::jsonb;
  part jsonb;
begin
  if p_academy_id is null or p_export_id is null then
    raise exception 'Invalid export request' using errcode='22023';
  end if;

  begin
    subject_id := academy.m1_platform();
  exception when sqlstate '42501' then
    subject_id := academy.m1_owner(p_academy_id);
  end;

  select * into job from academy.platform_export_jobs e
   where e.id = p_export_id and e.academy_id = p_academy_id
   for update;
  if not found then
    raise exception 'Export job not found' using errcode='PT404';
  end if;
  if job.expires_at <= academy.x23_now() then
    update academy.platform_export_jobs set status = 'expired' where id = job.id;
    raise exception 'Export job expired' using errcode='PT412';
  end if;

  if 'players' = any(job.scopes) and to_regclass('academy.players') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''displayName'', display_name, ''createdAt'', created_at) order by created_at), ''[]''::jsonb) from academy.players where academy_id = $1'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('players', part);
  end if;

  if 'guardians' = any(job.scopes) and to_regclass('academy.guardian_links') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''playerId'', player_id, ''status'', status, ''createdAt'', created_at) order by created_at), ''[]''::jsonb) from academy.guardian_links where academy_id = $1'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('guardians', part);
  elsif 'guardians' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('guardians', '[]'::jsonb);
  end if;

  if 'attendance' = any(job.scopes) and to_regclass('academy.attendance_marks') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''playerId'', player_id, ''status'', status, ''recordedAt'', recorded_at) order by recorded_at desc), ''[]''::jsonb) from (select id, player_id, status, recorded_at from academy.attendance_marks where academy_id = $1 order by recorded_at desc limit 500) t'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('attendance', part);
  elsif 'attendance' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('attendance', '[]'::jsonb);
  end if;

  if 'schedules' = any(job.scopes) and to_regclass('academy.programs') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''name'', name, ''createdAt'', created_at) order by created_at), ''[]''::jsonb) from academy.programs where academy_id = $1'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('schedules', part);
  elsif 'schedules' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('schedules', '[]'::jsonb);
  end if;

  if 'billing' = any(job.scopes) then
    select jsonb_build_object(
      'invoices', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', i.id, 'amount', i.amount, 'issuedOn', i.issued_on, 'dueOn', i.due_on,
          'periodStart', i.period_start, 'periodEnd', i.period_end, 'issuedBy', i.issued_by
        ) order by i.period_start desc)
        from academy.platform_invoices i where i.academy_id = p_academy_id
      ), '[]'::jsonb),
      'settlements', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id, 'invoiceId', s.invoice_id, 'amount', s.amount, 'confirmedAt', s.confirmed_at
        ) order by s.confirmed_at desc)
        from academy.platform_settlements s where s.academy_id = p_academy_id
      ), '[]'::jsonb),
      'refunds', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', r.id, 'sourceType', r.source_type, 'amount', r.amount, 'method', r.method, 'status', r.status, 'createdAt', r.created_at
        ) order by r.created_at desc)
        from academy.platform_refunds r where r.academy_id = p_academy_id
      ), '[]'::jsonb)
    ) into part;
    bundle := bundle || jsonb_build_object('billing', part);
  end if;

  if 'staff' = any(job.scopes) then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id, 'role', m.role, 'status', m.status, 'createdAt', m.created_at
    ) order by m.created_at), '[]'::jsonb)
      into part from academy.memberships m where m.academy_id = p_academy_id;
    bundle := bundle || jsonb_build_object('staff', part);
  end if;

  if 'notes' = any(job.scopes) then
    select jsonb_build_object('auditEventCount', count(*)) into part
      from academy.audit_events a where a.academy_id = p_academy_id;
    bundle := bundle || jsonb_build_object('notes', part);
  end if;

  if 'media_manifest' = any(job.scopes) and to_regclass('academy.class_media_items') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''createdAt'', created_at) order by created_at desc), ''[]''::jsonb) from academy.class_media_items where academy_id = $1 and deleted_at is null'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('media_manifest', part);
  elsif 'media_manifest' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('media_manifest', '[]'::jsonb);
  end if;

  update academy.platform_export_jobs
     set status = 'ready',
         storage_object_path = 'exports/' || p_academy_id::text || '/' || job.id::text || '.json'
   where id = job.id;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (subject_id, p_academy_id, 'platform_commerce.owner_download_export', job.id,
            jsonb_build_object('exportId', job.id, 'scopes', job.scopes));

  return jsonb_build_object(
    'exportId', job.id,
    'academyId', p_academy_id,
    'generatedAt', academy.x23_now(),
    'expiresAt', job.expires_at,
    'scopes', job.scopes,
    'data', bundle
  );
end $$;

-- 2. Platform Owner catalog provider plan mapping (Paymob plan ID & Whop plan ID).
create function public.x30_set_catalog_provider_ids_v1(
  p_catalog_id uuid,
  p_paymob_plan_id bigint,
  p_whop_plan_id text,
  p_operation_id uuid
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare
  subject_id text;
  intent text;
  original academy.platform_commerce_operations;
  clean_whop text;
  result jsonb;
begin
  subject_id := academy.m1_platform();
  if p_catalog_id is null or p_operation_id is null then
    raise exception 'Invalid catalog provider mapping' using errcode='22023';
  end if;
  if p_paymob_plan_id is not null and p_paymob_plan_id <= 0 then
    raise exception 'Invalid Paymob plan ID' using errcode='22023';
  end if;
  clean_whop := nullif(btrim(coalesce(p_whop_plan_id, '')), '');
  if clean_whop is not null and (char_length(clean_whop) not between 3 and 120 or clean_whop ~ '[[:cntrl:]]') then
    raise exception 'Invalid Whop plan ID' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:' || subject_id || ':' || p_operation_id::text, 0));
  intent := encode(extensions.digest(jsonb_build_array(p_catalog_id, 'set_catalog_provider_ids', p_paymob_plan_id, clean_whop)::text, 'sha256'), 'hex');
  select * into original from academy.platform_commerce_operations o where o.actor = subject_id and o.id = p_operation_id;
  if found then
    if original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;

  update academy.platform_catalog_versions
     set paymob_plan_id = p_paymob_plan_id,
         whop_plan_id = clean_whop
   where id = p_catalog_id;
  if not found then
    raise exception 'Catalog entry not found' using errcode='PT404';
  end if;

  result := jsonb_build_object(
    'action', 'catalog_set_provider_ids',
    'catalogId', p_catalog_id,
    'paymobPlanId', p_paymob_plan_id,
    'whopPlanId', clean_whop
  );
  insert into academy.platform_commerce_operations values (subject_id, p_operation_id, null, intent, result);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (subject_id, null, 'platform_commerce.catalog_set_provider_ids', p_operation_id, result);
  return result;
end $$;

-- 3. Service-role webhook ingestion & atomic invoice settlement (Phases 4 & 5).
create function public.x30_service_ingest_webhook_v1(
  p_provider text,
  p_mode text,
  p_external_event_id text,
  p_event_type text,
  p_academy_id uuid,
  p_external_subscription_id text,
  p_external_customer_id text,
  p_external_plan_id text,
  p_amount_minor bigint,
  p_occurred_at timestamptz,
  p_payload_sha256 text
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='15s' set lock_timeout='3s' as $$
declare
  ingested jsonb;
  event_id uuid;
  event_status text;
  resolved_academy uuid := p_academy_id;
  sub academy.platform_subscriptions;
  inv academy.platform_invoices;
  issuer text;
  settled_id uuid := null;
  new_period_start date;
  new_period_end date;
begin
  -- Resolve academy from existing provider subscription binding if metadata omitted it (e.g. Paymob renewals).
  if resolved_academy is null and p_external_subscription_id is not null then
    select ps.academy_id into resolved_academy
      from academy.platform_provider_subscriptions ps
     where ps.provider = p_provider
       and ps.mode = p_mode
       and ps.external_subscription_id = p_external_subscription_id
     limit 1;
  end if;

  ingested := academy.x30_ingest_provider_webhook(
    p_provider, p_mode, p_external_event_id, p_event_type,
    resolved_academy, p_external_subscription_id, p_occurred_at, p_payload_sha256
  );
  event_id := (ingested->>'id')::uuid;
  event_status := ingested->>'status';

  if event_status <> 'processed' or resolved_academy is null then
    return ingested || jsonb_build_object('academyId', resolved_academy, 'settlementId', null);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:' || resolved_academy::text, 0));
  select * into sub from academy.platform_subscriptions s where s.academy_id = resolved_academy;
  if not found then
    return ingested || jsonb_build_object('academyId', resolved_academy, 'settlementId', null, 'note', 'no_subscription');
  end if;

  if p_external_subscription_id is not null then
    insert into academy.platform_provider_subscriptions(
      subscription_id, academy_id, provider, mode, external_customer_id,
      external_subscription_id, external_plan_id, billing_cycle_days, status, updated_at
    ) values (
      sub.id, resolved_academy, p_provider, p_mode, p_external_customer_id,
      p_external_subscription_id, p_external_plan_id, 30,
      case
        when p_event_type in ('membership.going_cancelled', 'canceled') then 'cancelled'
        when p_event_type in ('payment.failed', 'suspended') then 'past_due'
        else 'active'
      end,
      academy.x23_now()
    )
    on conflict (provider, mode, external_subscription_id) do update set
      status = excluded.status,
      external_customer_id = coalesce(excluded.external_customer_id, academy.platform_provider_subscriptions.external_customer_id),
      external_plan_id = coalesce(excluded.external_plan_id, academy.platform_provider_subscriptions.external_plan_id),
      updated_at = excluded.updated_at;
  end if;

  if p_event_type in ('membership.going_cancelled', 'canceled') then
    insert into academy.platform_renewal_cancellations(subscription_id, requested_at, effective_on)
    values (sub.id, academy.x23_now(), greatest(sub.period_end, academy.x23_local_day(resolved_academy)) + 1)
    on conflict (subscription_id) do nothing;
  elsif p_event_type in ('payment.succeeded', 'Successful Transaction') and coalesce(p_amount_minor, 0) > 0 then
    issuer := case when p_provider = 'whop' then 'whop' else 'academyos_paymob' end;
    -- Find open unpaid invoice for this subscription or create a 30-day cycle invoice.
    select * into inv from academy.platform_invoices i
     where i.subscription_id = sub.id
       and i.superseded_at is null
       and not exists (select 1 from academy.platform_settlements s where s.invoice_id = i.id)
     order by i.period_start desc
     limit 1;

    if not found then
      new_period_start := greatest(sub.period_end + 1, academy.x23_local_day(resolved_academy));
      new_period_end := new_period_start + 29;
      insert into academy.platform_invoices(
        academy_id, subscription_id, amount, issued_on, due_on, period_start, period_end, issued_by, created_by
      ) values (
        resolved_academy, sub.id, p_amount_minor, academy.x23_local_day(resolved_academy),
        academy.x23_local_day(resolved_academy), new_period_start, new_period_end,
        issuer, p_provider || '_' || p_mode || '_webhook'
      ) returning * into inv;
    else
      update academy.platform_invoices set issued_by = issuer where id = inv.id;
    end if;

    insert into academy.platform_settlements(
      academy_id, invoice_id, provider_webhook_event_id, amount, confirmed_by, confirmed_at
    ) values (
      resolved_academy, inv.id, event_id, inv.amount, p_provider || '_' || p_mode || '_webhook', academy.x23_now()
    ) returning id into settled_id;

    update academy.platform_subscriptions
       set period_start = least(period_start, inv.period_start),
           period_end = greatest(period_end, inv.period_end)
     where id = sub.id;
  end if;

  return ingested || jsonb_build_object(
    'academyId', resolved_academy,
    'settlementId', settled_id
  );
end $$;

-- 4. Service-role daily commercial lifecycle cron (vision §§15.6, 22, 23).
create function public.x30_run_commercial_lifecycle_cron_v1() returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='30s' set lock_timeout='5s' as $$
declare
  expired_exports integer := 0;
  purged_proofs integer := 0;
  held_demos integer := 0;
  deleted_demos integer := 0;
  advanced_retention integer := 0;
  now_ts timestamptz := academy.x23_now();
  today date := (now_ts at time zone 'UTC')::date;
begin
  -- 1. Expire old export jobs.
  update academy.platform_export_jobs
     set status = 'expired'
   where status in ('queued', 'ready')
     and expires_at <= now_ts;
  get diagnostics expired_exports = row_count;

  -- 2. Purge prepaid payment proofs older than 90 days post-review on non-pending claims.
  update academy.platform_prepaid_claim_details d
     set proof = null,
         proof_deleted_at = now_ts
    from academy.platform_claims c
   where c.id = d.claim_id
     and c.state <> 'pending'
     and d.proof is not null
     and d.proof_expires_at is not null
     and d.proof_expires_at <= now_ts;
  get diagnostics purged_proofs = row_count;

  -- 3. Hold active demos inactive >90 days; delete held demos >180 days (triggers purge preview snapshot).
  update academy.platform_demo_lifecycle
     set held_at = now_ts
   where held_at is null
     and deleted_at is null
     and converted_at is null
     and coalesce(last_active_at, seeded_at) <= now_ts - interval '90 days';
  get diagnostics held_demos = row_count;

  update academy.platform_demo_lifecycle
     set deleted_at = now_ts
   where held_at is not null
     and deleted_at is null
     and converted_at is null
     and held_at <= now_ts - interval '180 days';
  get diagnostics deleted_demos = row_count;

  -- 4. Advance eligible retention schedules (never deletes 7-year financial records).
  update academy.platform_retention_schedules
     set state = case
           when state = 'read_only' and retention_starts_on is not null and today >= retention_starts_on then 'retention_window'
           when state = 'retention_window' and archive_starts_on is not null and today >= archive_starts_on then 'archived'
           else state
         end,
         updated_by = 'commercial_lifecycle_cron',
         updated_at = now_ts
   where (state = 'read_only' and retention_starts_on is not null and today >= retention_starts_on)
      or (state = 'retention_window' and archive_starts_on is not null and today >= archive_starts_on);
  get diagnostics advanced_retention = row_count;

  return jsonb_build_object(
    'ranAt', now_ts,
    'expiredExports', expired_exports,
    'purgedProofs', purged_proofs,
    'heldDemos', held_demos,
    'deletedDemos', deleted_demos,
    'advancedRetention', advanced_retention
  );
end $$;

-- Permissions: authenticated users may call only the signed gateway RPCs; service_role calls webhook & cron RPCs.
revoke all on function
  public.x30_build_export_payload_v1(uuid, uuid),
  public.x30_set_catalog_provider_ids_v1(uuid, bigint, text, uuid),
  public.x30_service_ingest_webhook_v1(text, text, text, text, uuid, text, text, text, bigint, timestamptz, text),
  public.x30_run_commercial_lifecycle_cron_v1()
  from public, anon, authenticated;

grant execute on function
  public.x30_build_export_payload_v1(uuid, uuid),
  public.x30_set_catalog_provider_ids_v1(uuid, bigint, text, uuid)
  to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function
      public.x30_service_ingest_webhook_v1(text, text, text, text, uuid, text, text, text, bigint, timestamptz, text),
      public.x30_run_commercial_lifecycle_cron_v1()
      to service_role;
  end if;
end $$;

-- Register new authenticated RPCs in academy.verified_subject() allowlist.
do $$
declare definition text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition, '|x30_build_export_payload_v1|') = 0 then
    if strpos(definition, '|x23_context_v1|') = 0 then
      raise exception 'Unexpected signed gateway allowlist';
    end if;
    execute replace(
      definition,
      '|x23_context_v1|',
      '|x30_build_export_payload_v1|x30_set_catalog_provider_ids_v1|x23_context_v1|'
    );
  end if;
end $$;
