-- Wave 2D: Enrich p5_list_v1 with branch_name, coach_name, roster_count, capacity, waitlist_count, and next_session_day
-- so /programs renders Live Squad Cards with full at-a-glance health before clicking.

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
      'branch_name', coalesce((select b.name from academy.branches b where b.id = q.branch_id), ''),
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
    'context', ctx || jsonb_build_object('sports', academy.enabled_sports(a)),
    'items', items,
    'more', more
  );
end $$;
