-- Durable command results. Only signed owner functions can read or write them.
create table academy.subscription_operations (
  academy_id uuid not null references academy.academies(id),
  actor text not null, operation uuid not null, intent jsonb not null, result jsonb not null,
  primary key (academy_id, actor, operation)
);
alter table academy.subscription_operations enable row level security;
revoke all on academy.subscription_operations from public,anon,authenticated;

create or replace function public.b21_assign_subscription_v1(
  a uuid, op uuid, p_player uuid, p_plan uuid, p_payer_kind text default 'guardian',
  p_starts_on date default current_date, p_ends_on date default null, p_offer uuid default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  saved academy.subscription_operations;
  payload jsonb;
  result jsonb;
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
     or p_payer_kind is null or p_payer_kind not in ('guardian','self') or p_starts_on is null
     or (p_ends_on is not null and p_ends_on < p_starts_on) then
    raise exception 'Invalid subscription assignment' using errcode='22023';
  end if;
  payload := jsonb_build_array('assign_subscription',p_player,p_plan,p_payer_kind,p_starts_on,p_ends_on,p_offer);
  select * into saved from academy.subscription_operations
    where academy_id=a and actor=s and operation=op;
  if found then
    if saved.intent<>payload then raise exception 'Subscription operation conflict' using errcode='40001'; end if;
    return saved.result;
  end if;
  if exists(select 1 from academy.audit_events where academy_id=a and actor=s and operation_id=op) then
    raise exception 'Historical operation requires review' using errcode='40001';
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
    if not found then raise exception 'Offer unavailable' using errcode='22023'; end if;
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

  if p_payer_kind='guardian' and plan.kind='monthly_plan' then
    effective_ends := (date_trunc('month',p_starts_on)+interval '1 month - 1 day')::date;
    if p_ends_on is not null and p_ends_on<>effective_ends then
      raise exception 'Guardian terms end at month end' using errcode='22023';
    end if;
  end if;
  if plan.kind in ('monthly_plan','session_pack') and exists(
    select 1 from academy.player_subscriptions ps
    where ps.academy_id=a and ps.player_id=p_player and ps.plan_id=p_plan
      and ps.status in ('active','frozen') and ps.starts_on<=coalesce(effective_ends,'infinity'::date)
      and coalesce(ps.ends_on,'infinity'::date)>=p_starts_on
  ) then raise exception 'Overlapping subscription' using errcode='23505'; end if;
  if p_payer_kind='guardian' then
    select case when count(*)=1 then (array_agg(ba.link))[1] end into glink
      from academy.billing_accounts ba where ba.academy_id=a and ba.player=p_player and ba.enabled
        and academy.f21_current_link(a,ba.link,p_player);
    if plan.kind='monthly_plan' then
      if glink is null then raise exception 'One authorized Guardian required' using errcode='42501'; end if;
      -- Apply the same posted-history, current-link and proration rules as the family desk.
      perform public.f21_command_v1(a,p_player,glink,gen_random_uuid(),'assign',
        jsonb_build_object('start',p_starts_on,'end',effective_ends,'amount',final_amount));
    end if;
  end if;

  insert into academy.player_subscriptions(
    academy_id, player_id, plan_id, payer_kind, guardian_link_id, status,
    starts_on, ends_on, sessions_total, amount_minor, offer_id, created_by
  ) values (
    a, p_player, plan.id, p_payer_kind, glink, 'active',
    p_starts_on, effective_ends, plan.session_count, final_amount, p_offer, s
  ) returning * into sub_row;

  -- Guardian monthly fees are billed through EX-21 only.
  if glink is null or plan.kind <> 'monthly_plan' then
  insert into academy.player_direct_entries(
    academy_id, player_id, kind, amount_minor, method, reference, note, posted_on, due_on, created_by
  ) values (
    a, p_player, 'charge', final_amount, 'ledger',
    'SUB-' || left(sub_row.id::text, 8),
    plan.name || ' (' || to_char(p_starts_on, 'YYYY-MM-DD') || ')',
    p_starts_on, p_starts_on, s
  );

  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.subscription_assigned', op, jsonb_build_object('subscription_id', sub_row.id, 'player_id', p_player, 'plan_id', plan.id, 'payer_kind', p_payer_kind, 'amount_minor', final_amount, 'due_on', p_starts_on));
  result := to_jsonb(sub_row);
  insert into academy.subscription_operations(academy_id,actor,operation,intent,result)
    values(a,s,op,payload,result);
  return result;
end $$;

create or replace function public.b21_freeze_subscription_v1(
  a uuid, op uuid, p_sub uuid, p_freeze boolean, p_from date default null, p_to date default null, p_reason text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  saved academy.subscription_operations;
  payload jsonb;
  result jsonb;
  sub_row academy.player_subscriptions;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_sub is null or p_freeze is null
     or (p_freeze and (p_from is null or p_to is null or p_to < p_from))
     or p_reason is null or length(trim(p_reason)) > 240 then
    raise exception 'Invalid freeze command' using errcode='22023';
  end if;
  payload := jsonb_build_array('freeze_subscription',p_sub,p_freeze,p_from,p_to,p_reason);
  select * into saved from academy.subscription_operations
    where academy_id=a and actor=s and operation=op;
  if found then
    if saved.intent<>payload then raise exception 'Subscription operation conflict' using errcode='40001'; end if;
    return saved.result;
  end if;
  if exists(select 1 from academy.audit_events where academy_id=a and actor=s and operation_id=op) then
    raise exception 'Historical operation requires review' using errcode='40001';
  end if;


  update academy.player_subscriptions
     set status = case when p_freeze then 'frozen' else 'active' end,
         frozen_from = case when p_freeze then p_from else null end,
         frozen_to = case when p_freeze then p_to else null end,
         freeze_reason = case when p_freeze then trim(p_reason) else '' end,
         updated_at = clock_timestamp()
   where id = p_sub and academy_id = a and status in ('active','frozen')
   returning * into sub_row;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, case when p_freeze then 'billing.subscription_frozen' else 'billing.subscription_unfrozen' end, op, jsonb_build_object('subscription_id', p_sub, 'from', p_from, 'to', p_to));
  result := to_jsonb(sub_row);
  insert into academy.subscription_operations(academy_id,actor,operation,intent,result)
    values(a,s,op,payload,result);
  return result;
end $$;

create or replace function public.b21_bulk_renew_due_v1(
  a uuid, op uuid, p_as_of date default current_date
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='5s' set lock_timeout='2s' as $$
declare
  s text;
  saved academy.subscription_operations;
  payload jsonb;
  result jsonb;
  as_of date := coalesce(p_as_of, current_date);
  rec record;
  new_start date;
  new_end date;
  renewed_count integer := 0;
  total_charged bigint := 0;
  ref_key text;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null then
    raise exception 'Invalid bulk renew request' using errcode='22023';
  end if;
  payload := jsonb_build_array('bulk_renew_due',p_as_of);
  select * into saved from academy.subscription_operations
    where academy_id=a and actor=s and operation=op;
  if found then
    if saved.intent<>payload then raise exception 'Subscription operation conflict' using errcode='40001'; end if;
    return saved.result;
  end if;
  if exists(select 1 from academy.audit_events where academy_id=a and actor=s and operation_id=op) then
    raise exception 'Historical operation requires review' using errcode='40001';
  end if;


  if p_as_of is null then
    select (now() at time zone coalesce(timezone,'UTC'))::date into as_of from academy.academies where id=a;
  end if;
  for rec in
    select ps.*, coalesce(bp.name, 'Plan') as plan_name, coalesce(bp.kind, 'monthly_plan') as plan_kind
    from academy.player_subscriptions ps
    left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
    where ps.academy_id = a
      and ps.status = 'active'
      and ps.auto_renew = true
      and bp.kind in ('monthly_plan','session_pack')
      and ps.starts_on <= as_of
      and (
        (ps.ends_on is not null and ps.ends_on <= as_of)
        or (ps.sessions_total is not null and ps.sessions_used >= ps.sessions_total)
      )
    for update of ps
  loop
    if rec.sessions_total is not null then
      new_start := as_of;
      new_end := null;
    else
      new_start := greatest(as_of, rec.ends_on + 1);
      if rec.payer_kind='guardian' then
        new_start := date_trunc('month',new_start)::date;
        if new_start<=rec.ends_on then
          raise exception 'Review legacy rolling Guardian term' using errcode='23505';
        end if;
      end if;
      new_end := (new_start + interval '1 month' - interval '1 day')::date;
    end if;

    ref_key := 'RENEW-' || rec.id::text || '-' || to_char(new_start, 'YYYYMMDD');

    update academy.player_subscriptions
       set starts_on = new_start,
           ends_on = new_end,
           sessions_used = case when rec.sessions_total is not null then 0 else sessions_used end,
           updated_at = clock_timestamp()
     where id = rec.id;

    if rec.plan_kind='monthly_plan' and rec.payer_kind='guardian' then
      if not exists(select 1 from academy.billing_accounts ba where ba.link=rec.guardian_link_id
        and ba.academy_id=a and ba.player=rec.player_id and ba.enabled
        and academy.f21_current_link(a,ba.link,rec.player_id)) then
        raise exception 'Authorized Guardian required' using errcode='42501';
      end if;
      perform public.f21_command_v1(a,rec.player_id,rec.guardian_link_id,gen_random_uuid(),'assign',
        jsonb_build_object('start',new_start,'end',new_end,'amount',rec.amount_minor));
    elsif not exists (
      select 1 from academy.player_direct_entries de
      where de.academy_id = a and de.player_id = rec.player_id and de.reference = ref_key
    ) then
      insert into academy.player_direct_entries(
        academy_id, player_id, kind, amount_minor, method, reference, note, posted_on, due_on, created_by
      ) values (
        a, rec.player_id, 'charge', rec.amount_minor, 'ledger', ref_key,
        rec.plan_name || ' (' || to_char(new_start, 'YYYY-MM-DD') || ')',
        new_start, new_start, s
      );
      total_charged := total_charged + rec.amount_minor;
    end if;

    renewed_count := renewed_count + 1;
  end loop;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.bulk_auto_renew', op, jsonb_build_object('as_of', as_of, 'renewed_count', renewed_count, 'total_charged', total_charged));

  result := jsonb_build_object('as_of', as_of, 'renewed_count', renewed_count, 'total_charged', total_charged);
  insert into academy.subscription_operations(academy_id,actor,operation,intent,result)
    values(a,s,op,payload,result);
  return result;
end $$;

create or replace function public.b21_manage_subscription_v1(
  a uuid, op uuid, p_sub uuid, p_act text, p_new_plan uuid default null, p_auto_renew boolean default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  saved academy.subscription_operations;
  payload jsonb;
  result jsonb;
  sub_row academy.player_subscriptions;
  plan_row academy.billing_catalog_plans;
  renewal_day date;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_sub is null or p_act not in ('renew','change_plan','cancel','toggle_auto_renew') then
    raise exception 'Invalid subscription action' using errcode='22023';
  end if;
  payload := jsonb_build_array('manage_subscription',p_sub,p_act,p_new_plan,p_auto_renew);
  select * into saved from academy.subscription_operations
    where academy_id=a and actor=s and operation=op;
  if found then
    if saved.intent<>payload then raise exception 'Subscription operation conflict' using errcode='40001'; end if;
    return saved.result;
  end if;
  if exists(select 1 from academy.audit_events where academy_id=a and actor=s and operation_id=op) then
    raise exception 'Historical operation requires review' using errcode='40001';
  end if;


  select * into sub_row from academy.player_subscriptions where id = p_sub and academy_id = a for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  -- Recheck after locking. A stale drawer must not revive a closed term
  -- or reset paid sessions. Exact operation retries returned above.
  if sub_row.status='cancelled' or (p_act='change_plan' and sub_row.status<>'active') then
    raise exception 'Subscription no longer available' using errcode='22023';
  end if;
  if p_act in ('renew','change_plan') and sub_row.sessions_total is not null
     and sub_row.sessions_used < sub_row.sessions_total
     and (sub_row.ends_on is null or sub_row.ends_on > (now() at time zone
       (select coalesce(timezone,'UTC') from academy.academies where id=a))::date) then
    raise exception 'Pack has unused sessions' using errcode='22023';
  end if;

  if p_act='cancel' and sub_row.payer_kind='guardian' and exists (
      select 1 from academy.billing_catalog_plans where id=sub_row.plan_id and academy_id=a and kind='monthly_plan'
    ) then
    -- Keep access and all issued bills through the inclusive end of the term.
    update academy.player_subscriptions set auto_renew=false,updated_at=clock_timestamp()
      where id=p_sub returning * into sub_row;
  elsif p_act = 'cancel' then
    update academy.player_subscriptions
       set status = 'cancelled', auto_renew = false, ends_on = coalesce(ends_on, current_date), updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
  elsif p_act = 'toggle_auto_renew' then
    if p_auto_renew is null then raise exception 'Invalid auto_renew' using errcode='22023'; end if;
    update academy.player_subscriptions
       set auto_renew = p_auto_renew, updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
  elsif p_act = 'renew' then
    select (now() at time zone coalesce(timezone,'UTC'))::date into renewal_day from academy.academies where id=a;
    select * into plan_row from academy.billing_catalog_plans where id=sub_row.plan_id and academy_id=a;
    if not found or plan_row.kind='one_off_fee' or sub_row.status in ('cancelled','frozen') then
      raise exception 'Subscription unavailable' using errcode='22023';
    end if;
    if plan_row.kind='monthly_plan' then
      if sub_row.ends_on>renewal_day then
        raise exception 'Current term is not due' using errcode='23505';
      end if;
      renewal_day := greatest(renewal_day,sub_row.ends_on+1);
      if sub_row.payer_kind='guardian' then
        renewal_day := date_trunc('month',renewal_day)::date;
        if renewal_day<=sub_row.ends_on then
          raise exception 'Review legacy rolling Guardian term' using errcode='23505';
        end if;
      end if;
    end if;
    update academy.player_subscriptions set status='active', starts_on=renewal_day,
      ends_on=case when plan_row.kind='monthly_plan' then (renewal_day+interval '1 month'-interval '1 day')::date end,
      sessions_used=0, frozen_from=null,frozen_to=null,freeze_reason='',updated_at=clock_timestamp()
      where id=p_sub returning * into sub_row;
    if sub_row.payer_kind='guardian' and plan_row.kind='monthly_plan' then
      if not exists(select 1 from academy.billing_accounts ba where ba.link=sub_row.guardian_link_id
        and ba.academy_id=a and ba.player=sub_row.player_id and ba.enabled
        and academy.f21_current_link(a,ba.link,sub_row.player_id)) then
        raise exception 'Authorized Guardian required' using errcode='42501';
      end if;
      perform public.f21_command_v1(a,sub_row.player_id,sub_row.guardian_link_id,gen_random_uuid(),'assign',
        jsonb_build_object('start',renewal_day,'end',sub_row.ends_on,'amount',sub_row.amount_minor));
    else
      insert into academy.player_direct_entries(academy_id,player_id,kind,amount_minor,method,reference,note,posted_on,due_on,created_by)
        values(a,sub_row.player_id,'charge',sub_row.amount_minor,'ledger','RENEW-'||op::text,
          'Subscription renewal',renewal_day,renewal_day,s);
    end if;
  elsif p_act = 'change_plan' then
    if p_new_plan is null then raise exception 'Plan required' using errcode='22023'; end if;
    select * into plan_row from academy.billing_catalog_plans where id = p_new_plan and academy_id = a and active;
    if not found then raise exception 'Plan unavailable' using errcode='22023'; end if;
    if sub_row.payer_kind='guardian' and plan_row.kind='monthly_plan' and
       (sub_row.guardian_link_id is null or not academy.f21_current_link(a,sub_row.guardian_link_id,sub_row.player_id)
       or not exists(select 1 from academy.billing_accounts where link=sub_row.guardian_link_id and enabled)) then
      raise exception 'Authorized Guardian required' using errcode='42501';
    end if;
    update academy.player_subscriptions
       set plan_id = plan_row.id,
           amount_minor = plan_row.amount,
           sessions_total = plan_row.session_count,
           sessions_used = case when plan_row.session_count is not null then 0 else sessions_used end,
           status = 'active',
           updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
    if sub_row.guardian_link_id is not null and plan_row.kind = 'monthly_plan' then
      -- Existing monthly terms stay intact. Renewal uses the new plan amount.
      if sub_row.ends_on is null then raise exception 'Monthly term required' using errcode='22023'; end if;
    end if;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.subscription_' || p_act, op, jsonb_build_object('subscription_id', p_sub, 'player_id', sub_row.player_id, 'status', sub_row.status));
  result := to_jsonb(sub_row);
  insert into academy.subscription_operations(academy_id,actor,operation,intent,result)
    values(a,s,op,payload,result);
  return result;
end $$;
