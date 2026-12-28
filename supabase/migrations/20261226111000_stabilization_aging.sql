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
  direct_entries_json jsonb;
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

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) into direct_entries_json from (
    select
      de.id, de.player_id, de.kind, de.amount_minor, de.method,
      de.reference, de.note, de.posted_on, de.due_on, de.created_at
    from academy.player_direct_entries de
    where de.academy_id = a
    order by de.created_at desc
    limit 500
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
      )
      -- Unapplied direct credit cannot settle a separate family bill.
      + greatest(0, coalesce((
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
            and e.amount > coalesce((
              select sum(case when applied.kind = 'unapply' then -applied.amount else applied.amount end)
              from academy.billing_entries applied
              where applied.academy_id=a and applied.player=p.id and applied.bill=e.id
                and applied.kind in ('allocation','credit','unapply')
            ),0)
        ), '9999-12-31'::date),
        coalesce((
          -- Direct payments have no bill allocation. Age the residual oldest-due first.
          -- This is a display calculation only. Do not rewrite financial history.
          select min(d.due_date) from (
            select coalesce(de.due_on,de.posted_on) as due_date,
              sum(de.amount_minor) over (order by coalesce(de.due_on,de.posted_on),de.created_at,de.id) as cumulative
            from academy.player_direct_entries de
            where de.academy_id=a and de.player_id=p.id and de.kind='charge'
          ) d where d.cumulative > coalesce((
            select sum(case when pay.kind='refund' then -pay.amount_minor else pay.amount_minor end)
            from academy.player_direct_entries pay
            where pay.academy_id=a and pay.player_id=p.id and pay.kind in ('receipt','credit','refund')
          ),0)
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
    'directEntries', direct_entries_json,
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

create or replace function public.b21_set_self_pay_v1(a uuid, op uuid, p_player uuid, p_enabled boolean) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  previous jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_player is null or p_enabled is null then
    raise exception 'Invalid self-pay update' using errcode='22023';
  end if;
  -- The academy lock serializes retries. Return the original result without
  -- reapplying an older preference over a later owner decision.
  select e.details into previous from academy.audit_events e
    where e.actor=s and e.academy_id=a and e.action='billing.self_pay_toggled'
      and e.operation_id=op limit 1;
  if found then
    if previous is distinct from jsonb_build_object('player_id',p_player,'self_pay_enabled',p_enabled) then
      raise exception 'Self-pay operation conflict' using errcode='40001';
    end if;
    return previous;
  end if;
  update academy.players set self_pay_enabled = p_enabled where id = p_player and academy_id = a;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.self_pay_toggled', op, jsonb_build_object('player_id', p_player, 'self_pay_enabled', p_enabled));
  return jsonb_build_object('player_id', p_player, 'self_pay_enabled', p_enabled);
end $$;
