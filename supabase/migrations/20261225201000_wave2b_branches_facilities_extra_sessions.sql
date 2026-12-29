-- Wave 2B: Branches & Facilities (Pitches/Courts), Pitch + Coach Double-Booking Guard,
-- and Extra / Makeup / Match / Private Sessions with automatic Trainer Pay sync.

alter table academy.branches
  add column if not exists address text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists maps_url text not null default '',
  add column if not exists active boolean not null default true;

create table if not exists academy.facilities (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id) on delete cascade,
  branch_id uuid not null references academy.branches(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  sport text not null default '' check (length(sport) <= 80),
  capacity integer not null default 20 check (capacity between 1 and 500),
  active boolean not null default true,
  created_by text not null default '',
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);

create index if not exists idx_facilities_academy on academy.facilities(academy_id, branch_id);

create table if not exists academy.extra_sessions (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id) on delete cascade,
  branch_id uuid not null references academy.branches(id) on delete cascade,
  facility_id uuid references academy.facilities(id) on delete set null,
  program_id uuid references academy.training_programs(id) on delete set null,
  trainer_id uuid references academy.trainer_people(id) on delete set null,
  publication_event_id uuid references academy.publication_events(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 160),
  kind text not null default 'makeup' check (kind in ('makeup','friendly_match','private','trial')),
  day date not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'scheduled' check (status in ('scheduled','cancelled')),
  created_by text not null default '',
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);

create index if not exists idx_extra_sessions_academy_day on academy.extra_sessions(academy_id, day);
create index if not exists idx_extra_sessions_facility on academy.extra_sessions(facility_id, starts_at, ends_at) where status = 'scheduled';
create index if not exists idx_extra_sessions_trainer on academy.extra_sessions(trainer_id, starts_at, ends_at) where status = 'scheduled';

do $$ declare tbl text;
begin
  foreach tbl in array array['facilities','extra_sessions'] loop
    execute format('alter table academy.%I enable row level security', tbl);
    execute format('revoke all on academy.%I from public, anon, authenticated', tbl);
  end loop;
end $$;

-- 1. Read Ops Context (Branches, Pitches/Facilities, Active Trainers, Programs, Extra Sessions)
create or replace function public.o2_ops_context_v1(
  a uuid, p_from date default null, p_to date default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='4s' set lock_timeout='2s' as $$
declare
  s text;
  from_d date := coalesce(p_from, (date_trunc('month', current_date) - interval '7 days')::date);
  to_d date := coalesce(p_to, (date_trunc('month', current_date) + interval '45 days')::date);
  branches_json jsonb;
  facilities_json jsonb;
  trainers_json jsonb;
  programs_json jsonb;
  extras_json jsonb;
begin
  s := academy.i2_owner(a);

  select coalesce(jsonb_agg(to_jsonb(x) order by x.active desc, x.name), '[]'::jsonb) into branches_json from (
    select b.id, b.name, b.address, b.phone, b.maps_url, b.active
    from academy.branches b where b.academy_id = a limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.active desc, x.name), '[]'::jsonb) into facilities_json from (
    select f.id, f.branch_id, b.name as branch_name, f.name, f.sport, f.capacity, f.active
    from academy.facilities f
    join academy.branches b on b.id = f.branch_id
    where f.academy_id = a limit 200
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name), '[]'::jsonb) into trainers_json from (
    select distinct tp.id, tp.display_name
    from academy.trainer_people tp
    join academy.trainer_assignments ta on ta.staff_id = tp.id and ta.academy_id = a and ta.state = 'active'
    where tp.academy_id = a and coalesce(tp.active, true)
    limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.name), '[]'::jsonb) into programs_json from (
    select tp.id, coalesce(tp.definition->>'name', 'Program') as name, tp.state
    from academy.training_programs tp
    where tp.academy_id = a and tp.state <> 'ended'
    limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at), '[]'::jsonb) into extras_json from (
    select
      es.id, es.branch_id, b.name as branch_name,
      es.facility_id, f.name as facility_name,
      es.program_id, coalesce(tp.definition->>'name', '') as program_name,
      es.trainer_id, tr.display_name as trainer_name,
      es.publication_event_id,
      es.title, es.kind, es.day, es.starts_at, es.ends_at, es.notes, es.status
    from academy.extra_sessions es
    join academy.branches b on b.id = es.branch_id
    left join academy.facilities f on f.id = es.facility_id
    left join academy.training_programs tp on tp.id = es.program_id
    left join academy.trainer_people tr on tr.id = es.trainer_id
    where es.academy_id = a and es.day between from_d and to_d
    limit 200
  ) x;

  return jsonb_build_object(
    'branches', branches_json,
    'facilities', facilities_json,
    'trainers', trainers_json,
    'programs', programs_json,
    'extraSessions', extras_json
  );
end $$;

-- 2. Save Branch (create or edit)
create or replace function public.o2_save_branch_v1(
  a uuid, op uuid, p_id uuid default null, p_name text default '',
  p_address text default '', p_phone text default '', p_maps_url text default '', p_active boolean default true
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.branches;
begin
  s := academy.i2_owner(a);
  if a is null or op is null or length(trim(coalesce(p_name, ''))) not between 1 and 120
     or length(trim(coalesce(p_address, ''))) > 240
     or length(trim(coalesce(p_phone, ''))) > 40
     or length(trim(coalesce(p_maps_url, ''))) > 300
     or p_active is null then
    raise exception 'Invalid branch' using errcode='22023';
  end if;

  if p_id is null then
    insert into academy.branches(academy_id, name, address, phone, maps_url, active)
    values (a, trim(p_name), trim(coalesce(p_address, '')), trim(coalesce(p_phone, '')), trim(coalesce(p_maps_url, '')), p_active)
    returning * into row_out;
  else
    update academy.branches
       set name = trim(p_name),
           address = trim(coalesce(p_address, '')),
           phone = trim(coalesce(p_phone, '')),
           maps_url = trim(coalesce(p_maps_url, '')),
           active = p_active
     where id = p_id and academy_id = a
     returning * into row_out;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'ops.branch_saved', op, jsonb_build_object('branch_id', row_out.id, 'name', row_out.name));
  return to_jsonb(row_out);
end $$;

-- 3. Save Facility / Pitch / Court (create or edit)
create or replace function public.o2_save_facility_v1(
  a uuid, op uuid, p_id uuid default null, p_branch uuid default null,
  p_name text default '', p_sport text default '', p_capacity integer default 20, p_active boolean default true
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.facilities;
begin
  s := academy.i2_owner(a);
  if a is null or op is null or p_branch is null
     or length(trim(coalesce(p_name, ''))) not between 1 and 120
     or length(trim(coalesce(p_sport, ''))) > 80
     or p_capacity is null or p_capacity not between 1 and 500
     or p_active is null then
    raise exception 'Invalid facility' using errcode='22023';
  end if;
  if not exists (select 1 from academy.branches where id = p_branch and academy_id = a) then
    raise exception 'Access denied' using errcode='42501';
  end if;

  if p_id is null then
    insert into academy.facilities(academy_id, branch_id, name, sport, capacity, active, created_by)
    values (a, p_branch, trim(p_name), trim(coalesce(p_sport, '')), p_capacity, p_active, s)
    returning * into row_out;
  else
    update academy.facilities
       set branch_id = p_branch,
           name = trim(p_name),
           sport = trim(coalesce(p_sport, '')),
           capacity = p_capacity,
           active = p_active,
           updated_at = clock_timestamp()
     where id = p_id and academy_id = a
     returning * into row_out;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'ops.facility_saved', op, jsonb_build_object('facility_id', row_out.id, 'branch_id', row_out.branch_id, 'name', row_out.name));
  return to_jsonb(row_out);
end $$;

-- 4. Save Extra / Makeup / Match / Private Session with Pitch & Coach Double-Booking Guard + Trainer Pay Sync
create or replace function public.o2_save_extra_session_v1(
  a uuid, op uuid, p_branch uuid, p_facility uuid default null, p_program uuid default null,
  p_trainer uuid default null, p_title text default '', p_kind text default 'makeup',
  p_day date default current_date, p_start_time text default '17:00', p_end_time text default '18:30',
  p_notes text default '', p_payable boolean default true
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='4s' set lock_timeout='2s' as $$
declare
  s text;
  tz text := 'Africa/Cairo';
  branch_name text;
  ts_start timestamptz;
  ts_end timestamptz;
  conflict_row record;
  pub_ev_id uuid := null;
  job_id_ref uuid := null;
  row_out academy.extra_sessions;
begin
  s := academy.i2_owner(a);
  if a is null or op is null or p_branch is null or p_day is null
     or length(trim(coalesce(p_title, ''))) not between 1 and 160
     or p_kind not in ('makeup','friendly_match','private','trial')
     or p_start_time !~ '^\d{2}:\d{2}$' or p_end_time !~ '^\d{2}:\d{2}$'
     or p_end_time <= p_start_time
     or length(trim(coalesce(p_notes, ''))) > 500 then
    raise exception 'Invalid extra session' using errcode='22023';
  end if;

  select b.name into branch_name from academy.branches b where b.id = p_branch and b.academy_id = a;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  select coalesce(ac.timezone, 'Africa/Cairo') into tz from academy.academies ac where ac.id = a;
  ts_start := ((p_day::text || ' ' || p_start_time || ':00')::timestamp at time zone tz);
  ts_end := ((p_day::text || ' ' || p_end_time || ':00')::timestamp at time zone tz);

  -- Double-Booking Guard #1: Pitch / Facility overlap check
  if p_facility is not null then
    select es.title, es.day into conflict_row
    from academy.extra_sessions es
    where es.academy_id = a and es.facility_id = p_facility and es.status = 'scheduled'
      and es.starts_at < ts_end and es.ends_at > ts_start
    limit 1;
    if found then
      return jsonb_build_object('conflict', 'facility', 'existing_title', conflict_row.title, 'existing_day', conflict_row.day);
    end if;
  end if;

  -- Double-Booking Guard #2: Coach overlap check (across extra sessions AND published program sessions)
  if p_trainer is not null then
    select es.title, es.day into conflict_row
    from academy.extra_sessions es
    where es.academy_id = a and es.trainer_id = p_trainer and es.status = 'scheduled'
      and es.starts_at < ts_end and es.ends_at > ts_start
    limit 1;
    if found then
      return jsonb_build_object('conflict', 'trainer', 'existing_title', conflict_row.title, 'existing_day', conflict_row.day);
    end if;

    select coalesce(pe.projection->>'name', 'Session') as title, pe.day into conflict_row
    from academy.publication_events pe
    join academy.publication_heads ph on ph.event_id = pe.id
    join academy.training_dates td on td.program_id = pe.program_id and td.local_date = pe.day and not td.canceled
    where pe.academy_id = a and pe.trainer_id = p_trainer and pe.published
      and pe.starts_at < ts_end and pe.ends_at > ts_start
    limit 1;
    if found then
      return jsonb_build_object('conflict', 'trainer', 'existing_title', conflict_row.title, 'existing_day', conflict_row.day);
    end if;
  end if;

  -- Option B: Sync into Trainer Pay when payable + trainer + program are set and (program, day) is free
  if coalesce(p_payable, true) and p_trainer is not null and p_program is not null then
    select pj.id into job_id_ref from academy.publication_jobs pj where pj.academy_id = a order by pj.created_at desc limit 1;
    if job_id_ref is not null and not exists (
      select 1 from academy.training_dates td where td.program_id = p_program and td.local_date = p_day
    ) then
      insert into academy.training_dates(academy_id, program_id, local_date, starts_at, ends_at, canceled, schedule_version)
      values (a, p_program, p_day, ts_start, ts_end, false, 1);

      insert into academy.publication_events(
        academy_id, program_id, day, job_id, published, plan_version,
        trainer_id, branch_id, capacity, roster_count, starts_at, ends_at, projection
      ) values (
        a, p_program, p_day, job_id_ref, true, 1,
        p_trainer, p_branch, 20, 0, ts_start, ts_end,
        jsonb_build_object(
          'name', trim(p_title),
          'sport', p_kind,
          'sport_ar', p_kind,
          'branch', branch_name,
          'timezone', tz,
          'scheduled_day', p_day::text
        )
      ) returning id into pub_ev_id;

      insert into academy.publication_heads(academy_id, program_id, day, event_id)
      values (a, p_program, p_day, pub_ev_id)
      on conflict (program_id, day) do update set event_id = excluded.event_id;
    end if;
  end if;

  insert into academy.extra_sessions(
    academy_id, branch_id, facility_id, program_id, trainer_id, publication_event_id,
    title, kind, day, starts_at, ends_at, notes, created_by
  ) values (
    a, p_branch, p_facility, p_program, p_trainer, pub_ev_id,
    trim(p_title), p_kind, p_day, ts_start, ts_end, trim(coalesce(p_notes, '')), s
  ) returning * into row_out;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'ops.extra_session_created', op, jsonb_build_object('extra_session_id', row_out.id, 'kind', p_kind, 'day', p_day, 'payable_synced', pub_ev_id is not null));
  return jsonb_build_object('session', to_jsonb(row_out), 'payable_synced', pub_ev_id is not null);
end $$;

-- 5. Cancel Extra Session (also cancels linked Trainer Pay training_date if synced)
create or replace function public.o2_cancel_extra_session_v1(
  a uuid, op uuid, p_id uuid
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.extra_sessions;
begin
  s := academy.i2_owner(a);
  if a is null or op is null or p_id is null then
    raise exception 'Invalid cancel command' using errcode='22023';
  end if;

  update academy.extra_sessions
     set status = 'cancelled', updated_at = clock_timestamp()
   where id = p_id and academy_id = a
   returning * into row_out;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  if row_out.publication_event_id is not null and row_out.program_id is not null then
    update academy.training_dates
       set canceled = true
     where academy_id = a and program_id = row_out.program_id and local_date = row_out.day;
  end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'ops.extra_session_cancelled', op, jsonb_build_object('extra_session_id', row_out.id));
  return to_jsonb(row_out);
end $$;

grant execute on function public.o2_ops_context_v1(uuid, date, date) to authenticated;
grant execute on function public.o2_save_branch_v1(uuid, uuid, uuid, text, text, text, text, boolean) to authenticated;
grant execute on function public.o2_save_facility_v1(uuid, uuid, uuid, uuid, text, text, integer, boolean) to authenticated;
grant execute on function public.o2_save_extra_session_v1(uuid, uuid, uuid, uuid, uuid, uuid, text, text, date, text, text, text, boolean) to authenticated;
grant execute on function public.o2_cancel_extra_session_v1(uuid, uuid, uuid) to authenticated;

do $$
declare def text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into def;
  if def not like '%o2_ops_context_v1%' then
    def := replace(def, '|o2_readiness_v1', '|o2_readiness_v1|o2_ops_context_v1|o2_save_branch_v1|o2_save_facility_v1|o2_save_extra_session_v1|o2_cancel_extra_session_v1');
    execute def;
  end if;
end $$;
