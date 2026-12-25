-- Wave 1E: 1-Click Bulk Auto-Renew for Due Direct / Self-Pay & Monthly Subscriptions
-- Finds all active subscriptions with auto_renew = true whose ends_on <= as_of (default current_date)
-- (or session packs where sessions_used >= sessions_total), advances their period by 1 month
-- (or resets sessions_used to 0), posts the prepaid opening charge to player_direct_entries,
-- and returns the exact renewed count and total amount charged. Idempotent per (sub_id, new_starts_on).

create or replace function public.b21_bulk_renew_due_v1(
  a uuid, op uuid, p_as_of date default current_date
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='5s' set lock_timeout='2s' as $$
declare
  s text;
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

  for rec in
    select ps.*, coalesce(bp.name, 'Plan') as plan_name, coalesce(bp.kind, 'monthly_plan') as plan_kind
    from academy.player_subscriptions ps
    left join academy.billing_catalog_plans bp on bp.id = ps.plan_id
    where ps.academy_id = a
      and ps.status = 'active'
      and ps.auto_renew = true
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
      new_end := (new_start + interval '1 month' - interval '1 day')::date;
    end if;

    ref_key := 'RENEW-' || left(rec.id::text, 8) || '-' || to_char(new_start, 'YYYYMMDD');

    update academy.player_subscriptions
       set starts_on = new_start,
           ends_on = new_end,
           sessions_used = case when rec.sessions_total is not null then 0 else sessions_used end,
           updated_at = clock_timestamp()
     where id = rec.id;

    if not exists (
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

  return jsonb_build_object('as_of', as_of, 'renewed_count', renewed_count, 'total_charged', total_charged);
end $$;

grant execute on function public.b21_bulk_renew_due_v1(uuid, uuid, date) to authenticated;

do $$
declare def text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into def;
  if def not like '%b21_bulk_renew_due_v1%' then
    def := replace(def, '|b21_direct_entry_v1', '|b21_direct_entry_v1|b21_bulk_renew_due_v1');
    execute def;
  end if;
end $$;
