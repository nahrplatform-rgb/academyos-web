-- Staff & Programs Editability (Closes APP_MAP read-only gaps & Capteny competitive parity)
-- 1. Editable coach profiles (phone, specialty, bio, active toggle) + 7 granular per-coach permissions.
-- 2. Editable programs (name, active toggle, default_capacity, notes) + program waiting lists.

alter table academy.trainer_people
  add column if not exists phone text not null default '' check (length(phone) <= 40),
  add column if not exists specialty text not null default '' check (length(specialty) <= 120),
  add column if not exists bio text not null default '' check (length(bio) <= 500),
  add column if not exists active boolean not null default true;

create table if not exists academy.trainer_permissions (
  staff_id uuid primary key,
  academy_id uuid not null references academy.academies(id),
  can_record_attendance boolean not null default true,
  can_evaluate_players boolean not null default true,
  can_view_phone_numbers boolean not null default false,
  can_send_group_notices boolean not null default false,
  can_view_reports boolean not null default false,
  can_manage_events boolean not null default false,
  can_invite_players boolean not null default false,
  updated_by text,
  updated_at timestamptz not null default clock_timestamp(),
  foreign key (staff_id, academy_id) references academy.trainer_people(id, academy_id) on delete cascade
);

alter table academy.training_programs
  add column if not exists active boolean not null default true,
  add column if not exists default_capacity integer check (default_capacity is null or default_capacity between 1 and 500),
  add column if not exists notes text not null default '' check (length(notes) <= 500);

create table if not exists academy.program_waitlist (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  program_id uuid not null,
  player_id uuid not null references academy.players(id),
  status text not null default 'waiting' check (status in ('waiting','promoted','removed')),
  note text not null default '' check (length(note) <= 300),
  created_by text not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  foreign key (program_id, academy_id) references academy.training_programs(id, academy_id) on delete cascade
);

create unique index if not exists idx_program_waitlist_one_waiting
  on academy.program_waitlist(academy_id, program_id, player_id)
  where status = 'waiting';
create index if not exists idx_program_waitlist_program
  on academy.program_waitlist(academy_id, program_id, created_at);

do $$declare t text;begin foreach t in array array['trainer_permissions','program_waitlist'] loop
  execute format('alter table academy.%I enable row level security', t);
  execute format('revoke all on academy.%I from public,anon,authenticated', t);
end loop;end$$;

-- 1. Owner reads editable coach profile + 7 granular permissions.
create or replace function public.t4_staff_details_v1(a uuid, invitation uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  res jsonb;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or invitation is null then
    raise exception 'Invalid staff lookup' using errcode='22023';
  end if;

  select jsonb_build_object(
    'invitationId', inv.id,
    'staffId', tp.id,
    'displayName', tp.display_name,
    'phone', tp.phone,
    'specialty', tp.specialty,
    'bio', tp.bio,
    'active', tp.active,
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
    raise exception 'Access denied' using errcode='42501';
  end if;
  return res;
end $$;

-- 2. Owner updates coach profile, active toggle, and 7 granular permissions idempotently.
create or replace function public.t4_update_profile_v1(
  a uuid,
  op uuid,
  invitation uuid,
  p_display_name text,
  p_phone text default '',
  p_specialty text default '',
  p_bio text default '',
  p_active boolean default true,
  p_permissions jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  fp text;
  prior academy.trainer_operations;
  sid uuid;
  res jsonb;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or invitation is null
     or p_display_name is null or length(trim(p_display_name)) not between 1 and 160
     or p_phone is null or length(trim(p_phone)) > 40
     or p_specialty is null or length(trim(p_specialty)) > 120
     or p_bio is null or length(trim(p_bio)) > 500
     or p_active is null or p_permissions is null or jsonb_typeof(p_permissions) <> 'object' then
    raise exception 'Invalid coach profile update' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('trainer-op:'||s||':'||op::text, 0));
  fp := encode(extensions.digest(jsonb_build_array('update-profile', a, invitation, trim(p_display_name), trim(p_phone), trim(p_specialty), trim(p_bio), p_active, p_permissions)::text, 'sha256'), 'hex');
  select * into prior from academy.trainer_operations where actor = s and id = op;
  if found then
    if prior.academy_id <> a or prior.fingerprint is distinct from fp then
      raise exception 'Operation conflict' using errcode='23505';
    end if;
    return prior.result;
  end if;

  select inv.staff_id into sid
  from academy.trainer_invitations inv
  where inv.id = invitation and inv.academy_id = a
  for update;
  if sid is null then
    raise exception 'Access denied' using errcode='42501';
  end if;

  update academy.trainer_people
     set display_name = trim(p_display_name),
         phone = trim(p_phone),
         specialty = trim(p_specialty),
         bio = trim(p_bio),
         active = p_active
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
  values (s, a, 'trainer.profile_updated', op, jsonb_build_object('staff_id', sid, 'active', p_active));
  return res;
end $$;

-- 3. Owner updates program name, active toggle, default capacity, and notes.
create or replace function public.p5_update_v1(
  a uuid,
  op uuid,
  program uuid,
  p_name text,
  p_active boolean default true,
  p_default_capacity integer default null,
  p_notes text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  pr academy.training_programs;
begin
  s := academy.i2_owner(a);
  if a is null or op is null or program is null
     or p_name is null or length(trim(p_name)) not between 1 and 160
     or p_active is null
     or (p_default_capacity is not null and p_default_capacity not between 1 and 500)
     or p_notes is null or length(trim(p_notes)) > 500 then
    raise exception 'Invalid program update' using errcode='22023';
  end if;

  select * into pr from academy.training_programs where id = program and academy_id = a for update;
  if not found then
    raise exception 'Access denied' using errcode='42501';
  end if;

  update academy.training_programs
     set definition = jsonb_set(definition, '{name}', to_jsonb(trim(p_name))),
         active = p_active,
         default_capacity = p_default_capacity,
         notes = trim(p_notes),
         version = version + 1
   where id = program and academy_id = a
   returning * into pr;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'program.updated', op, jsonb_build_object('program_id', program, 'name', trim(p_name), 'active', p_active, 'default_capacity', p_default_capacity));

  return jsonb_build_object(
    'id', pr.id,
    'name', pr.definition->>'name',
    'active', pr.active,
    'defaultCapacity', pr.default_capacity,
    'notes', pr.notes,
    'version', pr.version
  );
end $$;

-- 4. Owner reads program metadata + waiting list + eligible players to add.
create or replace function public.p5_waitlist_list_v1(a uuid, program uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  pr academy.training_programs;
  entries jsonb;
  eligible jsonb;
begin
  s := academy.i2_owner(a);
  if a is null or program is null then
    raise exception 'Invalid waitlist lookup' using errcode='22023';
  end if;

  select * into pr from academy.training_programs where id = program and academy_id = a;
  if not found then
    raise exception 'Access denied' using errcode='42501';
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
      'version', pr.version
    ),
    'entries', entries,
    'eligiblePlayers', eligible
  );
end $$;

-- 5. Owner adds, promotes, or removes a player on a program waiting list.
create or replace function public.p5_waitlist_manage_v1(
  a uuid,
  op uuid,
  program uuid,
  act text,
  player uuid default null,
  entry uuid default null,
  p_note text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
begin
  s := academy.i2_owner(a);
  if a is null or op is null or program is null or act not in ('add','promote','remove')
     or p_note is null or length(trim(p_note)) > 300 then
    raise exception 'Invalid waitlist action' using errcode='22023';
  end if;

  if not exists (select 1 from academy.training_programs where id = program and academy_id = a) then
    raise exception 'Access denied' using errcode='42501';
  end if;

  if act = 'add' then
    if player is null or not exists (select 1 from academy.players where id = player and academy_id = a and archived_at is null) then
      raise exception 'Invalid player' using errcode='22023';
    end if;
    insert into academy.program_waitlist(academy_id, program_id, player_id, status, note, created_by)
    values (a, program, player, 'waiting', trim(p_note), s)
    on conflict (academy_id, program_id, player_id) where status = 'waiting' do update
      set note = excluded.note, updated_at = clock_timestamp();
    insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (s, a, 'program.waitlist_added', op, jsonb_build_object('program_id', program, 'player_id', player));
  else
    if entry is null then
      raise exception 'Invalid waitlist entry' using errcode='22023';
    end if;
    update academy.program_waitlist
       set status = case when act = 'promote' then 'promoted' else 'removed' end,
           updated_at = clock_timestamp()
     where id = entry and academy_id = a and program_id = program and status = 'waiting';
    insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (s, a, 'program.waitlist_' || act, op, jsonb_build_object('program_id', program, 'entry_id', entry));
  end if;

  return public.p5_waitlist_list_v1(a, program);
end $$;

revoke all on function public.t4_staff_details_v1(uuid,uuid) from public,anon,authenticated;
revoke all on function public.t4_update_profile_v1(uuid,uuid,uuid,text,text,text,text,boolean,jsonb) from public,anon,authenticated;
revoke all on function public.p5_update_v1(uuid,uuid,uuid,text,boolean,integer,text) from public,anon,authenticated;
revoke all on function public.p5_waitlist_list_v1(uuid,uuid) from public,anon,authenticated;
revoke all on function public.p5_waitlist_manage_v1(uuid,uuid,uuid,text,uuid,uuid,text) from public,anon,authenticated;

grant execute on function public.t4_staff_details_v1(uuid,uuid) to authenticated;
grant execute on function public.t4_update_profile_v1(uuid,uuid,uuid,text,text,text,text,boolean,jsonb) to authenticated;
grant execute on function public.p5_update_v1(uuid,uuid,uuid,text,boolean,integer,text) to authenticated;
grant execute on function public.p5_waitlist_list_v1(uuid,uuid) to authenticated;
grant execute on function public.p5_waitlist_manage_v1(uuid,uuid,uuid,text,uuid,uuid,text) to authenticated;

-- Register all 5 new RPCs in academy.verified_subject() allowlist.
do $$
declare definition text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into definition;
  if position('|t4_staff_details_v1' in definition) = 0 then
    if position('|t4_owner_list_v1' in definition) = 0 then
      raise exception 'Expected t4_owner_list_v1 in verified_subject allowlist';
    end if;
    execute replace(
      definition,
      '|t4_owner_list_v1',
      '|t4_owner_list_v1|t4_staff_details_v1|t4_update_profile_v1|p5_update_v1|p5_waitlist_list_v1|p5_waitlist_manage_v1'
    );
  end if;
end $$;
