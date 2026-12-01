-- EX-30 Phase 2: Credit allocations, manual refunds, platform finance summary,
-- cancellation data export jobs, retention lifecycle state machine, and RLS
-- hardening for platform_dunning_events.

-- 1. Security hardening: platform_dunning_events lacked RLS/client revokes in 20261127120000
-- (conditional because dunning migration is deferred on hosted staging under D-010).
do $$
begin
  if to_regclass('academy.platform_dunning_events') is not null then
    execute 'alter table academy.platform_dunning_events enable row level security';
    execute 'revoke all on table academy.platform_dunning_events from public, anon, authenticated';
  end if;
end $$;

-- 2. Immutable overpayment credit allocation ledger.
create table academy.platform_credit_allocations (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  credit_settlement_id uuid not null references academy.platform_prepaid_credits(settlement_id),
  target_invoice_id uuid not null references academy.platform_invoices(id),
  amount bigint not null check (amount > 0),
  applied_by text not null,
  operation_id uuid not null,
  created_at timestamptz not null default now()
);
create index platform_credit_allocations_academy_idx
  on academy.platform_credit_allocations(academy_id, created_at desc);
create index platform_credit_allocations_credit_idx
  on academy.platform_credit_allocations(credit_settlement_id);
create index platform_credit_allocations_invoice_idx
  on academy.platform_credit_allocations(target_invoice_id);
alter table academy.platform_credit_allocations enable row level security;
revoke all on table academy.platform_credit_allocations from public, anon, authenticated;

-- Allow a fully credit-covered invoice to settle cleanly in platform_settlements.
alter table academy.platform_settlements
  alter column claim_id drop not null;
alter table academy.platform_settlements
  add column if not exists credit_allocation_id uuid unique
    references academy.platform_credit_allocations(id);
alter table academy.platform_settlements
  drop constraint if exists platform_settlements_source_check;
do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'academy' and table_name = 'platform_settlements'
       and column_name = 'paymob_test_transaction_id'
  ) then
    execute 'alter table academy.platform_settlements add constraint platform_settlements_source_check check (num_nonnulls(claim_id, paymob_test_transaction_id, credit_allocation_id) = 1)';
  else
    execute 'alter table academy.platform_settlements add constraint platform_settlements_source_check check (num_nonnulls(claim_id, credit_allocation_id) = 1)';
  end if;
end $$;

-- 3. Immutable refund ledger (overpayment credit, 12-month cancellation review, goodwill).
create table academy.platform_refunds (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  source_type text not null check (source_type in ('overpayment_credit', 'annual_cancellation', 'goodwill')),
  credit_settlement_id uuid references academy.platform_prepaid_credits(settlement_id),
  invoice_id uuid references academy.platform_invoices(id),
  amount bigint not null check (amount > 0),
  method text not null check (method in ('instapay', 'wallet', 'bank_transfer')),
  external_reference text not null check (char_length(btrim(external_reference)) between 1 and 120),
  reason text not null check (char_length(btrim(reason)) between 1 and 300),
  status text not null default 'recorded' check (status in ('recorded', 'settled')),
  recorded_by text not null,
  operation_id uuid not null,
  created_at timestamptz not null default now(),
  constraint platform_refunds_source_fk_check check (
    (source_type = 'overpayment_credit' and credit_settlement_id is not null and invoice_id is null)
    or (source_type in ('annual_cancellation', 'goodwill') and invoice_id is not null and credit_settlement_id is null)
  )
);
create index platform_refunds_academy_idx
  on academy.platform_refunds(academy_id, created_at desc);
create index platform_refunds_credit_idx
  on academy.platform_refunds(credit_settlement_id) where credit_settlement_id is not null;
alter table academy.platform_refunds enable row level security;
revoke all on table academy.platform_refunds from public, anon, authenticated;

-- 4. Cancellation / baseline data export jobs (vision §22 — 8 exportable data types).
create table academy.platform_export_jobs (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  requested_by text not null,
  scopes text[] not null check (
    cardinality(scopes) between 1 and 8
    and scopes <@ array[
      'players', 'guardians', 'attendance', 'schedules',
      'billing', 'staff', 'notes', 'media_manifest'
    ]::text[]
  ),
  status text not null default 'queued' check (status in ('queued', 'ready', 'expired', 'failed')),
  storage_object_path text,
  expires_at timestamptz not null,
  operation_id uuid not null,
  created_at timestamptz not null default now()
);
create index platform_export_jobs_academy_idx
  on academy.platform_export_jobs(academy_id, created_at desc);
alter table academy.platform_export_jobs enable row level security;
revoke all on table academy.platform_export_jobs from public, anon, authenticated;

-- 5. Retention lifecycle state machine (vision §23 — 30d RO -> 90d retention -> 1yr archive -> delete; 7yr finance).
create table academy.platform_retention_schedules (
  academy_id uuid primary key references academy.academies(id),
  state text not null default 'active'
    check (state in ('active', 'read_only', 'retention_window', 'archived', 'deleted')),
  read_only_starts_on date,
  retention_starts_on date,
  archive_starts_on date,
  delete_eligible_on date,
  financial_retain_until date,
  updated_by text not null,
  updated_at timestamptz not null default now()
);
alter table academy.platform_retention_schedules enable row level security;
revoke all on table academy.platform_retention_schedules from public, anon, authenticated;

-- Helper: remaining unapplied balance for a specific overpayment credit settlement.
create function academy.x30_credit_remaining(p_settlement_id uuid) returns bigint
language sql security invoker set search_path='' as $$
  select greatest(
    coalesce((select c.amount from academy.platform_prepaid_credits c where c.settlement_id = p_settlement_id), 0)
    - coalesce((select sum(a.amount) from academy.platform_credit_allocations a where a.credit_settlement_id = p_settlement_id), 0)
    - coalesce((select sum(r.amount) from academy.platform_refunds r where r.credit_settlement_id = p_settlement_id), 0),
    0
  )::bigint
$$;

-- Helper: Platform Finance summary (strictly separates Invoiced vs Confirmed Cash vs Applied vs Unapplied vs Refunded + Net MRR).
create function academy.x30_platform_finance_summary(p_academy uuid default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  invoiced_total bigint := 0;
  applied_total bigint := 0;
  confirmed_cash_total bigint := 0;
  credit_created_total bigint := 0;
  credit_allocated_total bigint := 0;
  refunded_total bigint := 0;
  unapplied_remaining bigint := 0;
  unpaid_outstanding bigint := 0;
  active_subs integer := 0;
  active_mrr bigint := 0;
  cancelled_pending_mrr bigint := 0;
  credits_list jsonb := '[]'::jsonb;
  refunds_list jsonb := '[]'::jsonb;
begin
  perform academy.m1_platform();

  select coalesce(sum(i.amount), 0)::bigint into invoiced_total
    from academy.platform_invoices i
    join academy.academies ac on ac.id = i.academy_id
   where ac.account_type <> 'demo'
     and i.superseded_at is null
     and (p_academy is null or i.academy_id = p_academy);

  select coalesce(sum(s.amount), 0)::bigint into applied_total
    from academy.platform_settlements s
    join academy.academies ac on ac.id = s.academy_id
   where ac.account_type <> 'demo'
     and (p_academy is null or s.academy_id = p_academy);

  select coalesce(sum(c.amount), 0)::bigint into credit_created_total
    from academy.platform_prepaid_credits c
    join academy.platform_settlements s on s.id = c.settlement_id
    join academy.academies ac on ac.id = s.academy_id
   where ac.account_type <> 'demo'
     and (p_academy is null or s.academy_id = p_academy);

  select coalesce(sum(a.amount), 0)::bigint into credit_allocated_total
    from academy.platform_credit_allocations a
    join academy.academies ac on ac.id = a.academy_id
   where ac.account_type <> 'demo'
     and (p_academy is null or a.academy_id = p_academy);

  select coalesce(sum(r.amount), 0)::bigint into refunded_total
    from academy.platform_refunds r
    join academy.academies ac on ac.id = r.academy_id
   where ac.account_type <> 'demo'
     and (p_academy is null or r.academy_id = p_academy);

  -- Confirmed cash = cash settlements (non-credit-allocation) + overpayment credits created.
  select coalesce(sum(s.amount), 0)::bigint into confirmed_cash_total
    from academy.platform_settlements s
    join academy.academies ac on ac.id = s.academy_id
   where ac.account_type <> 'demo'
     and s.credit_allocation_id is null
     and (p_academy is null or s.academy_id = p_academy);
  confirmed_cash_total := confirmed_cash_total + credit_created_total;

  unapplied_remaining := greatest(
    credit_created_total
    - credit_allocated_total
    - coalesce((
        select sum(r.amount)::bigint
          from academy.platform_refunds r
          join academy.academies ac on ac.id = r.academy_id
         where ac.account_type <> 'demo'
           and r.source_type = 'overpayment_credit'
           and (p_academy is null or r.academy_id = p_academy)
      ), 0),
    0
  );

  select coalesce(sum(i.amount), 0)::bigint into unpaid_outstanding
    from academy.platform_invoices i
    join academy.academies ac on ac.id = i.academy_id
   where ac.account_type <> 'demo'
     and i.superseded_at is null
     and not exists (select 1 from academy.platform_settlements s where s.invoice_id = i.id)
     and (p_academy is null or i.academy_id = p_academy);

  select
    count(*) filter (where rc.subscription_id is null)::integer,
    coalesce(sum(pv.price) filter (where rc.subscription_id is null), 0)::bigint,
    coalesce(sum(pv.price) filter (where rc.subscription_id is not null), 0)::bigint
    into active_subs, active_mrr, cancelled_pending_mrr
    from academy.platform_subscriptions sub
    join academy.academies ac on ac.id = sub.academy_id
    join academy.platform_plan_versions pv on pv.id = sub.plan_id
    left join academy.platform_renewal_cancellations rc on rc.subscription_id = sub.id
   where ac.account_type <> 'demo'
     and (p_academy is null or sub.academy_id = p_academy)
     and exists (
       select 1 from academy.platform_settlements st
        join academy.platform_invoices inv on inv.id = st.invoice_id
       where inv.subscription_id = sub.id
         and inv.period_end >= academy.x23_local_day(sub.academy_id)
     );

  if p_academy is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'settlementId', c.settlement_id,
      'originalAmount', c.amount,
      'remainingAmount', academy.x30_credit_remaining(c.settlement_id),
      'createdAt', c.created_at
    ) order by c.created_at desc), '[]'::jsonb)
      into credits_list
      from academy.platform_prepaid_credits c
      join academy.platform_settlements s on s.id = c.settlement_id
     where s.academy_id = p_academy
       and academy.x30_credit_remaining(c.settlement_id) > 0;

    select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id,
      'sourceType', r.source_type,
      'amount', r.amount,
      'method', r.method,
      'reference', r.external_reference,
      'reason', r.reason,
      'status', r.status,
      'createdAt', r.created_at
    ) order by r.created_at desc), '[]'::jsonb)
      into refunds_list
      from academy.platform_refunds r
     where r.academy_id = p_academy;
  end if;

  return jsonb_build_object(
    'scope', case when p_academy is null then 'platform' else 'academy' end,
    'academyId', p_academy,
    'invoicedTotal', invoiced_total,
    'confirmedCashTotal', confirmed_cash_total,
    'appliedToInvoicesTotal', applied_total,
    'creditAllocatedTotal', credit_allocated_total,
    'unappliedCreditRemaining', unapplied_remaining,
    'refundedTotal', refunded_total,
    'unpaidOutstandingTotal', unpaid_outstanding,
    'mrr', jsonb_build_object(
      'activeSubscriptions', active_subs,
      'activeMrr', active_mrr,
      'cancelledPendingMrr', cancelled_pending_mrr,
      'netMrr', active_mrr
    ),
    'availableCredits', credits_list,
    'refunds', refunds_list,
    'financialRetentionYears', 7
  );
end $$;

-- Helper: Owner/Platform view of export jobs & retention schedule.
create function academy.x30_export_and_retention_context(p_academy uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  sched academy.platform_retention_schedules;
  exports_list jsonb := '[]'::jsonb;
begin
  if p_academy is null then raise exception 'Invalid scope' using errcode='22023'; end if;
  -- Accessible to Platform Owner OR Academy Owner (even during read_only / retention_window).
  begin
    perform academy.m1_platform();
  exception when sqlstate '42501' then
    perform academy.m1_owner(p_academy);
  end;

  select * into sched from academy.platform_retention_schedules r where r.academy_id = p_academy;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', j.id,
    'scopes', j.scopes,
    'status', case when j.status in ('queued','ready') and j.expires_at <= academy.x23_now() then 'expired' else j.status end,
    'expiresAt', j.expires_at,
    'createdAt', j.created_at
  ) order by j.created_at desc), '[]'::jsonb)
    into exports_list
    from (
      select * from academy.platform_export_jobs e
       where e.academy_id = p_academy
       order by e.created_at desc
       limit 20
    ) j;

  return jsonb_build_object(
    'allowedScopes', array['players','guardians','attendance','schedules','billing','staff','notes','media_manifest'],
    'retention', case when sched.academy_id is null then jsonb_build_object(
      'state', 'active',
      'readOnlyStartsOn', null,
      'retentionStartsOn', null,
      'archiveStartsOn', null,
      'deleteEligibleOn', null,
      'financialRetainUntil', null
    ) else jsonb_build_object(
      'state', sched.state,
      'readOnlyStartsOn', sched.read_only_starts_on,
      'retentionStartsOn', sched.retention_starts_on,
      'archiveStartsOn', sched.archive_starts_on,
      'deleteEligibleOn', sched.delete_eligible_on,
      'financialRetainUntil', sched.financial_retain_until,
      'updatedAt', sched.updated_at
    ) end,
    'exports', exports_list
  );
end $$;

-- Command handler for Phase 2 operations.
create function academy.x30_finance_retention_command(a uuid, op uuid, act text, payload jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  subject_id text;
  intent text;
  original academy.platform_commerce_operations;
  result jsonb;
  credit_settlement_id uuid;
  target_invoice_id uuid;
  amount_val bigint;
  remaining_credit bigint;
  inv academy.platform_invoices;
  prior_alloc bigint;
  due_balance bigint;
  alloc_id uuid;
  settlement_id uuid;
  refund_id uuid;
  source_type text;
  method_val text;
  ref_val text;
  reason_val text;
  scopes_arr text[];
  export_id uuid;
  expires_at timestamptz;
  next_state text;
  eff_on date;
  cur_state text;
  sched academy.platform_retention_schedules;
begin
  if a is null or op is null or jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Invalid command payload' using errcode='22023';
  end if;

  if act = 'owner_request_export' then
    -- Non-negotiable baseline (§3.3): Academy Owner can export even when read_only or in retention_window.
    subject_id := academy.m1_owner(a);
  else
    subject_id := academy.m1_platform();
  end if;

  if exists (select 1 from academy.academies ac where ac.id = a and ac.account_type = 'demo') then
    raise exception 'Demo academies cannot run finance or retention operations' using errcode='PT412';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:' || subject_id || ':' || op::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:' || a::text, 0));
  intent := encode(extensions.digest(jsonb_build_array(a, act, payload)::text, 'sha256'), 'hex');

  select * into original from academy.platform_commerce_operations o where o.actor = subject_id and o.id = op;
  if found then
    if original.academy_id is distinct from a or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;

  if act = 'prepaid_apply_credit' then
    if payload - array['creditSettlementId', 'targetInvoiceId', 'amount'] <> '{}'::jsonb
      or jsonb_typeof(payload->'creditSettlementId') is distinct from 'string'
      or jsonb_typeof(payload->'targetInvoiceId') is distinct from 'string'
      or jsonb_typeof(payload->'amount') is distinct from 'number'
      or coalesce(payload->>'amount', '') !~ '^[1-9][0-9]{0,11}$' then
      raise exception 'Invalid credit allocation payload' using errcode='22023';
    end if;
    credit_settlement_id := (payload->>'creditSettlementId')::uuid;
    target_invoice_id := (payload->>'targetInvoiceId')::uuid;
    amount_val := (payload->>'amount')::bigint;

    if not exists (
      select 1 from academy.platform_prepaid_credits c
      join academy.platform_settlements s on s.id = c.settlement_id
      where c.settlement_id = credit_settlement_id and s.academy_id = a
    ) then
      raise exception 'Credit not found in academy scope' using errcode='PT404';
    end if;

    remaining_credit := academy.x30_credit_remaining(credit_settlement_id);
    if amount_val > remaining_credit then
      raise exception 'Allocation exceeds remaining unapplied credit' using errcode='PT412';
    end if;

    select * into inv from academy.platform_invoices i
     where i.id = target_invoice_id and i.academy_id = a and i.superseded_at is null;
    if not found then
      raise exception 'Target invoice not found or superseded' using errcode='PT404';
    end if;
    if exists (select 1 from academy.platform_settlements s where s.invoice_id = inv.id) then
      raise exception 'Target invoice is already settled' using errcode='PT412';
    end if;

    select coalesce(sum(al.amount), 0)::bigint into prior_alloc
      from academy.platform_credit_allocations al where al.target_invoice_id = inv.id;
    due_balance := inv.amount - prior_alloc;
    if amount_val > due_balance then
      raise exception 'Allocation exceeds invoice balance due' using errcode='PT412';
    end if;

    insert into academy.platform_credit_allocations(
      academy_id, credit_settlement_id, target_invoice_id, amount, applied_by, operation_id, created_at
    ) values (a, credit_settlement_id, target_invoice_id, amount_val, subject_id, op, academy.x23_now())
    returning id into alloc_id;

    settlement_id := null;
    if amount_val = due_balance then
      insert into academy.platform_settlements(
        academy_id, invoice_id, credit_allocation_id, amount, confirmed_by, confirmed_at
      ) values (a, inv.id, alloc_id, inv.amount, subject_id, academy.x23_now())
      returning id into settlement_id;

      update academy.platform_subscriptions sub
         set period_start = least(sub.period_start, inv.period_start),
             period_end = greatest(sub.period_end, inv.period_end)
       where sub.id = inv.subscription_id;
    end if;

    result := jsonb_build_object(
      'id', alloc_id,
      'action', act,
      'creditSettlementId', credit_settlement_id,
      'targetInvoiceId', target_invoice_id,
      'amount', amount_val,
      'remainingCredit', remaining_credit - amount_val,
      'invoiceSettled', (settlement_id is not null),
      'settlementId', settlement_id
    );

  elsif act = 'prepaid_record_refund' then
    if payload - array['sourceType', 'creditSettlementId', 'invoiceId', 'amount', 'method', 'reference', 'reason'] <> '{}'::jsonb
      or coalesce(payload->>'sourceType', '') not in ('overpayment_credit', 'annual_cancellation', 'goodwill')
      or jsonb_typeof(payload->'amount') is distinct from 'number'
      or coalesce(payload->>'amount', '') !~ '^[1-9][0-9]{0,11}$'
      or coalesce(payload->>'method', '') not in ('instapay', 'wallet', 'bank_transfer')
      or jsonb_typeof(payload->'reference') is distinct from 'string'
      or char_length(btrim(payload->>'reference')) not between 1 and 120
      or (payload->>'reference') ~ '[[:cntrl:]]'
      or jsonb_typeof(payload->'reason') is distinct from 'string'
      or char_length(btrim(payload->>'reason')) not between 1 and 300
      or (payload->>'reason') ~ '[[:cntrl:]]' then
      raise exception 'Invalid refund payload' using errcode='22023';
    end if;
    source_type := payload->>'sourceType';
    amount_val := (payload->>'amount')::bigint;
    method_val := payload->>'method';
    ref_val := btrim(payload->>'reference');
    reason_val := btrim(payload->>'reason');
    credit_settlement_id := nullif(payload->>'creditSettlementId', '')::uuid;
    target_invoice_id := nullif(payload->>'invoiceId', '')::uuid;

    if source_type = 'overpayment_credit' then
      if credit_settlement_id is null or target_invoice_id is not null then
        raise exception 'Overpayment refund requires creditSettlementId only' using errcode='22023';
      end if;
      if not exists (
        select 1 from academy.platform_prepaid_credits c
        join academy.platform_settlements s on s.id = c.settlement_id
        where c.settlement_id = credit_settlement_id and s.academy_id = a
      ) then
        raise exception 'Credit not found in academy scope' using errcode='PT404';
      end if;
      remaining_credit := academy.x30_credit_remaining(credit_settlement_id);
      if amount_val > remaining_credit then
        raise exception 'Refund exceeds remaining unapplied credit' using errcode='PT412';
      end if;
    else
      if target_invoice_id is null or credit_settlement_id is not null then
        raise exception 'Invoice refund requires invoiceId only' using errcode='22023';
      end if;
      select * into inv from academy.platform_invoices i
       where i.id = target_invoice_id and i.academy_id = a;
      if not found or not exists (select 1 from academy.platform_settlements s where s.invoice_id = inv.id) then
        raise exception 'Settled invoice not found in academy scope' using errcode='PT404';
      end if;
      if amount_val + coalesce((select sum(r.amount) from academy.platform_refunds r where r.invoice_id = inv.id), 0) > inv.amount then
        raise exception 'Refund exceeds settled invoice amount' using errcode='PT412';
      end if;
    end if;

    insert into academy.platform_refunds(
      academy_id, source_type, credit_settlement_id, invoice_id, amount, method,
      external_reference, reason, status, recorded_by, operation_id, created_at
    ) values (
      a, source_type, credit_settlement_id, target_invoice_id, amount_val, method_val,
      ref_val, reason_val, 'recorded', subject_id, op, academy.x23_now()
    ) returning id into refund_id;

    result := jsonb_build_object(
      'id', refund_id,
      'action', act,
      'sourceType', source_type,
      'amount', amount_val,
      'method', method_val,
      'reference', ref_val,
      'status', 'recorded'
    );

  elsif act = 'owner_request_export' then
    if payload - array['scopes'] <> '{}'::jsonb
      or jsonb_typeof(payload->'scopes') is distinct from 'array' then
      raise exception 'Invalid export scopes' using errcode='22023';
    end if;
    select array_agg(distinct val) into scopes_arr
      from jsonb_array_elements_text(payload->'scopes') as t(val);
    if scopes_arr is null or cardinality(scopes_arr) = 0
      or not (scopes_arr <@ array['players','guardians','attendance','schedules','billing','staff','notes','media_manifest']::text[]) then
      raise exception 'Invalid export scopes' using errcode='22023';
    end if;

    expires_at := academy.x23_now() + interval '7 days';
    insert into academy.platform_export_jobs(
      academy_id, requested_by, scopes, status, expires_at, operation_id, created_at
    ) values (a, subject_id, scopes_arr, 'queued', expires_at, op, academy.x23_now())
    returning id into export_id;

    result := jsonb_build_object(
      'id', export_id,
      'action', act,
      'scopes', scopes_arr,
      'status', 'queued',
      'expiresAt', expires_at
    );

  elsif act = 'platform_advance_retention' then
    if payload - array['nextState', 'effectiveOn'] <> '{}'::jsonb
      or coalesce(payload->>'nextState', '') not in ('active', 'read_only', 'retention_window', 'archived', 'deleted')
      or jsonb_typeof(payload->'effectiveOn') is distinct from 'string'
      or coalesce(payload->>'effectiveOn', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Invalid retention transition' using errcode='22023';
    end if;
    next_state := payload->>'nextState';
    eff_on := (payload->>'effectiveOn')::date;

    select * into sched from academy.platform_retention_schedules r where r.academy_id = a;
    cur_state := coalesce(sched.state, 'active');

    if not (
      (cur_state = 'active' and next_state = 'read_only')
      or (cur_state = 'read_only' and next_state in ('active', 'retention_window'))
      or (cur_state = 'retention_window' and next_state in ('active', 'archived'))
      or (cur_state = 'archived' and next_state = 'deleted')
    ) then
      raise exception 'Disallowed retention state transition' using errcode='PT412';
    end if;

    if next_state = 'read_only' then
      insert into academy.platform_retention_schedules(
        academy_id, state, read_only_starts_on, retention_starts_on, archive_starts_on,
        delete_eligible_on, financial_retain_until, updated_by, updated_at
      ) values (
        a, 'read_only', eff_on, eff_on + 30, eff_on + 120, eff_on + 485,
        (eff_on + interval '7 years')::date, subject_id, academy.x23_now()
      )
      on conflict (academy_id) do update set
        state = excluded.state,
        read_only_starts_on = excluded.read_only_starts_on,
        retention_starts_on = excluded.retention_starts_on,
        archive_starts_on = excluded.archive_starts_on,
        delete_eligible_on = excluded.delete_eligible_on,
        financial_retain_until = greatest(coalesce(academy.platform_retention_schedules.financial_retain_until, excluded.financial_retain_until), excluded.financial_retain_until),
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;
    elsif next_state = 'active' then
      update academy.platform_retention_schedules
         set state = 'active', updated_by = subject_id, updated_at = academy.x23_now()
       where academy_id = a;
    else
      update academy.platform_retention_schedules
         set state = next_state, updated_by = subject_id, updated_at = academy.x23_now()
       where academy_id = a;
    end if;

    result := jsonb_build_object(
      'id', op,
      'action', act,
      'previousState', cur_state,
      'state', next_state,
      'effectiveOn', eff_on
    );
  else
    raise exception 'Unsupported finance or retention action' using errcode='22023';
  end if;

  insert into academy.platform_commerce_operations values (subject_id, op, a, intent, result);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (subject_id, a, 'platform_commerce.' || act, op, result);
  return result;
end $$;

revoke all on function
  academy.x30_credit_remaining(uuid),
  academy.x30_platform_finance_summary(uuid),
  academy.x30_export_and_retention_context(uuid),
  academy.x30_finance_retention_command(uuid, uuid, text, jsonb)
  from public, anon, authenticated;

-- Wrap x23_command_v1 and x23_context_v1 cleanly (preserving all prior views and commands).
alter function public.x23_command_v1(uuid, uuid, text, jsonb) set schema academy;
alter function academy.x23_command_v1(uuid, uuid, text, jsonb) rename to x23_command_before_finance_retention;
revoke all on function academy.x23_command_before_finance_retention(uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.x23_command_v1(a uuid, op uuid, act text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
begin
  if act in ('prepaid_apply_credit', 'prepaid_record_refund', 'owner_request_export', 'platform_advance_retention') then
    return academy.x30_finance_retention_command(a, op, act, payload);
  end if;
  return academy.x23_command_before_finance_retention(a, op, act, payload);
end $$;
revoke all on function public.x23_command_v1(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.x23_command_v1(uuid, uuid, text, jsonb) to authenticated;

alter function public.x23_context_v1(uuid, text) set schema academy;
alter function academy.x23_context_v1(uuid, text) rename to x23_context_before_finance_retention;
revoke all on function academy.x23_context_before_finance_retention(uuid, text) from public, anon, authenticated;

create function public.x23_context_v1(a uuid, v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare response jsonb;
begin
  if v = 'platform_finance_summary' then
    return academy.x30_platform_finance_summary(a);
  end if;
  if v = 'owner_export_status' then
    return academy.x30_export_and_retention_context(a);
  end if;
  response := academy.x23_context_before_finance_retention(a, v);
  if v in ('owner', 'platform') then
    return response || '{"financeRetentionAvailable":true}'::jsonb;
  end if;
  return response;
end $$;
revoke all on function public.x23_context_v1(uuid, text) from public, anon, authenticated;
grant execute on function public.x23_context_v1(uuid, text) to authenticated;
