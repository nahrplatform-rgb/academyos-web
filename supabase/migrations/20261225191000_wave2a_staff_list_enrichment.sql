-- Wave 2A-2: Enrich t4_owner_list_v1 with phone, specialty, active flag, and enabled permissions count
-- so the Staff & Trainers list displays key info and 1-click actions directly on every row.

create or replace function public.t4_owner_list_v1(
  a uuid, after_id uuid default null, inspect_id uuid default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  items jsonb;
  more boolean;
  r jsonb;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);

  select jsonb_build_object('branch_id', b.id, 'branch_name', b.name)
    into r
    from academy.initial_setup z
    join academy.branches b on b.id = z.branch_id and b.academy_id = z.academy_id
   where z.academy_id = a;

  select coalesce(jsonb_agg(to_jsonb(x)), '[]') into items from (
    select
      v.id,
      v.staff_id,
      v.version,
      p.display_name,
      b.name as branch_name,
      'trainer'::text as role,
      case
        when v.state = 'pending' and v.expires_at <= now() then 'expired'
        when z.state = 'ended' then 'ended'
        else v.state
      end as state,
      case
        when inspect_id = v.id then v.recipient
        else left(v.recipient, 1) || '***@' || split_part(v.recipient, '@', 2)
      end as recipient,
      v.delivery,
      v.expires_at,
      coalesce(p.phone, '') as phone,
      coalesce(p.specialty, '') as specialty,
      coalesce(p.active, true) as active,
      (
        (case when coalesce(tp.can_record_attendance, true) then 1 else 0 end) +
        (case when coalesce(tp.can_evaluate_players, true) then 1 else 0 end) +
        (case when coalesce(tp.can_view_phone_numbers, false) then 1 else 0 end) +
        (case when coalesce(tp.can_send_group_notices, false) then 1 else 0 end) +
        (case when coalesce(tp.can_view_reports, false) then 1 else 0 end) +
        (case when coalesce(tp.can_manage_events, false) then 1 else 0 end) +
        (case when coalesce(tp.can_invite_players, false) then 1 else 0 end)
      ) as permissions_count
    from academy.trainer_invitations v
    join academy.trainer_people p on p.id = v.staff_id
    join academy.branches b on b.id = v.branch_id
    left join academy.trainer_assignments z on z.invitation_id = v.id
    left join academy.trainer_permissions tp on tp.staff_id = p.id and tp.academy_id = a
    where v.academy_id = a
      and (after_id is null or v.id > after_id)
      and (inspect_id is null or v.id = inspect_id)
    order by v.id
    limit 26
  ) x;

  if inspect_id is not null and jsonb_array_length(items) = 0 then
    raise exception 'Access denied' using errcode='42501';
  end if;

  more := jsonb_array_length(items) > 25;
  if more then items := items - 25; end if;

  return jsonb_build_object('branch', r, 'items', items, 'more', more);
end $$;
