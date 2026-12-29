-- Wave 1B: Complete Egypt-Ready Family & Self-Pay Billing
-- 1. Academy Transfer Details (InstaPay, Vodafone Cash, Bank IBAN, instructions) shown to parents/players.
-- 2. Subscription Renew, Upgrade/Downgrade, Cancel, Auto-Renew toggle + Expiring Soon (<= 7 days or <= 2 pack sessions).
-- 3. Automatic session-pack decrement on confirmed 'present' attendance marks + freeze-aware EX-21 billing preview.
-- 4. True Player-First Direct Ledger (academy.player_direct_entries) so Self-Pay & Desk-billed players work without requiring a Guardian FK.

create table if not exists academy.academy_payment_settings (
  academy_id uuid primary key references academy.academies(id),
  instapay_handle text not null default '' check (length(instapay_handle) <= 120),
  vodafone_cash text not null default '' check (length(vodafone_cash) <= 40),
  bank_iban text not null default '' check (length(bank_iban) <= 64),
  payment_instructions text not null default '' check (length(payment_instructions) <= 500),
  updated_by text,
  updated_at timestamptz not null default clock_timestamp()
);

alter table academy.player_subscriptions
  add column if not exists auto_renew boolean not null default true;

alter table academy.billing_offers
  add column if not exists valid_from date,
  add column if not exists valid_to date;

create table if not exists academy.player_direct_entries (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  player_id uuid not null references academy.players(id),
  kind text not null check (kind in ('charge','receipt','credit','refund')),
  amount_minor bigint not null check (amount_minor between 1 and 1000000000),
  method text not null default 'cash' check (method in ('instapay','vodafone_cash','cash','bank_transfer','ledger')),
  reference text not null default '' check (length(reference) <= 120),
  note text not null default '' check (length(note) <= 500),
  posted_on date not null default current_date,
  created_by text not null,
  created_at timestamptz not null default clock_timestamp()
);

create index if not exists idx_player_direct_entries_player
  on academy.player_direct_entries(academy_id, player_id, created_at desc);

do $$declare t text;begin foreach t in array array['academy_payment_settings','player_direct_entries'] loop
  execute format('alter table academy.%I enable row level security', t);
  execute format('revoke all on academy.%I from public,anon,authenticated', t);
end loop;end$$;

-- Trigger: auto-decrement active session_pack when attendance is marked 'present'.
create or replace function academy.b21_on_attendance_present() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  sub_id uuid;
begin
  if new.status = 'present' and (tg_op = 'INSERT' or old.status is distinct from 'present') then
    select ps.id into sub_id
    from academy.player_subscriptions ps
    where ps.academy_id = new.academy_id
      and ps.player_id = new.player_id
      and ps.status = 'active'
      and ps.sessions_total is not null
      and ps.sessions_used < ps.sessions_total
    order by ps.starts_on asc, ps.updated_at asc
    limit 1
    for update;

    if sub_id is not null then
      update academy.player_subscriptions
         set sessions_used = sessions_used + 1,
             status = case
               when sessions_used + 1 >= sessions_total and not auto_renew then 'expired'
               else status
             end,
             updated_at = clock_timestamp()
       where id = sub_id;
    end if;
  end if;
  return new;
end $$;

create or replace trigger trg_b21_session_pack_attendance
  after insert or update of status on academy.attendance_marks
  for each row execute function academy.b21_on_attendance_present();

-- Freeze-aware EX-21 review: skip players whose subscription is frozen across the entire billing month.
create or replace function academy.f21_review(a uuid,p uuid,l uuid,m date) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare terms academy.billing_terms; month_end date; first_day date; last_day date;
        charge bigint; preview jsonb;
begin
  if m is null or m not between date '0001-01-01' and date '9998-12-01' or extract(day from m)<>1 then
    raise exception 'Invalid billing month' using errcode='22023';
  end if;
  if not academy.f21_current_link(a,l,p) or not exists (
    select 1 from academy.billing_accounts b where b.link=l and b.academy_id=a and b.player=p and b.enabled
  ) or not exists (
    select 1 from academy.players pl where pl.id=p and pl.academy_id=a and pl.archived_at is null
  ) then raise exception 'Billing assignment unavailable' using errcode='42501'; end if;
  if exists (select 1 from academy.billing_entries e where e.academy_id=a and e.player=p and e.period=m and e.kind='bill') then
    raise exception 'Already issued' using errcode='23505';
  end if;
  month_end := (m + interval '1 month - 1 day')::date;
  -- Skip billing when player has a frozen subscription covering this entire month.
  if exists (
    select 1 from academy.player_subscriptions ps
    where ps.academy_id = a and ps.player_id = p and ps.status = 'frozen'
      and ps.frozen_from is not null and ps.frozen_to is not null
      and ps.frozen_from <= m and ps.frozen_to >= month_end
  ) then
    raise exception 'Subscription frozen for this period' using errcode='22023';
  end if;
  select t.* into terms from academy.billing_terms t
    where t.academy_id=a and t.player=p and t.starts_on<=month_end
    order by t.starts_on desc, t.version desc limit 1;
  if not found or terms.link<>l or terms.ends_on<m then
    raise exception 'No effective fee assignment' using errcode='22023';
  end if;
  first_day := greatest(m,terms.starts_on);
  last_day := least(month_end,coalesce(terms.ends_on,month_end));
  charge := round(terms.amount::numeric * (last_day-first_day+1) / (month_end-m+1));
  if charge < 1 then raise exception 'Charge below unit precision' using errcode='22023'; end if;
  preview := jsonb_build_object('month',to_char(m,'YYYY-MM'),'start',first_day,'end',last_day,
    'due',month_end,'amount',charge,'plan',terms.id);
  return preview || jsonb_build_object('review',
    encode(extensions.digest(jsonb_build_array(a,p,l,terms.calculation,preview)::text,'sha256'),'hex'));
end $$;

-- 1. Owner saves academy payment / transfer details (InstaPay, Vodafone Cash, IBAN, instructions).
create or replace function public.b21_save_payment_settings_v1(
  a uuid, op uuid, p_instapay text default '', p_vodafone text default '', p_iban text default '', p_instructions text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.academy_payment_settings;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null
     or length(trim(coalesce(p_instapay, ''))) > 120
     or length(trim(coalesce(p_vodafone, ''))) > 40
     or length(trim(coalesce(p_iban, ''))) > 64
     or length(trim(coalesce(p_instructions, ''))) > 500 then
    raise exception 'Invalid payment settings' using errcode='22023';
  end if;

  insert into academy.academy_payment_settings(academy_id, instapay_handle, vodafone_cash, bank_iban, payment_instructions, updated_by, updated_at)
  values (a, trim(coalesce(p_instapay, '')), trim(coalesce(p_vodafone, '')), trim(coalesce(p_iban, '')), trim(coalesce(p_instructions, '')), s, clock_timestamp())
  on conflict (academy_id) do update set
    instapay_handle = excluded.instapay_handle,
    vodafone_cash = excluded.vodafone_cash,
    bank_iban = excluded.bank_iban,
    payment_instructions = excluded.payment_instructions,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at
  returning * into row_out;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.payment_settings_saved', op, jsonb_build_object('has_instapay', row_out.instapay_handle <> '', 'has_vodafone', row_out.vodafone_cash <> ''));
  return to_jsonb(row_out);
end $$;

-- 2. Owner renews, upgrades/downgrades, cancels, or toggles auto_renew on a subscription.
create or replace function public.b21_manage_subscription_v1(
  a uuid, op uuid, p_sub uuid, p_act text, p_new_plan uuid default null, p_auto_renew boolean default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  sub_row academy.player_subscriptions;
  plan_row academy.billing_catalog_plans;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_sub is null or p_act not in ('renew','change_plan','cancel','toggle_auto_renew') then
    raise exception 'Invalid subscription action' using errcode='22023';
  end if;

  select * into sub_row from academy.player_subscriptions where id = p_sub and academy_id = a for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  if p_act = 'cancel' then
    update academy.player_subscriptions
       set status = 'cancelled', auto_renew = false, ends_on = coalesce(ends_on, current_date), updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
  elsif p_act = 'toggle_auto_renew' then
    if p_auto_renew is null then raise exception 'Invalid auto_renew' using errcode='22023'; end if;
    update academy.player_subscriptions
       set auto_renew = p_auto_renew, updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
  elsif p_act = 'renew' then
    update academy.player_subscriptions
       set status = 'active',
           starts_on = current_date,
           ends_on = case when ends_on is not null then (current_date + interval '1 month')::date else null end,
           sessions_used = case when sessions_total is not null then 0 else sessions_used end,
           frozen_from = null, frozen_to = null, freeze_reason = '',
           updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
    -- For self-pay / direct-billed renewals, post a direct charge entry for the renewed cycle.
    if sub_row.guardian_link_id is null then
      insert into academy.player_direct_entries(academy_id, player_id, kind, amount_minor, method, reference, note, created_by)
      values (a, sub_row.player_id, 'charge', sub_row.amount_minor, 'ledger', 'RENEW-' || to_char(current_date, 'YYYYMMDD'), 'Subscription renewal', s);
    end if;
  elsif p_act = 'change_plan' then
    if p_new_plan is null then raise exception 'Plan required' using errcode='22023'; end if;
    select * into plan_row from academy.billing_catalog_plans where id = p_new_plan and academy_id = a and active;
    if not found then raise exception 'Plan unavailable' using errcode='22023'; end if;
    update academy.player_subscriptions
       set plan_id = plan_row.id,
           amount_minor = plan_row.amount,
           sessions_total = plan_row.session_count,
           sessions_used = case when plan_row.session_count is not null then 0 else sessions_used end,
           status = 'active',
           updated_at = clock_timestamp()
     where id = p_sub returning * into sub_row;
    if sub_row.guardian_link_id is not null and plan_row.kind = 'monthly_plan' then
      insert into academy.billing_terms(academy_id, player, link, starts_on, ends_on, amount)
      values (a, sub_row.player_id, sub_row.guardian_link_id, current_date, sub_row.ends_on, plan_row.amount);
    end if;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.subscription_' || p_act, op, jsonb_build_object('subscription_id', p_sub, 'player_id', sub_row.player_id, 'status', sub_row.status));
  return to_jsonb(sub_row);
end $$;

-- 3. Player-First Direct Ledger Entry (works for Self-Pay & Desk-billed players with NO Guardian link required).
create or replace function public.b21_direct_entry_v1(
  a uuid, op uuid, p_player uuid, p_kind text, p_amount bigint, p_method text default 'cash', p_ref text default '', p_note text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.player_direct_entries;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_player is null
     or p_kind not in ('charge','receipt','credit','refund')
     or p_amount is null or p_amount not between 1 and 1000000000
     or p_method not in ('instapay','vodafone_cash','cash','bank_transfer','ledger')
     or length(trim(coalesce(p_ref, ''))) > 120
     or length(trim(coalesce(p_note, ''))) > 500 then
    raise exception 'Invalid direct billing entry' using errcode='22023';
  end if;
  if not exists (select 1 from academy.players where id = p_player and academy_id = a) then
    raise exception 'Access denied' using errcode='42501';
  end if;

  insert into academy.player_direct_entries(academy_id, player_id, kind, amount_minor, method, reference, note, created_by)
  values (a, p_player, p_kind, p_amount, p_method, trim(coalesce(p_ref, '')), trim(coalesce(p_note, '')), s)
  returning * into row_out;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'billing.direct_' || p_kind, op, jsonb_build_object('entry_id', row_out.id, 'player_id', p_player, 'amount_minor', p_amount));
  return to_jsonb(row_out);
end $$;

-- Update b21_review_proof_v1: also post to player_direct_entries when player has no Guardian billing_accounts link (Self-pay / Desk).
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
    else
      -- Self-pay or Desk-billed player without Guardian FK: post to player_direct_entries.
      insert into academy.player_direct_entries(academy_id, player_id, kind, amount_minor, method, reference, note, created_by)
      values (a, pr.player_id, 'receipt', pr.amount_minor, pr.method, pr.reference, pr.note, s);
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

-- Update b21_guardian_proofs_v1: include academy paymentSettings so parents see InstaPay/Vodafone Cash/IBAN right above Submit Proof.
create or replace function public.b21_guardian_proofs_v1(a uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  proofs_json jsonb;
  subs_json jsonb;
  settings_json jsonb;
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
           ps.status, ps.auto_renew, ps.starts_on, ps.ends_on, ps.frozen_from, ps.frozen_to,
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

  select coalesce(to_jsonb(ps), jsonb_build_object('instapay_handle','','vodafone_cash','','bank_iban','','payment_instructions',''))
    into settings_json
    from academy.academy_payment_settings ps
   where ps.academy_id = a;

  return jsonb_build_object('proofs', proofs_json, 'subscriptions', subs_json, 'paymentSettings', settings_json);
end $$;

-- Update b21_desk_context_v1: include paymentSettings, expiringSoon, auto_renew, direct ledger balances, and payer_label.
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
  collected_month bigint := 0;
  total_due bigint := 0;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);

  select coalesce(to_jsonb(ps), jsonb_build_object('instapay_handle','','vodafone_cash','','bank_iban','','payment_instructions',''))
    into settings_json
    from academy.academy_payment_settings ps
   where ps.academy_id = a;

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
        select left(inv.recipient,1)||'***@'||split_part(inv.recipient,'@',2)
        from academy.guardian_links gl
        join academy.guardian_invitations inv on inv.id = gl.invitation_id
        where gl.academy_id = a and gl.player_id = p.id and gl.state = 'active'
        limit 1
      ), null) as guardian_label,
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

  select coalesce(sum((x->>'due_minor')::bigint), 0) into total_due
  from jsonb_array_elements(players_json) x;

  return jsonb_build_object(
    'paymentSettings', settings_json,
    'plans', plans_json,
    'offers', offers_json,
    'subscriptions', subs_json,
    'expiringSoon', expiring_json,
    'proofs', proofs_json,
    'overdue', overdue_json,
    'players', players_json,
    'totals', jsonb_build_object(
      'total_due_minor', total_due,
      'collected_month_minor', collected_month,
      'overdue_count', (select count(*) from jsonb_array_elements(players_json) x where (x->>'due_minor')::bigint > 0),
      'expiring_count', jsonb_array_length(expiring_json)
    )
  );
end $$;

revoke all on function public.b21_save_payment_settings_v1(uuid,uuid,text,text,text,text) from public,anon,authenticated;
revoke all on function public.b21_manage_subscription_v1(uuid,uuid,uuid,text,uuid,boolean) from public,anon,authenticated;
revoke all on function public.b21_direct_entry_v1(uuid,uuid,uuid,text,bigint,text,text,text) from public,anon,authenticated;

grant execute on function public.b21_save_payment_settings_v1(uuid,uuid,text,text,text,text) to authenticated;
grant execute on function public.b21_manage_subscription_v1(uuid,uuid,uuid,text,uuid,boolean) to authenticated;
grant execute on function public.b21_direct_entry_v1(uuid,uuid,uuid,text,bigint,text,text,text) to authenticated;

do $$
declare definition text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into definition;
  if position('|b21_save_payment_settings_v1' in definition) = 0 then
    if position('|b21_desk_context_v1' in definition) = 0 then
      raise exception 'Expected b21_desk_context_v1 in verified_subject allowlist';
    end if;
    execute replace(
      definition,
      '|b21_desk_context_v1',
      '|b21_desk_context_v1|b21_save_payment_settings_v1|b21_manage_subscription_v1|b21_direct_entry_v1'
    );
  end if;
end $$;
