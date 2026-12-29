-- Part A: Player, Coach & Program Demographics / Targeting + Rich Filtering
-- Strictly additive & backward-compatible (zero DROP statements).

alter table academy.players
  add column if not exists gender text check (gender in ('male', 'female')),
  add column if not exists sport_id uuid references academy.sports(id) on delete set null,
  add column if not exists skill_level text check (skill_level in ('beginner', 'intermediate', 'advanced', 'competitive'));

alter table academy.trainer_people
  add column if not exists gender text check (gender in ('male', 'female')),
  add column if not exists sport_id uuid references academy.sports(id) on delete set null;

alter table academy.training_programs
  add column if not exists age_min integer check (age_min between 2 and 99),
  add column if not exists age_max integer check (age_max between 2 and 99),
  add column if not exists gender_group text not null default 'mixed' check (gender_group in ('mixed', 'male', 'female')),
  add column if not exists skill_level text not null default 'all' check (skill_level in ('all', 'beginner', 'intermediate', 'advanced', 'competitive'));

-- 1. Enrich i2_people_v1 with age, date_of_birth, gender, sport, skill_level + academy sports & branches
create or replace function public.i2_people_v1(
  a uuid,
  after_id uuid default null,
  query text default ''
)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text := academy.i2_owner(a);
  q text := academy.i2_normalize(query);
  items jsonb;
  ctx jsonb;
  branches jsonb;
  more boolean;
begin
  if q is null or length(q) > 160 or length(q) = 1 then
    raise exception 'Invalid search' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'academy_id', a,
    'academy_name', x.name,
    'branch_id', b.id,
    'branch_name', b.name,
    'sports', academy.enabled_sports(a)
  ) into ctx
  from academy.academies x
  join academy.initial_setup z on z.academy_id = x.id
  join academy.branches b on b.id = z.branch_id
  where x.id = a;

  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name) order by b.name), '[]'::jsonb)
    into branches
    from academy.branches b
   where b.academy_id = a and coalesce(b.active, true);

  select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into items from (
    select
      p.id,
      p.display_name,
      p.branch_id,
      b.name as branch_name,
      p.created_at,
      d.date_of_birth,
      case when d.date_of_birth is not null then extract(year from age(current_date, d.date_of_birth))::int else null end as age,
      p.gender,
      p.sport_id,
      sp.label_en as sport_name,
      sp.label_ar as sport_name_ar,
      p.skill_level
    from academy.players p
    join academy.branches b on b.id = p.branch_id
    left join academy.player_private_details d on d.player_id = p.id and d.academy_id = p.academy_id
    left join academy.sports sp on sp.id = p.sport_id
    where p.academy_id = a
      and p.archived_at is null
      and (after_id is null or p.id > after_id)
      and (
        q = ''
        or starts_with(p.normalized_name, q)
        or starts_with(academy.i2_normalize(p.alternate_name), q)
      )
    order by p.id
    limit 26
  ) r;

  more := jsonb_array_length(items) > 25;
  if more then items := items - 25; end if;

  return coalesce(ctx, '{}'::jsonb) || jsonb_build_object('branches', branches, 'items', items, 'more', more);
end $function$;

-- 2. Save player demographics (gender, primary sport, skill level, date_of_birth)
create or replace function public.i2_save_player_demographics_v1(
  a uuid,
  player uuid,
  op uuid,
  p_gender text default null,
  p_sport_id uuid default null,
  p_skill_level text default null,
  p_date_of_birth date default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text := academy.i2_owner(a);
  pl academy.players;
  clean_gender text := nullif(trim(coalesce(p_gender, '')), '');
  clean_level text := nullif(trim(coalesce(p_skill_level, '')), '');
begin
  if a is null or player is null or op is null then
    raise exception 'Invalid demographics update' using errcode = '22023';
  end if;
  if clean_gender is not null and clean_gender not in ('male', 'female') then
    raise exception 'Invalid gender' using errcode = '22023';
  end if;
  if clean_level is not null and clean_level not in ('beginner', 'intermediate', 'advanced', 'competitive') then
    raise exception 'Invalid skill level' using errcode = '22023';
  end if;
  if p_date_of_birth is not null and (p_date_of_birth < date '1920-01-01' or p_date_of_birth > current_date) then
    raise exception 'Invalid date of birth' using errcode = '22023';
  end if;
  if p_sport_id is not null and not exists (select 1 from academy.sports sp where sp.id = p_sport_id and sp.academy_id = a) then
    raise exception 'Invalid sport' using errcode = '22023';
  end if;

  select * into pl from academy.players where id = player and academy_id = a for update;
  if not found then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  update academy.players
     set gender = clean_gender,
         sport_id = p_sport_id,
         skill_level = clean_level
   where id = player and academy_id = a;

  if p_date_of_birth is not null then
    insert into academy.player_private_details (player_id, academy_id, version, date_of_birth)
    values (player, a, 1, p_date_of_birth)
    on conflict (player_id) do update
      set date_of_birth = excluded.date_of_birth,
          version = academy.player_private_details.version + 1;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (
    s, a, 'player.demographics_updated', op,
    jsonb_build_object('player_id', player, 'gender', clean_gender, 'sport_id', p_sport_id, 'skill_level', clean_level, 'date_of_birth', p_date_of_birth)
  );

  return jsonb_build_object(
    'id', player,
    'gender', clean_gender,
    'sport_id', p_sport_id,
    'skill_level', clean_level,
    'date_of_birth', p_date_of_birth,
    'age', case when p_date_of_birth is not null then extract(year from age(current_date, p_date_of_birth))::int else null end
  );
end $function$;

grant execute on function public.i2_save_player_demographics_v1(uuid, uuid, uuid, text, uuid, text, date) to authenticated;

-- 3. Enrich t4_owner_list_v1 & t4_staff_details_v1 + add t4_update_profile_v2
create or replace function public.t4_owner_list_v1(
  a uuid,
  after_id uuid default null,
  inspect_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text;
  items jsonb;
  branches jsonb;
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

  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name) order by b.name), '[]'::jsonb)
    into branches
    from academy.branches b
   where b.academy_id = a and coalesce(b.active, true);

  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into items from (
    select
      v.id,
      v.staff_id,
      v.version,
      p.display_name,
      v.branch_id,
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
      p.gender,
      p.sport_id,
      sp.label_en as sport_name,
      sp.label_ar as sport_name_ar,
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
    left join academy.sports sp on sp.id = p.sport_id
    left join academy.trainer_assignments z on z.invitation_id = v.id
    left join academy.trainer_permissions tp on tp.staff_id = p.id and tp.academy_id = a
    where v.academy_id = a
      and (after_id is null or v.id > after_id)
      and (inspect_id is null or v.id = inspect_id)
    order by v.id
    limit 26
  ) x;

  if inspect_id is not null and jsonb_array_length(items) = 0 then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  more := jsonb_array_length(items) > 25;
  if more then items := items - 25; end if;

  return jsonb_build_object(
    'branch', r,
    'branches', branches,
    'sports', academy.enabled_sports(a),
    'items', items,
    'more', more
  );
end $function$;

create or replace function public.t4_staff_details_v1(a uuid, invitation uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text;
  res jsonb;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or invitation is null then
    raise exception 'Invalid staff lookup' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'invitationId', inv.id,
    'staffId', tp.id,
    'displayName', tp.display_name,
    'phone', tp.phone,
    'specialty', tp.specialty,
    'bio', tp.bio,
    'active', tp.active,
    'gender', tp.gender,
    'sportId', tp.sport_id,
    'permissions', jsonb_build_object(
      'can_record_attendance', coalesce(perm.can_record_attendance, true),
      'can_evaluate_players', coalesce(perm.can_evaluate_players, true),
      'can_view_phone_numbers', coalesce(perm.can_view_phone_numbers, false),
      'can_send_group_notices', coalesce(perm.can_send_group_notices, false),
      'can_view_reports', coalesce(perm.can_view_reports, false),
      'can_manage_events', coalesce(perm.can_manage_events, false),
      'can_invite_players', coalesce(perm.can_invite_players, false)
    )
  ) into res
  from academy.trainer_invitations inv
  join academy.trainer_people tp on tp.id = inv.staff_id and tp.academy_id = inv.academy_id
  left join academy.trainer_permissions perm on perm.staff_id = tp.id and perm.academy_id = tp.academy_id
  where inv.id = invitation and inv.academy_id = a;

  if res is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return res;
end $function$;

create or replace function public.t4_update_profile_v2(
  a uuid,
  op uuid,
  invitation uuid,
  p_display_name text,
  p_phone text default '',
  p_specialty text default '',
  p_bio text default '',
  p_active boolean default true,
  p_permissions jsonb default '{}'::jsonb,
  p_gender text default null,
  p_sport_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text;
  fp text;
  prior academy.trainer_operations;
  sid uuid;
  res jsonb;
  clean_gender text := nullif(trim(coalesce(p_gender, '')), '');
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or invitation is null
     or p_display_name is null or length(trim(p_display_name)) not between 1 and 160
     or p_phone is null or length(trim(p_phone)) > 40
     or p_specialty is null or length(trim(p_specialty)) > 120
     or p_bio is null or length(trim(p_bio)) > 500
     or p_active is null or p_permissions is null or jsonb_typeof(p_permissions) <> 'object'
     or (clean_gender is not null and clean_gender not in ('male', 'female')) then
    raise exception 'Invalid coach profile update' using errcode = '22023';
  end if;

  if p_sport_id is not null and not exists (select 1 from academy.sports sp where sp.id = p_sport_id and sp.academy_id = a) then
    raise exception 'Invalid sport' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('trainer-op:' || s || ':' || op::text, 0));
  fp := encode(extensions.digest(jsonb_build_array('update-profile-v2', a, invitation, trim(p_display_name), trim(p_phone), trim(p_specialty), trim(p_bio), p_active, p_permissions, clean_gender, p_sport_id)::text, 'sha256'), 'hex');
  select * into prior from academy.trainer_operations where actor = s and id = op;
  if found then
    if prior.academy_id <> a or prior.fingerprint is distinct from fp then
      raise exception 'Operation conflict' using errcode = '23505';
    end if;
    return prior.result;
  end if;

  select inv.staff_id into sid
  from academy.trainer_invitations inv
  where inv.id = invitation and inv.academy_id = a
  for update;
  if sid is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  update academy.trainer_people
     set display_name = trim(p_display_name),
         phone = trim(p_phone),
         specialty = trim(p_specialty),
         bio = trim(p_bio),
         active = p_active,
         gender = clean_gender,
         sport_id = p_sport_id
   where id = sid and academy_id = a;

  insert into academy.trainer_permissions (
    staff_id, academy_id,
    can_record_attendance, can_evaluate_players, can_view_phone_numbers,
    can_send_group_notices, can_view_reports, can_manage_events, can_invite_players,
    updated_by, updated_at
  ) values (
    sid, a,
    coalesce((p_permissions->>'can_record_attendance')::boolean, true),
    coalesce((p_permissions->>'can_evaluate_players')::boolean, true),
    coalesce((p_permissions->>'can_view_phone_numbers')::boolean, false),
    coalesce((p_permissions->>'can_send_group_notices')::boolean, false),
    coalesce((p_permissions->>'can_view_reports')::boolean, false),
    coalesce((p_permissions->>'can_manage_events')::boolean, false),
    coalesce((p_permissions->>'can_invite_players')::boolean, false),
    s, clock_timestamp()
  )
  on conflict (staff_id) do update set
    can_record_attendance = excluded.can_record_attendance,
    can_evaluate_players = excluded.can_evaluate_players,
    can_view_phone_numbers = excluded.can_view_phone_numbers,
    can_send_group_notices = excluded.can_send_group_notices,
    can_view_reports = excluded.can_view_reports,
    can_manage_events = excluded.can_manage_events,
    can_invite_players = excluded.can_invite_players,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;

  res := public.t4_staff_details_v1(a, invitation);
  insert into academy.trainer_operations(actor, id, academy_id, invitation_id, fingerprint, result)
  values (s, op, a, invitation, fp, res);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'trainer.profile_updated', op, jsonb_build_object('staff_id', sid, 'active', p_active, 'gender', clean_gender, 'sport_id', p_sport_id));
  return res;
end $function$;

grant execute on function public.t4_update_profile_v2(uuid, uuid, uuid, text, text, text, text, boolean, jsonb, text, uuid) to authenticated;

-- 4. Enrich p5_list_v1, p5_waitlist_list_v1 + add p5_update_v2 with target group fields
create or replace function public.p5_list_v1(a uuid, after_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '4s'
set lock_timeout to '2s'
as $function$
declare
  ctx jsonb := academy.p5_context(a);
  branches jsonb;
  items jsonb;
  more boolean;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name) order by b.name), '[]'::jsonb)
    into branches
    from academy.branches b
   where b.academy_id = a and coalesce(b.active, true);

  select coalesce(jsonb_agg(
    academy.p5_projection(q) || jsonb_build_object(
      'active', coalesce(q.active, true),
      'archived_at', q.archived_at,
      'branch_id', q.branch_id,
      'branch_name', coalesce((select b.name from academy.branches b where b.id = q.branch_id), ''),
      'age_min', q.age_min,
      'age_max', q.age_max,
      'gender_group', coalesce(q.gender_group, 'mixed'),
      'skill_level', coalesce(q.skill_level, 'all'),
      'published_count', (
        select count(*)::int
        from academy.publication_heads h
        join academy.publication_events e on e.id = h.event_id
        where h.academy_id = a and h.program_id = q.id and e.published
      ),
      'upcoming_count', (
        select count(*)::int
        from academy.training_dates td
        where td.academy_id = a and td.program_id = q.id and not td.canceled and td.local_date >= current_date
      ),
      'next_session_day', (
        select min(td.local_date)
        from academy.training_dates td
        where td.academy_id = a and td.program_id = q.id and not td.canceled and td.local_date >= current_date
      ),
      'coach_name', coalesce(
        (
          select tp.display_name
          from academy.date_plans dp
          join academy.trainer_people tp on tp.id = dp.trainer_id
          where dp.academy_id = a and dp.program_id = q.id and dp.trainer_id is not null
          order by (dp.local_date >= current_date) desc, dp.local_date desc
          limit 1
        ),
        (
          select tp.display_name
          from academy.publication_events pe
          join academy.trainer_people tp on tp.id = pe.trainer_id
          where pe.academy_id = a and pe.program_id = q.id and pe.trainer_id is not null
          order by pe.day desc
          limit 1
        )
      ),
      'roster_count', coalesce(
        (
          select dp.roster_count
          from academy.date_plans dp
          where dp.academy_id = a and dp.program_id = q.id
          order by (dp.local_date >= current_date) desc, dp.local_date desc
          limit 1
        ),
        (
          select pe.roster_count
          from academy.publication_events pe
          where pe.academy_id = a and pe.program_id = q.id
          order by pe.day desc
          limit 1
        ),
        0
      ),
      'capacity', coalesce(
        (
          select dp.capacity
          from academy.date_plans dp
          where dp.academy_id = a and dp.program_id = q.id
          order by (dp.local_date >= current_date) desc, dp.local_date desc
          limit 1
        ),
        q.default_capacity,
        18
      ),
      'waitlist_count', (
        select count(*)::int
        from academy.program_waitlist pw
        where pw.academy_id = a and pw.program_id = q.id and pw.status = 'waiting'
      ),
      'can_delete', (
        not exists (select 1 from academy.publication_events pe where pe.academy_id = a and pe.program_id = q.id)
        and not exists (select 1 from academy.attendance_marks am where am.academy_id = a and am.program_id = q.id)
        and not exists (select 1 from academy.compensation_coverage cc where cc.academy_id = a and cc.program_id = q.id)
      )
    )
  ), '[]'::jsonb)
    into items
    from (
      select p.*
      from academy.training_programs p
      where p.academy_id = a and (after_id is null or p.id > after_id)
      order by p.id
      limit 26
    ) q;

  more := jsonb_array_length(items) > 25;
  if more then items := items - 25; end if;

  return jsonb_build_object(
    'context', ctx || jsonb_build_object('sports', academy.enabled_sports(a), 'branches', branches),
    'items', items,
    'more', more
  );
end $function$;

create or replace function public.p5_waitlist_list_v1(a uuid, program uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text;
  pr academy.training_programs;
  entries jsonb;
  eligible jsonb;
begin
  s := academy.i2_owner(a);
  if a is null or program is null then
    raise exception 'Invalid waitlist lookup' using errcode = '22023';
  end if;

  select * into pr from academy.training_programs where id = program and academy_id = a;
  if not found then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]'::jsonb) into entries from (
    select w.id, w.player_id, p.display_name as player_name, w.status, w.note, w.created_at
    from academy.program_waitlist w
    join academy.players p on p.id = w.player_id
    where w.academy_id = a and w.program_id = program and w.status = 'waiting'
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name), '[]'::jsonb) into eligible from (
    select p.id, p.display_name
    from academy.players p
    where p.academy_id = a and p.archived_at is null
      and not exists (
        select 1 from academy.program_waitlist w
        where w.academy_id = a and w.program_id = program and w.player_id = p.id and w.status = 'waiting'
      )
    limit 200
  ) x;

  return jsonb_build_object(
    'program', jsonb_build_object(
      'id', pr.id,
      'name', pr.definition->>'name',
      'active', pr.active,
      'defaultCapacity', pr.default_capacity,
      'notes', pr.notes,
      'ageMin', pr.age_min,
      'ageMax', pr.age_max,
      'genderGroup', coalesce(pr.gender_group, 'mixed'),
      'skillLevel', coalesce(pr.skill_level, 'all'),
      'version', pr.version
    ),
    'entries', entries,
    'eligiblePlayers', eligible
  );
end $function$;

create or replace function public.p5_update_v2(
  a uuid,
  op uuid,
  program uuid,
  p_name text,
  p_active boolean default true,
  p_default_capacity integer default null,
  p_notes text default '',
  p_age_min integer default null,
  p_age_max integer default null,
  p_gender_group text default 'mixed',
  p_skill_level text default 'all'
)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  s text;
  pr academy.training_programs;
  clean_gender text := coalesce(nullif(trim(coalesce(p_gender_group, '')), ''), 'mixed');
  clean_level text := coalesce(nullif(trim(coalesce(p_skill_level, '')), ''), 'all');
begin
  s := academy.i2_owner(a);
  if a is null or op is null or program is null
     or p_name is null or length(trim(p_name)) not between 1 and 160
     or p_active is null
     or (p_default_capacity is not null and p_default_capacity not between 1 and 500)
     or p_notes is null or length(trim(p_notes)) > 500
     or (p_age_min is not null and p_age_min not between 2 and 99)
     or (p_age_max is not null and p_age_max not between 2 and 99)
     or (p_age_min is not null and p_age_max is not null and p_age_min > p_age_max)
     or clean_gender not in ('mixed', 'male', 'female')
     or clean_level not in ('all', 'beginner', 'intermediate', 'advanced', 'competitive') then
    raise exception 'Invalid program update' using errcode = '22023';
  end if;

  select * into pr from academy.training_programs where id = program and academy_id = a for update;
  if not found then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  update academy.training_programs
     set definition = jsonb_set(definition, '{name}', to_jsonb(trim(p_name))),
         active = p_active,
         default_capacity = p_default_capacity,
         notes = trim(p_notes),
         age_min = p_age_min,
         age_max = p_age_max,
         gender_group = clean_gender,
         skill_level = clean_level,
         version = version + 1
   where id = program and academy_id = a
   returning * into pr;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (
    s, a, 'program.updated', op,
    jsonb_build_object('program_id', program, 'name', trim(p_name), 'active', p_active, 'default_capacity', p_default_capacity, 'age_min', p_age_min, 'age_max', p_age_max, 'gender_group', clean_gender, 'skill_level', clean_level)
  );

  return jsonb_build_object(
    'id', pr.id,
    'name', pr.definition->>'name',
    'active', pr.active,
    'defaultCapacity', pr.default_capacity,
    'notes', pr.notes,
    'ageMin', pr.age_min,
    'ageMax', pr.age_max,
    'genderGroup', pr.gender_group,
    'skillLevel', pr.skill_level,
    'version', pr.version
  );
end $function$;

grant execute on function public.p5_update_v2(uuid, uuid, uuid, text, boolean, integer, text, integer, integer, text, text) to authenticated;

-- 5. Enrich q6_candidates_v1 with age, gender, sport, skill_level (players) and gender, specialty, sport (coaches)
create or replace function public.q6_candidates_v1(
  a uuid,
  p uuid,
  day date,
  kind text,
  query text default '',
  after_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
set statement_timeout to '3s'
set lock_timeout to '2s'
as $function$
declare
  d academy.training_dates := academy.q6_target(a, p, day);
  ctx jsonb := academy.p5_context(a);
  items jsonb;
  more boolean;
begin
  if kind not in ('trainer', 'player') or query is null or length(query) > 80 then
    raise exception 'Invalid search' using errcode = '22023';
  end if;

  if kind = 'trainer' then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.id), '[]'::jsonb) into items from (
      select
        x.id,
        x.display_name as name,
        x.gender,
        coalesce(x.specialty, '') as specialty,
        x.sport_id,
        sp.label_en as sport_name,
        sp.label_ar as sport_name_ar
      from academy.trainer_people x
      left join academy.sports sp on sp.id = x.sport_id
      where x.academy_id = a
        and (after_id is null or x.id > after_id)
        and position(lower(trim(query)) in lower(x.display_name)) > 0
        and academy.q6_eligible(a, (ctx->>'branch_id')::uuid, x.id)
      order by x.id
      limit 101
    ) q;
    more := jsonb_array_length(items) > 100;
    if more then items := items - 100; end if;
  else
    select coalesce(jsonb_agg(to_jsonb(q) order by q.id), '[]'::jsonb) into items from (
      select
        x.id,
        x.display_name as name,
        exists(
          select 1 from academy.date_rosters r
          where r.academy_id = a and r.program_id = p and r.local_date = day and r.player_id = x.id
        ) as enrolled,
        pd.date_of_birth,
        case when pd.date_of_birth is not null then extract(year from age(current_date, pd.date_of_birth))::int else null end as age,
        x.gender,
        x.sport_id,
        sp.label_en as sport_name,
        sp.label_ar as sport_name_ar,
        x.skill_level
      from academy.players x
      left join academy.player_private_details pd on pd.player_id = x.id and pd.academy_id = x.academy_id
      left join academy.sports sp on sp.id = x.sport_id
      where x.academy_id = a
        and x.archived_at is null
        and x.branch_id = (ctx->>'branch_id')::uuid
        and (after_id is null or x.id > after_id)
        and position(lower(trim(query)) in lower(x.display_name)) > 0
      order by x.id
      limit 101
    ) q;
    more := jsonb_array_length(items) > 100;
    if more then items := items - 100; end if;
  end if;

  return jsonb_build_object('items', items, 'more', more);
end $function$;

-- 6. Allowlist the 3 new RPCs in academy.verified_subject()
create or replace function academy.verified_subject()
returns text
language plpgsql
stable
set search_path to ''
as $function$
declare claims jsonb := auth.jwt(); headers jsonb; proof jsonb; path text; method text;
begin
 if claims->>'iss' is distinct from 'https://immune-grizzly-7875.clerk.accounts.dev'
    or coalesce(claims->>'sub','') !~ '^user_[a-zA-Z0-9_]+$'
    or claims->>'role' is distinct from 'authenticated' then
   raise exception 'Invalid identity' using errcode = '42501';
 end if;
 path := current_setting('request.path',true);
 method := current_setting('request.method',true);
 if method is distinct from 'POST' or path is null or path !~ '^/rpc/(m1_context_v1|m1_platform_list_v1|m1_setup_v1|m1_operation_v1|m1_create_v1|m1_save_setup_v1|m1_manage_invitation_v1|m1_invitation_v1|bootstrap_identity_v1|my_academy_memberships_v1|x30_create_demo|x30_use_invitation|x30_hold_demo|x30_delete_demo|x30_prepare_demo_delivery|x30_set_demo_delivery|x30_plan_change_context|x30_plan_change_v1|x30_benefit_migration_v1|x30_benefit_migration_context|x30_commercial_completion_context|x30_commercial_completion_v1|x30_demo_context|x30_demo_lifecycle_v1|i2_people_v1|i2_candidates_v1|i2_profile_v1|i2_register_v2|i2_find_member_v1|i2_private_photo_v1|i2_save_private_photo_v1|i2_private_profile_v1|i2_save_private_profile_v1|i2_archived_people_v1|i2_private_profile_v2|i2_save_private_profile_v2|i2_set_player_archived_v1|i2_correct_player_names_v1|i2_save_player_demographics_v1|x25_variant_v1|x25_storage_exists_v1|x25_query_v1|x25_command_v1|x25_purge_receipts_v1|support_list_tickets_v1|support_list_messages_v1|support_create_ticket_v1|support_reply_v1|support_resolve_v1|support_reopen_v1|support_operation_v1|x30_commercial_audit|x30_demo_issue_verification_v1|x30_demo_confirm_verification_v1|x30_convert_demo_v2|x30_build_export_payload_v1|x30_set_catalog_provider_ids_v1|x_appearance_get_v1|x_appearance_save_v1|x23_context_v1|x23_command_v1|x23_operation_v1|c22_staff_context_v1|c22_staff_command_v1|c22_period_context_v1|c22_payslip_v1|c22_context_v1|c22_command_v1|c22_operation_v1|f21_players_v1|b21_desk_context_v1|b21_save_payment_settings_v1|b21_manage_subscription_v1|b21_direct_entry_v1|b21_bulk_renew_due_v1|b21_save_plan_v1|b21_save_offer_v1|b21_set_self_pay_v1|b21_assign_subscription_v1|b21_freeze_subscription_v1|b21_submit_proof_v1|b21_review_proof_v1|b21_guardian_proofs_v1|f21_payers_v1|f21_grants_v1|f21_preview_v1|f21_command_v1|f21_operation_v1|f21_statement_v1|i2_register_v1|i2_operation_v1|g3_owner_list_v1|p26_submit_v1|p26_withdraw_v1|p26_list_v1|p26_subsystem_update_v1|p26_decide_v1|p26_owner_overview_v1|p26_operation_v1|g3_command_v1|g3_operation_v1|g3_invitation_v1|g3_links_v1|t4_owner_list_v1|t4_staff_details_v1|t4_update_profile_v1|t4_update_profile_v2|t4_reactivate_v1|t4_my_permissions_v1|o2_readiness_v1|o2_ops_context_v1|o2_save_branch_v1|o2_save_facility_v1|o2_save_extra_session_v1|o2_cancel_extra_session_v1|p5_update_v1|p5_update_v2|p5_archive_v1|p5_delete_v1|p5_waitlist_list_v1|p5_waitlist_manage_v1|t4_command_v1|t4_operation_v1|t4_invitation_v1|t4_profile_v1|p5_list_v1|p5_preview_v1|p5_create_v1|p5_read_v1|p5_step_v1|p5_operation_v1|p5_dates_v1|q6_read_v1|q6_candidates_v1|q6_review_v1|q6_save_v1|q6_operation_v1|r7_create_v1|r7_list_v1|r7_read_v1|r7_change_v1|r7_operation_v1|s8_create_v1|s8_read_v1|s8_jobs_v1|s8_change_v1|s8_operation_v1|s8_owner_dates_v1|s8_schedule_v1|s8_roster_v1|q6_review_v2|q6_save_v2|t9_read_v1|t9_review_v1|t9_save_v1|t9_operation_v1|x21_workspace_key_v1|x21_workspace_transfer_v1|x20_register_download_v1|a10_roster_v1|a10_history_v1|a10_mark_v1|x16_owner_current_calendar_v1|x15_owner_calendar_v1|x15_trainer_calendar_v1|x15_guardian_calendar_v1|x15_owner_home_v1|x15_trainer_home_v1|x15_guardian_home_v1|x23_owner_register_key_v2|x19_owner_register_key_v1|x20_register_dispatch_v1|a10_register_v1|a10_operation_v1|b11_links_v1|b11_schedule_v1|b11_detail_v1|c12_context_v1|c12_list_v1|c12_detail_v1|c12_history_v1|c12_submit_v1|c12_decide_v1|c12_operation_v1|q13_context_v1|q13_sessions_v1|q13_card_v1|q13_card_change_v1|q13_window_change_v1|q13_resolve_v1|q13_capture_v1|q13_operation_v1|e14_context_v1|e14_sessions_v1|e14_roster_v1|e14_queue_v1|e14_detail_v1|e14_command_v1|e14_operation_v1|e14_history_v1|e14_links_v1|e14_family_list_v1|e14_family_detail_v1)$' then
   raise exception 'Gateway required' using errcode='42501';
 end if;
 headers := nullif(current_setting('request.headers',true),'')::jsonb;
 if coalesce(length(headers->>'x-academyos-gateway'),0) not between 1 and 1024 then
   raise exception 'Gateway required' using errcode='42501';
 end if;
 proof := (headers->>'x-academyos-gateway')::jsonb;
 if academy.m1_proof(proof,'gateway',method||':'||path) is distinct from claims->>'sub' then
   raise exception 'Gateway required' using errcode='42501';
 end if;
 return claims->>'sub';
exception when invalid_text_representation or numeric_value_out_of_range then
 raise exception 'Gateway required' using errcode='42501';
end;
$function$;
