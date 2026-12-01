-- EX-30 Phases 4 & 5: Payment provider adapters (Paymob Egypt 30-day subscriptions +
-- Whop International Merchant of Record), invoice issuer separation, webhook event
-- deduplication, out-of-order timestamp protection, and non-destructive chargeback handling.

-- 1. Separate legal invoice issuer authority across Manual, Paymob Egypt, and Whop MoR.
alter table academy.platform_invoices
  add column if not exists issued_by text not null default 'academyos_manual'
    check (issued_by in ('academyos_manual', 'academyos_paymob', 'whop'));

-- Optional external provider plan mappings on versioned catalog offers.
alter table academy.platform_catalog_versions
  add column if not exists paymob_plan_id bigint check (paymob_plan_id is null or paymob_plan_id > 0),
  add column if not exists whop_plan_id text check (whop_plan_id is null or char_length(btrim(whop_plan_id)) between 3 and 120);

-- 2. Provider subscription bindings (one subscription per academy; multi-academy safe).
create table academy.platform_provider_subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references academy.platform_subscriptions(id),
  academy_id uuid not null references academy.academies(id),
  provider text not null check (provider in ('paymob', 'whop')),
  mode text not null check (mode in ('test', 'live')),
  external_customer_id text,
  external_subscription_id text not null check (char_length(btrim(external_subscription_id)) between 1 and 160),
  external_plan_id text,
  billing_cycle_days integer not null default 30 check (billing_cycle_days between 1 and 366),
  status text not null check (status in ('pending', 'active', 'past_due', 'cancelled', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, mode, external_subscription_id)
);
create index platform_provider_subscriptions_academy_idx
  on academy.platform_provider_subscriptions(academy_id, provider);
alter table academy.platform_provider_subscriptions enable row level security;
revoke all on table academy.platform_provider_subscriptions from public, anon, authenticated;

-- 3. Immutable webhook event ledger (deduplication, out-of-order detection, chargeback review).
create table academy.platform_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('paymob', 'whop')),
  mode text not null check (mode in ('test', 'live')),
  external_event_id text not null check (char_length(btrim(external_event_id)) between 1 and 200),
  event_type text not null check (char_length(btrim(event_type)) between 1 and 120),
  academy_id uuid references academy.academies(id),
  external_subscription_id text,
  occurred_at timestamptz not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  status text not null check (status in ('processed', 'ignored_duplicate', 'review_required')),
  review_reason text,
  created_at timestamptz not null default now(),
  unique (provider, mode, external_event_id)
);
create index platform_webhook_events_academy_idx
  on academy.platform_webhook_events(academy_id, occurred_at desc);
alter table academy.platform_webhook_events enable row level security;
revoke all on table academy.platform_webhook_events from public, anon, authenticated;

-- Allow verified provider webhook events to settle invoices in platform_settlements.
alter table academy.platform_settlements
  add column if not exists provider_webhook_event_id uuid unique
    references academy.platform_webhook_events(id);
alter table academy.platform_settlements
  drop constraint if exists platform_settlements_source_check;
do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'academy' and table_name = 'platform_settlements'
       and column_name = 'paymob_test_transaction_id'
  ) then
    execute 'alter table academy.platform_settlements add constraint platform_settlements_source_check check (num_nonnulls(claim_id, paymob_test_transaction_id, credit_allocation_id, provider_webhook_event_id) = 1)';
  else
    execute 'alter table academy.platform_settlements add constraint platform_settlements_source_check check (num_nonnulls(claim_id, credit_allocation_id, provider_webhook_event_id) = 1)';
  end if;
end $$;

-- 4. Server-only provider webhook ingestion helper (revoked from client roles).
-- Enforces deduplication, out-of-order timestamp flagging (Appendix A #4),
-- and non-destructive chargeback review flagging (Appendix A #3).
create function academy.x30_ingest_provider_webhook(
  p_provider text,
  p_mode text,
  p_external_event_id text,
  p_event_type text,
  p_academy_id uuid,
  p_external_subscription_id text,
  p_occurred_at timestamptz,
  p_payload_sha256 text
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  existing academy.platform_webhook_events;
  latest_occurred timestamptz;
  event_status text := 'processed';
  reason text := null;
  new_id uuid;
begin
  if p_provider not in ('paymob', 'whop') or p_mode not in ('test', 'live')
    or p_external_event_id is null or char_length(btrim(p_external_event_id)) = 0
    or p_payload_sha256 is null or p_payload_sha256 !~ '^[a-f0-9]{64}$'
    or p_occurred_at is null then
    raise exception 'Invalid provider webhook event' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('platform-webhook:' || p_provider || ':' || p_mode || ':' || p_external_event_id, 0));

  select * into existing from academy.platform_webhook_events e
   where e.provider = p_provider
     and e.mode = p_mode
     and e.external_event_id = p_external_event_id;
  if found then
    return jsonb_build_object(
      'id', existing.id,
      'status', 'ignored_duplicate',
      'originalStatus', existing.status
    );
  end if;

  -- Appendix A #3: Never auto-suspend on chargeback; flag for manual dispute assessment.
  if lower(p_event_type) like '%chargeback%' or lower(p_event_type) like '%dispute%' then
    event_status := 'review_required';
    reason := 'chargeback_requires_assessment';
  elsif p_external_subscription_id is not null then
    -- Appendix A #4: Never discard older financial events; flag out-of-order conflicts for review.
    select max(e.occurred_at) into latest_occurred
      from academy.platform_webhook_events e
     where e.provider = p_provider
       and e.mode = p_mode
       and e.external_subscription_id = p_external_subscription_id;
    if latest_occurred is not null and p_occurred_at < latest_occurred then
      event_status := 'review_required';
      reason := 'out_of_order_event_timestamp';
    end if;
  end if;

  insert into academy.platform_webhook_events(
    provider, mode, external_event_id, event_type, academy_id,
    external_subscription_id, occurred_at, payload_sha256, status, review_reason
  ) values (
    p_provider, p_mode, p_external_event_id, p_event_type, p_academy_id,
    p_external_subscription_id, p_occurred_at, p_payload_sha256, event_status, reason
  ) returning id into new_id;

  if p_academy_id is not null then
    insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (
      p_provider || '_' || p_mode || '_webhook',
      p_academy_id,
      'platform_commerce.webhook_' || p_provider,
      new_id,
      jsonb_build_object(
        'eventId', new_id,
        'externalEventId', p_external_event_id,
        'eventType', p_event_type,
        'status', event_status,
        'reviewReason', reason
      )
    );
  end if;

  return jsonb_build_object(
    'id', new_id,
    'status', event_status,
    'reviewReason', reason
  );
end $$;

revoke all on function academy.x30_ingest_provider_webhook(text, text, text, text, uuid, text, timestamptz, text)
  from public, anon, authenticated;
