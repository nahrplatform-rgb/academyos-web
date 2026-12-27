-- Wave 1 Fix: Reconcile overdue balances across ALL billing_accounts (including disabled payer grants with remaining unpaid balance)
-- and enrich players list with live due_minor, has_guardian_payer, active_plan_name, and month_collected_minor.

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
  collected_month bigint := 0;
  total_due bigint := 0;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);

  select coalesce(jsonb_agg(to_jsonb(x) order by x.active desc, x.created_at desc), '[]'::jsonb) into plans_json from (
    select id, name, kind, amount, session_count, description, active, created_at
    from academy.billing_catalog_plans where academy_id = a limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.active desc, x.created_at desc), '[]'::jsonb) into offers_json from (
    select id, name, code, discount_type, discount_value, auto_sibling, active, created_at
    from academy.billing_offers where academy_id = a limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc), '[]'::jsonb) into subs_json from (
    select
      ps.id, ps.player_id, pl.display_name as player_name, pl.self_pay_enabled,
      ps.plan_id, coalesce(bp.name, 'Custom') as plan_name, coalesce(bp.kind, 'monthly_plan') as plan_kind,
      ps.payer_kind, ps.guardian_link_id, ps.status, ps.starts_on, ps.ends_on,
      ps.frozen_from, ps.frozen_to, ps.freeze_reason,
      ps.sessions_total, ps.sessions_used, ps.amount_minor, ps.offer_id, ps.updated_at
    from academy.player_subscriptions ps
    join academy.players pl on pl.id = ps.player_id
    left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
    where ps.academy_id = a
    limit 200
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

  -- Live overdue/balance-due accounts across ALL billing_accounts (even if payer grant was later disabled).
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

  select coalesce(sum((x->>'due_minor')::bigint), 0) into total_due
  from jsonb_array_elements(overdue_json) x;

  select coalesce(sum(e.amount), 0) into collected_month
  from academy.billing_entries e
  where e.academy_id = a and e.kind = 'receipt'
    and e.posted_on >= date_trunc('month', current_date)::date;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.due_minor desc, x.display_name), '[]'::jsonb) into players_json from (
    select
      p.id,
      p.display_name,
      p.self_pay_enabled,
      exists (
        select 1 from academy.billing_accounts ba
        where ba.academy_id = a and ba.player = p.id and ba.enabled
      ) as has_guardian_payer,
      coalesce((
        select
          coalesce(sum(case when e.kind = 'bill' then e.amount else 0 end), 0)
          - coalesce(sum(case when e.kind in ('allocation','credit') then e.amount else 0 end), 0)
          + coalesce(sum(case when e.kind = 'unapply' then e.amount else 0 end), 0)
        from academy.billing_entries e
        where e.academy_id = a and e.player = p.id
      ), 0) as due_minor,
      (
        select coalesce(bp.name, 'Custom')
        from academy.player_subscriptions ps
        left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
        where ps.academy_id = a and ps.player_id = p.id and ps.status in ('active','frozen')
        order by ps.updated_at desc limit 1
      ) as active_plan_name,
      (
        select ps.status
        from academy.player_subscriptions ps
        where ps.academy_id = a and ps.player_id = p.id and ps.status in ('active','frozen')
        order by ps.updated_at desc limit 1
      ) as subscription_status
    from academy.players p
    where p.academy_id = a and p.archived_at is null
    limit 200
  ) x;

  return jsonb_build_object(
    'plans', plans_json,
    'offers', offers_json,
    'subscriptions', subs_json,
    'proofs', proofs_json,
    'overdue', overdue_json,
    'players', players_json,
    'totals', jsonb_build_object(
      'total_due_minor', total_due,
      'collected_month_minor', collected_month,
      'overdue_count', jsonb_array_length(overdue_json)
    )
  );
end $$;
