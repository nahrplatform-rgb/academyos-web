-- Wave 1C: Prepaid Beginning-of-Period Charges, Due Dates, Grace Window & Delay Tracking
-- 1. Adds grace_days (default 5) to academy.academy_payment_settings.
-- 2. Updates b21_assign_subscription_v1 to set default 1-month ends_on for monthly plans AND post
--    the opening prepaid charge immediately at the beginning of the period (starts_on) for direct/self-pay
--    accounts (and guardian accounts without an existing bill for that period).
-- 3. Updates b21_desk_context_v1 to return per-player: plan_amount_minor, plan_kind, period_start,
--    period_end, due_on, days_late, payment_status ('paid' | 'due_soon' | 'due_today' | 'grace_late' | 'overdue'),
--    and grace_days so the Owner sees what every player owes, when it is due, and how many days delayed at a glance.

alter table academy.academy_payment_settings
  add column if not exists grace_days integer not null default 5 check (grace_days between 0 and 30);

alter table academy.player_direct_entries
  add column if not exists due_on date;

update academy.player_direct_entries
   set due_on = posted_on
 where due_on is null and kind = 'charge';

-- Backfill existing active monthly subscriptions that have no ends_on yet
update academy.player_subscriptions ps
   set ends_on = (ps.starts_on + interval '1 month' - interval '1 day')::date
  from academy.billing_catalog_plans bp
 where ps.plan_id = bp.id
   and bp.kind = 'monthly_plan'
   and ps.ends_on is null
   and ps.status in ('active','frozen');

-- Backfill opening prepaid charge for active direct/self-pay subscriptions that don't have one yet
insert into academy.player_direct_entries(academy_id, player_id, kind, amount_minor, method, reference, note, posted_on, due_on, created_by)
select
  ps.academy_id,
  ps.player_id,
  'charge',
  ps.amount_minor,
  'ledger',
  'SUB-' || left(ps.id::text, 8),
  coalesce(bp.name, 'Plan') || ' (' || to_char(ps.starts_on, 'YYYY-MM-DD') || ')',
  ps.starts_on,
  ps.starts_on,
  ps.created_by
from academy.player_subscriptions ps
left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
where ps.status in ('active','frozen')
  and ps.guardian_link_id is null
  and not exists (
    select 1 from academy.player_direct_entries de
    where de.academy_id = ps.academy_id
      and de.player_id = ps.player_id
      and de.reference = 'SUB-' || left(ps.id::text, 8)
  );

-- Update b21_save_payment_settings_v1 to optionally accept grace_days (backward compatible default 5)
create or replace function public.b21_save_payment_settings_v1(
  a uuid, op uuid, p_instapay text default '', p_vodafone text default '',
  p_iban text default '', p_instructions text default '', p_grace_days integer default 5
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  g integer := coalesce(p_grace_days, 5);
  row_out academy.academy_payment_settings;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null
     or length(trim(coalesce(p_instapay, ''))) > 120
     or length(trim(coalesce(p_vodafone, ''))) > 40
     or length(trim(coalesce(p_iban, ''))) > 64
     or length(trim(coalesce(p_instructions, ''))) > 500
     or g not between 0 and 30 then
    raise exception 'Invalid payment settings' using errcode='22023';
  end if;

  insert into academy.academy_payment_settings(
    academy_id, instapay_handle, vodafone_cash, bank_iban, payment_instructions, grace_days, updated_by, updated_at
  )
  values (
    a, trim(coalesce(p_instapay, '')), trim(coalesce(p_vodafone, '')),
    trim(coalesce(p_iban, '')), trim(coalesce(p_instructions, '')), g, s, clock_timestamp()
  )
  on conflict (academy_id) do update set
    instapay_handle = excluded.instapay_handle,
    vodafone_cash = excluded.vodafone_cash,
    bank_iban = excluded.bank_iban,
    payment_instructions = excluded.payment_instructions,
    grace_days = excluded.grace_days,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at
  returning * into row_out;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.payment_settings_saved', op, jsonb_build_object('has_instapay', row_out.instapay_handle <> '', 'grace_days', row_out.grace_days));
  return to_jsonb(row_out);
end $$;

-- Update b21_assign_subscription_v1: default ends_on for monthly plans + post opening prepaid charge at starts_on!
create or replace function public.b21_assign_subscription_v1(
  a uuid, op uuid, p_player uuid, p_plan uuid, p_payer_kind text default 'guardian',
  p_starts_on date default current_date, p_ends_on date default null, p_offer uuid default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  pl academy.players;
  plan academy.billing_catalog_plans;
  off academy.billing_offers;
  final_amount bigint;
  effective_ends date;
  glink uuid := null;
  sub_row academy.player_subscriptions;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_player is null or p_plan is null
     or p_payer_kind not in ('guardian','self') or p_starts_on is null
     or (p_ends_on is not null and p_ends_on < p_starts_on) then
    raise exception 'Invalid subscription assignment' using errcode='22023';
  end if;

  select * into pl from academy.players where id = p_player and academy_id = a and archived_at is null;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  if p_payer_kind = 'self' and not pl.self_pay_enabled then
    raise exception 'Self-pay is not enabled for this player' using errcode='PT412';
  end if;

  select * into plan from academy.billing_catalog_plans where id = p_plan and academy_id = a and active;
  if not found then raise exception 'Plan unavailable' using errcode='22023'; end if;

  final_amount := plan.amount;
  if p_offer is not null then
    select * into off from academy.billing_offers where id = p_offer and academy_id = a and active;
    if found then
      if off.discount_type = 'percent' then
        final_amount := greatest(1, round(final_amount * (100 - off.discount_value) / 100.0));
      else
        final_amount := greatest(1, final_amount - off.discount_value);
      end if;
    end if;
  end if;

  effective_ends := coalesce(
    p_ends_on,
    case when plan.kind = 'monthly_plan' then (p_starts_on + interval '1 month' - interval '1 day')::date else null end
  );

  if p_payer_kind = 'guardian' then
    select ba.link into glink
    from academy.billing_accounts ba
    where ba.academy_id = a and ba.player = p_player and ba.enabled
    limit 1;
    if glink is not null and plan.kind = 'monthly_plan' then
      insert into academy.billing_terms(academy_id, player, link, starts_on, ends_on, amount)
      values (a, p_player, glink, p_starts_on, effective_ends, final_amount);
    end if;
  end if;

  insert into academy.player_subscriptions(
    academy_id, player_id, plan_id, payer_kind, guardian_link_id, status,
    starts_on, ends_on, sessions_total, amount_minor, offer_id, created_by
  ) values (
    a, p_player, plan.id, p_payer_kind, glink, 'active',
    p_starts_on, effective_ends, plan.session_count, final_amount, p_offer, s
  ) returning * into sub_row;

  -- Prepaid at the beginning of the period: immediately post the opening charge due on p_starts_on.
  insert into academy.player_direct_entries(
    academy_id, player_id, kind, amount_minor, method, reference, note, posted_on, due_on, created_by
  ) values (
    a, p_player, 'charge', final_amount, 'ledger',
    'SUB-' || left(sub_row.id::text, 8),
    plan.name || ' (' || to_char(p_starts_on, 'YYYY-MM-DD') || ')',
    p_starts_on, p_starts_on, s
  );

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.subscription_assigned', op, jsonb_build_object('subscription_id', sub_row.id, 'player_id', p_player, 'plan_id', plan.id, 'payer_kind', p_payer_kind, 'amount_minor', final_amount, 'due_on', p_starts_on));
  return to_jsonb(sub_row);
end $$;

-- Update b21_desk_context_v1: compute due_on, days_late, payment_status, plan_amount_minor, period_start, period_end per player!
create or replace function public.b21_desk_context_v1(a uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='5s' set lock_timeout='2s' as $$
declare
  s text;
  plans_json jsonb;
  offers_json jsonb;
  subs_json jsonb;
  proofs_json jsonb;
  overdue_json jsonb;
  players_json jsonb;
  expiring_json jsonb;
  settings_json jsonb;
  v_grace_days integer := 5;
  collected_month bigint := 0;
  total_due bigint := 0;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);

  select
    coalesce(to_jsonb(ps), jsonb_build_object('instapay_handle','','vodafone_cash','','bank_iban','','payment_instructions','','grace_days',5)),
    coalesce(ps.grace_days, 5)
    into settings_json, v_grace_days
    from (select 1) dummy
    left join academy.academy_payment_settings ps on ps.academy_id = a;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.active desc, x.created_at desc), '[]'::jsonb) into plans_json from (
    select id, name, kind, amount, session_count, description, active, created_at
    from academy.billing_catalog_plans where academy_id = a limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.active desc, x.created_at desc), '[]'::jsonb) into offers_json from (
    select id, name, code, discount_type, discount_value, auto_sibling, valid_from, valid_to, active, created_at
    from academy.billing_offers where academy_id = a limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc), '[]'::jsonb) into subs_json from (
    select
      ps.id, ps.player_id, pl.display_name as player_name, pl.self_pay_enabled,
      ps.plan_id, coalesce(bp.name, 'Custom') as plan_name, coalesce(bp.kind, 'monthly_plan') as plan_kind,
      ps.payer_kind, ps.guardian_link_id, ps.status, ps.auto_renew, ps.starts_on, ps.ends_on,
      ps.frozen_from, ps.frozen_to, ps.freeze_reason,
      ps.sessions_total, ps.sessions_used, ps.amount_minor, ps.offer_id, ps.updated_at
    from academy.player_subscriptions ps
    join academy.players pl on pl.id = ps.player_id
    left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
    where ps.academy_id = a
    limit 200
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into expiring_json from (
    select
      ps.id, ps.player_id, pl.display_name as player_name, coalesce(bp.name, 'Plan') as plan_name,
      ps.ends_on, ps.sessions_total, ps.sessions_used, ps.amount_minor
    from academy.player_subscriptions ps
    join academy.players pl on pl.id = ps.player_id
    left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
    where ps.academy_id = a and ps.status = 'active'
      and (
        (ps.ends_on is not null and ps.ends_on <= current_date + 7)
        or (ps.sessions_total is not null and (ps.sessions_total - ps.sessions_used) <= 2)
      )
    limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by (x.status = 'pending') desc, x.created_at desc), '[]'::jsonb) into proofs_json from (
    select
      fp.id, fp.player_id, pl.display_name as player_name, fp.guardian_link_id,
      fp.payer_kind, fp.method, fp.amount_minor, fp.reference, fp.note, fp.proof_url,
      fp.status, fp.review_note, fp.posted_entry_id, fp.created_at, fp.reviewed_at
    from academy.family_payment_proofs fp
    join academy.players pl on pl.id = fp.player_id
    where fp.academy_id = a
    limit 150
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.due_minor desc), '[]'::jsonb) into overdue_json from (
    select
      ba.link as link_id,
      ba.player as player_id,
      pl.display_name as player_name,
      coalesce(inv.recipient, '—') as payer_email,
      ba.enabled as payer_active,
      coalesce(sum(case when e.kind = 'bill' then e.amount else 0 end), 0)
        - coalesce(sum(case when e.kind in ('allocation','credit') then e.amount else 0 end), 0)
        + coalesce(sum(case when e.kind = 'unapply' then e.amount else 0 end), 0) as due_minor
    from academy.billing_accounts ba
    join academy.players pl on pl.id = ba.player
    join academy.guardian_links gl on gl.id = ba.link
    left join academy.guardian_invitations inv on inv.id = gl.invitation_id
    left join academy.billing_entries e on e.link = ba.link and e.academy_id = a
    where ba.academy_id = a
    group by ba.link, ba.player, pl.display_name, inv.recipient, ba.enabled
    having (
      coalesce(sum(case when e.kind = 'bill' then e.amount else 0 end), 0)
      - coalesce(sum(case when e.kind in ('allocation','credit') then e.amount else 0 end), 0)
      + coalesce(sum(case when e.kind = 'unapply' then e.amount else 0 end), 0)
    ) > 0
    limit 100
  ) x;

  select coalesce(sum(e.amount), 0) into collected_month
  from academy.billing_entries e
  where e.academy_id = a and e.kind = 'receipt'
    and e.posted_on >= date_trunc('month', current_date)::date;

  collected_month := collected_month + coalesce((
    select sum(de.amount_minor) from academy.player_direct_entries de
    where de.academy_id = a and de.kind = 'receipt'
      and de.posted_on >= date_trunc('month', current_date)::date
  ), 0);

  with base as (
    select
      p.id,
      p.display_name,
      p.self_pay_enabled,
      exists (
        select 1 from academy.billing_accounts ba
        where ba.academy_id = a and ba.player = p.id and ba.enabled
      ) as has_guardian_payer,
      (
        select left(inv.recipient,1)||'***@'||split_part(inv.recipient,'@',2)
        from academy.guardian_links gl
        join academy.guardian_invitations inv on inv.id = gl.invitation_id
        where gl.academy_id = a and gl.player_id = p.id and gl.state = 'active'
        limit 1
      ) as guardian_label,
      greatest(0,
        coalesce((
          select
            coalesce(sum(case when e.kind = 'bill' then e.amount else 0 end), 0)
            - coalesce(sum(case when e.kind in ('allocation','credit') then e.amount else 0 end), 0)
            + coalesce(sum(case when e.kind = 'unapply' then e.amount else 0 end), 0)
          from academy.billing_entries e
          where e.academy_id = a and e.player = p.id
        ), 0)
        + coalesce((
          select
            coalesce(sum(case when de.kind in ('charge','refund') then de.amount_minor else 0 end), 0)
            - coalesce(sum(case when de.kind in ('receipt','credit') then de.amount_minor else 0 end), 0)
          from academy.player_direct_entries de
          where de.academy_id = a and de.player_id = p.id
        ), 0)
      ) as due_minor,
      sub.plan_name as active_plan_name,
      sub.plan_kind as active_plan_kind,
      sub.amount_minor as plan_amount_minor,
      sub.status as subscription_status,
      sub.starts_on as period_start,
      sub.ends_on as period_end,
      sub.sessions_total,
      sub.sessions_used,
      least(
        coalesce((
          select min(coalesce(e.due_on, e.posted_on))
          from academy.billing_entries e
          where e.academy_id = a and e.player = p.id and e.kind = 'bill'
        ), '9999-12-31'::date),
        coalesce((
          select min(coalesce(de.due_on, de.posted_on))
          from academy.player_direct_entries de
          where de.academy_id = a and de.player_id = p.id and de.kind = 'charge'
        ), '9999-12-31'::date)
      ) as earliest_charge_due_on
    from academy.players p
    left join lateral (
      select
        coalesce(bp.name, 'Custom') as plan_name,
        coalesce(bp.kind, 'monthly_plan') as plan_kind,
        ps.amount_minor,
        ps.status,
        ps.starts_on,
        ps.ends_on,
        ps.sessions_total,
        ps.sessions_used
      from academy.player_subscriptions ps
      left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
      where ps.academy_id = a and ps.player_id = p.id and ps.status in ('active','frozen')
      order by ps.updated_at desc
      limit 1
    ) sub on true
    where p.academy_id = a and p.archived_at is null
    limit 200
  ),
  computed as (
    select
      b.id,
      b.display_name,
      b.self_pay_enabled,
      b.has_guardian_payer,
      b.guardian_label,
      b.due_minor,
      b.active_plan_name,
      b.active_plan_kind,
      b.plan_amount_minor,
      b.subscription_status,
      b.period_start,
      b.period_end,
      b.sessions_total,
      b.sessions_used,
      case
        when b.due_minor > 0 then
          case when b.earliest_charge_due_on < '9999-12-31'::date then b.earliest_charge_due_on else coalesce(b.period_start, current_date) end
        when b.period_end is not null then (b.period_end + 1)
        else null
      end as due_on,
      case
        when b.due_minor <= 0 then 0
        else greatest(0, current_date - (case when b.earliest_charge_due_on < '9999-12-31'::date then b.earliest_charge_due_on else coalesce(b.period_start, current_date) end))
      end as days_late
    from base b
  )
  select coalesce(jsonb_agg(to_jsonb(y) order by y.days_late desc, y.due_minor desc, y.display_name), '[]'::jsonb) into players_json from (
    select
      c.*,
      case
        when c.subscription_status = 'frozen' and c.due_minor <= 0 then 'frozen'
        when c.due_minor <= 0 then 'paid'
        when c.days_late > v_grace_days then 'overdue'
        when c.days_late > 0 then 'grace_late'
        when c.due_on = current_date then 'due_today'
        else 'due_soon'
      end as payment_status
    from computed c
  ) y;

  select coalesce(sum((p->>'due_minor')::bigint), 0) into total_due
  from jsonb_array_elements(players_json) p;

  return jsonb_build_object(
    'plans', plans_json,
    'offers', offers_json,
    'subscriptions', subs_json,
    'proofs', proofs_json,
    'overdue', overdue_json,
    'players', players_json,
    'expiringSoon', expiring_json,
    'paymentSettings', settings_json,
    'totals', jsonb_build_object(
      'total_due_minor', total_due,
      'collected_month_minor', collected_month,
      'overdue_count', (select count(*) from jsonb_array_elements(players_json) p where (p->>'due_minor')::bigint > 0),
      'delayed_count', (select count(*) from jsonb_array_elements(players_json) p where (p->>'days_late')::int > 0),
      'expiring_count', jsonb_array_length(expiring_json),
      'grace_days', v_grace_days
    )
  );
end $$;
