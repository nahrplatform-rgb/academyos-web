-- Wave 2C: Program Lifecycle (archived_at, p5_archive_v1, safe p5_delete_v1) + Enriched p5_list_v1

alter table academy.training_programs
  add column if not exists archived_at timestamptz;

create or replace function public.p5_list_v1(a uuid, after_id uuid default null)
returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='4s' set lock_timeout='2s' as $$
declare
  ctx jsonb := academy.p5_context(a);
  items jsonb;
  more boolean;
begin
  select coalesce(jsonb_agg(
    academy.p5_projection(q) || jsonb_build_object(
      'active', coalesce(q.active, true),
      'archived_at', q.archived_at,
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
    'context', ctx || jsonb_build_object('sports', academy.enabled_sports(a)),
    'items', items,
    'more', more
  );
end $$;

-- Archive or Restore a program (always safe — preserves all attendance, evaluations & payroll history)
create or replace function public.p5_archive_v1(
  a uuid, op uuid, program uuid, archived boolean
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  row_out academy.training_programs;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or program is null or archived is null then
    raise exception 'Invalid archive request' using errcode='22023';
  end if;

  update academy.training_programs
     set archived_at = case when archived then clock_timestamp() else null end,
         active = not archived,
         version = version + 1
   where id = program and academy_id = a
   returning * into row_out;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, case when archived then 'program.archived' else 'program.restored' end, op, jsonb_build_object('program_id', program, 'archived', archived));

  return jsonb_build_object('id', row_out.id, 'active', row_out.active, 'archived_at', row_out.archived_at, 'version', row_out.version);
end $$;

-- Safe Hard-Delete for unused draft programs ONLY (0 published events, 0 attendance, 0 payroll)
create or replace function public.p5_delete_v1(
  a uuid, op uuid, program uuid
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='4s' set lock_timeout='2s' as $$
declare
  s text;
  prog_name text;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or program is null then
    raise exception 'Invalid delete request' using errcode='22023';
  end if;

  select coalesce(definition->>'name', 'Program') into prog_name
  from academy.training_programs where id = program and academy_id = a for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;

  if exists (select 1 from academy.publication_events where academy_id = a and program_id = program)
     or exists (select 1 from academy.attendance_marks where academy_id = a and program_id = program)
     or exists (select 1 from academy.compensation_coverage where academy_id = a and program_id = program) then
    return jsonb_build_object('error', 'has_history');
  end if;

  delete from academy.program_waitlist where academy_id = a and program_id = program;
  delete from academy.date_rosters where academy_id = a and program_id = program;
  delete from academy.date_plans where academy_id = a and program_id = program;
  delete from academy.program_plan_players where job_id in (select id from academy.program_plans where academy_id = a and program_id = program);
  delete from academy.program_plan_targets where job_id in (select id from academy.program_plans where academy_id = a and program_id = program);
  delete from academy.program_plans where academy_id = a and program_id = program;
  delete from academy.publication_targets where job_id in (select id from academy.publication_jobs where academy_id = a and program_id = program);
  delete from academy.publication_jobs where academy_id = a and program_id = program;
  delete from academy.training_dates where academy_id = a and program_id = program;
  delete from academy.training_programs where academy_id = a and id = program;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'program.deleted', op, jsonb_build_object('program_id', program, 'name', prog_name));

  return jsonb_build_object('deleted', true, 'id', program);
end $$;

grant execute on function public.p5_archive_v1(uuid, uuid, uuid, boolean) to authenticated;
grant execute on function public.p5_delete_v1(uuid, uuid, uuid) to authenticated;

do $$
declare def text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into def;
  if def not like '%p5_archive_v1%' then
    def := replace(def, '|p5_update_v1', '|p5_update_v1|p5_archive_v1|p5_delete_v1');
    execute def;
  end if;
end $$;
