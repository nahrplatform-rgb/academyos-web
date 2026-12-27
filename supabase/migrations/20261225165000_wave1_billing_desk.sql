-- Wave 1: Family & Self-Pay Player Billing Desk (Additive on top of EX-21 ledger)
-- Adds reusable Plans/Session Packs/One-Off Fees, Sibling Discounts/Promo Codes,
-- Player Subscriptions (with Freeze & explicit Owner-controlled self_pay_enabled),
-- and Parent/Self-Pay InstaPay/Vodafone Cash/Cash Payment Proofs with atomic EX-21 receipt posting.

alter table academy.players
  add column if not exists self_pay_enabled boolean not null default false;

create table if not exists academy.billing_catalog_plans (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  name text not null check (length(trim(name)) between 1 and 120),
  kind text not null check (kind in ('monthly_plan','session_pack','one_off_fee')),
  amount bigint not null check (amount between 1 and 1000000000),
  session_count integer check (session_count is null or session_count between 1 and 500),
  description text not null default '' check (length(description) <= 300),
  active boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default clock_timestamp()
);

create table if not exists academy.billing_offers (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  name text not null check (length(trim(name)) between 1 and 120),
  code text check (code is null or length(trim(code)) between 2 and 40),
  discount_type text not null check (discount_type in ('percent','fixed_minor')),
  discount_value bigint not null check (discount_value > 0),
  auto_sibling boolean not null default false,
  active boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default clock_timestamp()
);

create table if not exists academy.player_subscriptions (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  player_id uuid not null references academy.players(id),
  plan_id uuid references academy.billing_catalog_plans(id),
  payer_kind text not null default 'guardian' check (payer_kind in ('guardian','self')),
  guardian_link_id uuid references academy.guardian_links(id),
  status text not null default 'active' check (status in ('active','frozen','expired','cancelled')),
  starts_on date not null,
  ends_on date check (ends_on is null or ends_on >= starts_on),
  frozen_from date,
  frozen_to date,
  freeze_reason text not null default '' check (length(freeze_reason) <= 240),
  sessions_total integer check (sessions_total is null or sessions_total between 1 and 500),
  sessions_used integer not null default 0 check (sessions_used >= 0),
  amount_minor bigint not null check (amount_minor between 1 and 1000000000),
  offer_id uuid references academy.billing_offers(id),
  created_by text not null,
  updated_at timestamptz not null default clock_timestamp()
);

create table if not exists academy.family_payment_proofs (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  player_id uuid not null references academy.players(id),
  guardian_link_id uuid references academy.guardian_links(id),
  payer_kind text not null check (payer_kind in ('guardian','self')),
  submitted_by text not null,
  method text not null check (method in ('instapay','vodafone_cash','cash','bank_transfer')),
  amount_minor bigint not null check (amount_minor between 1 and 1000000000),
  reference text not null check (length(trim(reference)) between 1 and 120),
  note text not null default '' check (length(note) <= 500),
  proof_url text not null default '' check (length(proof_url) <= 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text not null default '' check (length(review_note) <= 500),
  reviewed_by text,
  reviewed_at timestamptz,
  posted_entry_id uuid references academy.billing_entries(id),
  created_at timestamptz not null default clock_timestamp()
);

create index if not exists idx_billing_plans_academy on academy.billing_catalog_plans(academy_id, active, created_at desc);
create index if not exists idx_billing_offers_academy on academy.billing_offers(academy_id, active, created_at desc);
create index if not exists idx_player_subs_academy on academy.player_subscriptions(academy_id, status, updated_at desc);
create index if not exists idx_family_proofs_academy on academy.family_payment_proofs(academy_id, status, created_at desc);
create index if not exists idx_family_proofs_submitter on academy.family_payment_proofs(academy_id, submitted_by, created_at desc);

do $$declare t text;begin foreach t in array array['billing_catalog_plans','billing_offers','player_subscriptions','family_payment_proofs'] loop
  execute format('alter table academy.%I enable row level security', t);
  execute format('revoke all on academy.%I from public,anon,authenticated', t);
end loop;end$$;

-- 1. Owner Billing Desk context (plans, offers, subscriptions, proofs, overdue accounts, players).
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

  -- Live overdue/balance-due accounts derived directly from EX-21 billing_entries.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.due_minor desc), '[]'::jsonb) into overdue_json from (
    select
      ba.link as link_id,
      ba.player as player_id,
      pl.display_name as player_name,
      coalesce(inv.recipient, '—') as payer_email,
      coalesce(sum(case when e.kind = 'bill' then e.amount else 0 end), 0)
        - coalesce(sum(case when e.kind in ('allocation','credit') then e.amount else 0 end), 0)
        + coalesce(sum(case when e.kind = 'unapply' then e.amount else 0 end), 0) as due_minor
    from academy.billing_accounts ba
    join academy.players pl on pl.id = ba.player
    join academy.guardian_links gl on gl.id = ba.link
    left join academy.guardian_invitations inv on inv.id = gl.invitation_id
    left join academy.billing_entries e on e.link = ba.link and e.academy_id = a
    where ba.academy_id = a and ba.enabled
    group by ba.link, ba.player, pl.display_name, inv.recipient
    having (
      coalesce(sum(case when e.kind = 'bill' then e.amount else 0 end), 0)
      - coalesce(sum(case when e.kind in ('allocation','credit') then e.amount else 0 end), 0)
      + coalesce(sum(case when e.kind = 'unapply' then e.amount else 0 end), 0)
    ) > 0
    limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name), '[]'::jsonb) into players_json from (
    select p.id, p.display_name, p.self_pay_enabled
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
    'players', players_json
  );
end $$;

-- 2. Owner creates or updates a Plan / Session Pack / One-Off Fee.
create or replace function public.b21_save_plan_v1(
  a uuid, op uuid, p_id uuid default null, p_name text default '', p_kind text default 'monthly_plan',
  p_amount bigint default 0, p_sessions integer default null, p_desc text default '', p_active boolean default true
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.billing_catalog_plans;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_name is null or length(trim(p_name)) not between 1 and 120
     or p_kind not in ('monthly_plan','session_pack','one_off_fee')
     or p_amount is null or p_amount not between 1 and 1000000000
     or (p_kind = 'session_pack' and (p_sessions is null or p_sessions not between 1 and 500))
     or p_desc is null or length(trim(p_desc)) > 300 or p_active is null then
    raise exception 'Invalid plan' using errcode='22023';
  end if;

  if p_id is null then
    insert into academy.billing_catalog_plans(academy_id, name, kind, amount, session_count, description, active, created_by)
    values (a, trim(p_name), p_kind, p_amount, case when p_kind = 'session_pack' then p_sessions else null end, trim(p_desc), p_active, s)
    returning * into row_out;
  else
    update academy.billing_catalog_plans
       set name = trim(p_name),
           kind = p_kind,
           amount = p_amount,
           session_count = case when p_kind = 'session_pack' then p_sessions else null end,
           description = trim(p_desc),
           active = p_active
     where id = p_id and academy_id = a
     returning * into row_out;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.plan_saved', op, jsonb_build_object('plan_id', row_out.id, 'kind', row_out.kind, 'amount', row_out.amount, 'active', row_out.active));
  return to_jsonb(row_out);
end $$;

-- 3. Owner creates or updates a Sibling Discount / Promo Code.
create or replace function public.b21_save_offer_v1(
  a uuid, op uuid, p_id uuid default null, p_name text default '', p_code text default null,
  p_type text default 'percent', p_value bigint default 0, p_auto_sibling boolean default false, p_active boolean default true
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  clean_code text;
  row_out academy.billing_offers;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  clean_code := nullif(upper(trim(coalesce(p_code, ''))), '');
  if a is null or op is null or p_name is null or length(trim(p_name)) not between 1 and 120
     or p_type not in ('percent','fixed_minor')
     or p_value is null or p_value <= 0 or (p_type = 'percent' and p_value > 100)
     or (clean_code is not null and length(clean_code) not between 2 and 40)
     or p_auto_sibling is null or p_active is null then
    raise exception 'Invalid offer' using errcode='22023';
  end if;

  if p_id is null then
    insert into academy.billing_offers(academy_id, name, code, discount_type, discount_value, auto_sibling, active, created_by)
    values (a, trim(p_name), clean_code, p_type, p_value, p_auto_sibling, p_active, s)
    returning * into row_out;
  else
    update academy.billing_offers
       set name = trim(p_name),
           code = clean_code,
           discount_type = p_type,
           discount_value = p_value,
           auto_sibling = p_auto_sibling,
           active = p_active
     where id = p_id and academy_id = a
     returning * into row_out;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.offer_saved', op, jsonb_build_object('offer_id', row_out.id, 'type', row_out.discount_type, 'value', row_out.discount_value));
  return to_jsonb(row_out);
end $$;

-- 4. Owner toggles explicit Self-Pay Player flag (off by default for minors).
create or replace function public.b21_set_self_pay_v1(a uuid, op uuid, p_player uuid, p_enabled boolean) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_player is null or p_enabled is null then
    raise exception 'Invalid self-pay update' using errcode='22023';
  end if;
  update academy.players set self_pay_enabled = p_enabled where id = p_player and academy_id = a;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.self_pay_toggled', op, jsonb_build_object('player_id', p_player, 'self_pay_enabled', p_enabled));
  return jsonb_build_object('player_id', p_player, 'self_pay_enabled', p_enabled);
end $$;

-- 5. Owner assigns a Plan or Session Pack to a player (Guardian-paid or Self-pay) with optional discount.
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

  if p_payer_kind = 'guardian' then
    select ba.link into glink
    from academy.billing_accounts ba
    where ba.academy_id = a and ba.player = p_player and ba.enabled
    limit 1;
    if glink is not null and plan.kind = 'monthly_plan' then
      insert into academy.billing_terms(academy_id, player, link, starts_on, ends_on, amount)
      values (a, p_player, glink, p_starts_on, p_ends_on, final_amount);
    end if;
  end if;

  insert into academy.player_subscriptions(
    academy_id, player_id, plan_id, payer_kind, guardian_link_id, status,
    starts_on, ends_on, sessions_total, amount_minor, offer_id, created_by
  ) values (
    a, p_player, plan.id, p_payer_kind, glink, 'active',
    p_starts_on, p_ends_on, plan.session_count, final_amount, p_offer, s
  ) returning * into sub_row;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.subscription_assigned', op, jsonb_build_object('subscription_id', sub_row.id, 'player_id', p_player, 'plan_id', plan.id, 'payer_kind', p_payer_kind, 'amount_minor', final_amount));
  return to_jsonb(sub_row);
end $$;

-- 6. Owner freezes or unfreezes a player subscription.
create or replace function public.b21_freeze_subscription_v1(
  a uuid, op uuid, p_sub uuid, p_freeze boolean, p_from date default null, p_to date default null, p_reason text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  sub_row academy.player_subscriptions;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_sub is null or p_freeze is null
     or (p_freeze and (p_from is null or p_to is null or p_to < p_from))
     or p_reason is null or length(trim(p_reason)) > 240 then
    raise exception 'Invalid freeze command' using errcode='22023';
  end if;

  update academy.player_subscriptions
     set status = case when p_freeze then 'frozen' else 'active' end,
         frozen_from = case when p_freeze then p_from else null end,
         frozen_to = case when p_freeze then p_to else null end,
         freeze_reason = case when p_freeze then trim(p_reason) else '' end,
         updated_at = clock_timestamp()
   where id = p_sub and academy_id = a
   returning * into sub_row;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, case when p_freeze then 'billing.subscription_frozen' else 'billing.subscription_unfrozen' end, op, jsonb_build_object('subscription_id', p_sub, 'from', p_from, 'to', p_to));
  return to_jsonb(sub_row);
end $$;

-- 7. Guardian (or Owner) submits an InstaPay / Vodafone Cash / Cash payment proof.
create or replace function public.b21_submit_proof_v1(
  a uuid, op uuid, p_player uuid, p_link uuid default null, p_method text default 'instapay',
  p_amount bigint default 0, p_ref text default '', p_note text default '', p_proof_url text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  is_owner boolean := false;
  gl academy.guardian_links;
  pk text := 'guardian';
  row_out academy.family_payment_proofs;
begin
  perform academy.g3_lock(a);
  s := academy.verified_subject();
  if a is null or op is null or p_player is null
     or p_method not in ('instapay','vodafone_cash','cash','bank_transfer')
     or p_amount is null or p_amount not between 1 and 1000000000
     or p_ref is null or length(trim(p_ref)) not between 1 and 120
     or p_note is null or length(trim(p_note)) > 500
     or p_proof_url is null or length(trim(p_proof_url)) > 500 then
    raise exception 'Invalid payment proof' using errcode='22023';
  end if;

  begin
    perform academy.i2_owner(a);
    is_owner := true;
  exception when sqlstate '42501' then
    is_owner := false;
  end;

  if not is_owner then
    if p_link is null then raise exception 'Access denied' using errcode='42501'; end if;
    select l.* into gl
    from academy.guardian_links l
    join academy.guardian_people gp on gp.id = l.guardian_id and gp.academy_id = l.academy_id
    join academy.identities i on i.id = gp.identity_id
    where l.id = p_link and l.academy_id = a and l.player_id = p_player and l.state = 'active' and i.clerk_subject = s;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    pk := 'guardian';
  else
    if not exists (select 1 from academy.players where id = p_player and academy_id = a) then
      raise exception 'Access denied' using errcode='42501';
    end if;
    pk := case when p_link is null then 'self' else 'guardian' end;
  end if;

  insert into academy.family_payment_proofs(
    academy_id, player_id, guardian_link_id, payer_kind, submitted_by,
    method, amount_minor, reference, note, proof_url
  ) values (
    a, p_player, p_link, pk, s,
    p_method, p_amount, trim(p_ref), trim(p_note), trim(p_proof_url)
  ) returning * into row_out;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.payment_proof_submitted', op, jsonb_build_object('proof_id', row_out.id, 'player_id', p_player, 'method', p_method, 'amount_minor', p_amount));
  return to_jsonb(row_out);
end $$;

-- 8. Owner approves or rejects a payment proof; approval atomically posts an EX-21 receipt when linked.
create or replace function public.b21_review_proof_v1(
  a uuid, op uuid, p_proof uuid, p_decision text, p_note text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  pr academy.family_payment_proofs;
  entry_id uuid := null;
  target_link uuid := null;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_proof is null or p_decision not in ('approved','rejected')
     or p_note is null or length(trim(p_note)) > 500 then
    raise exception 'Invalid proof review' using errcode='22023';
  end if;

  select * into pr from academy.family_payment_proofs where id = p_proof and academy_id = a for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  if pr.status <> 'pending' then
    return jsonb_build_object('error', 'already_reviewed', 'proof', to_jsonb(pr));
  end if;

  if p_decision = 'approved' then
    target_link := pr.guardian_link_id;
    if target_link is null then
      select ba.link into target_link from academy.billing_accounts ba
      where ba.academy_id = a and ba.player = pr.player_id and ba.enabled limit 1;
    end if;
    if target_link is not null and exists (select 1 from academy.billing_accounts where link = target_link and academy_id = a) then
      insert into academy.billing_entries(academy_id, player, link, kind, amount, posted_on, detail, method)
      values (
        a, pr.player_id, target_link, 'receipt', pr.amount_minor, current_date,
        pr.method || ': ' || pr.reference,
        case when pr.method = 'cash' then 'cash' else 'bank' end
      ) returning id into entry_id;
    end if;
  end if;

  update academy.family_payment_proofs
     set status = p_decision,
         review_note = trim(p_note),
         reviewed_by = s,
         reviewed_at = clock_timestamp(),
         posted_entry_id = entry_id
   where id = p_proof
   returning * into pr;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.payment_proof_' || p_decision, op, jsonb_build_object('proof_id', p_proof, 'player_id', pr.player_id, 'posted_entry_id', entry_id));
  return to_jsonb(pr);
end $$;

-- 9. Guardian views their own submitted proofs and their children's active subscriptions.
create or replace function public.b21_guardian_proofs_v1(a uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  proofs_json jsonb;
  subs_json jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.verified_subject();

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) into proofs_json from (
    select fp.id, fp.player_id, pl.display_name as player_name, fp.method, fp.amount_minor,
           fp.reference, fp.note, fp.status, fp.review_note, fp.created_at, fp.reviewed_at
    from academy.family_payment_proofs fp
    join academy.players pl on pl.id = fp.player_id
    where fp.academy_id = a and fp.submitted_by = s
    limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc), '[]'::jsonb) into subs_json from (
    select ps.id, ps.player_id, pl.display_name as player_name,
           coalesce(bp.name, 'Plan') as plan_name, coalesce(bp.kind, 'monthly_plan') as plan_kind,
           ps.status, ps.starts_on, ps.ends_on, ps.frozen_from, ps.frozen_to,
           ps.sessions_total, ps.sessions_used, ps.amount_minor, ps.updated_at
    from academy.player_subscriptions ps
    join academy.players pl on pl.id = ps.player_id
    left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
    where ps.academy_id = a and ps.guardian_link_id in (
      select l.id from academy.guardian_links l
      join academy.guardian_people gp on gp.id = l.guardian_id and gp.academy_id = l.academy_id
      join academy.identities i on i.id = gp.identity_id
      where l.academy_id = a and l.state = 'active' and i.clerk_subject = s
    )
    limit 50
  ) x;

  return jsonb_build_object('proofs', proofs_json, 'subscriptions', subs_json);
end $$;

revoke all on function public.b21_desk_context_v1(uuid) from public,anon,authenticated;
revoke all on function public.b21_save_plan_v1(uuid,uuid,uuid,text,text,bigint,integer,text,boolean) from public,anon,authenticated;
revoke all on function public.b21_save_offer_v1(uuid,uuid,uuid,text,text,text,bigint,boolean,boolean) from public,anon,authenticated;
revoke all on function public.b21_set_self_pay_v1(uuid,uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function public.b21_assign_subscription_v1(uuid,uuid,uuid,uuid,text,date,date,uuid) from public,anon,authenticated;
revoke all on function public.b21_freeze_subscription_v1(uuid,uuid,uuid,boolean,date,date,text) from public,anon,authenticated;
revoke all on function public.b21_submit_proof_v1(uuid,uuid,uuid,uuid,text,bigint,text,text,text) from public,anon,authenticated;
revoke all on function public.b21_review_proof_v1(uuid,uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.b21_guardian_proofs_v1(uuid) from public,anon,authenticated;

grant execute on function public.b21_desk_context_v1(uuid) to authenticated;
grant execute on function public.b21_save_plan_v1(uuid,uuid,uuid,text,text,bigint,integer,text,boolean) to authenticated;
grant execute on function public.b21_save_offer_v1(uuid,uuid,uuid,text,text,text,bigint,boolean,boolean) to authenticated;
grant execute on function public.b21_set_self_pay_v1(uuid,uuid,uuid,boolean) to authenticated;
grant execute on function public.b21_assign_subscription_v1(uuid,uuid,uuid,uuid,text,date,date,uuid) to authenticated;
grant execute on function public.b21_freeze_subscription_v1(uuid,uuid,uuid,boolean,date,date,text) to authenticated;
grant execute on function public.b21_submit_proof_v1(uuid,uuid,uuid,uuid,text,bigint,text,text,text) to authenticated;
grant execute on function public.b21_review_proof_v1(uuid,uuid,uuid,text,text) to authenticated;
grant execute on function public.b21_guardian_proofs_v1(uuid) to authenticated;

do $$
declare definition text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into definition;
  if position('|b21_desk_context_v1' in definition) = 0 then
    if position('|f21_players_v1' in definition) = 0 then
      raise exception 'Expected f21_players_v1 in verified_subject allowlist';
    end if;
    execute replace(
      definition,
      '|f21_players_v1',
      '|f21_players_v1|b21_desk_context_v1|b21_save_plan_v1|b21_save_offer_v1|b21_set_self_pay_v1|b21_assign_subscription_v1|b21_freeze_subscription_v1|b21_submit_proof_v1|b21_review_proof_v1|b21_guardian_proofs_v1'
    );
  end if;
end $$;
