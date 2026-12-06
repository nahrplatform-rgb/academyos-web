-- EX-30 Bugfix: align x30_build_export_payload_v1 column & table names with actual schema.
-- Fixes live Staging HTTP 503 / PG 42703 on owner_download_export:
--   - academy.guardian_links: uses state (not status) and ended_at (no created_at)
--   - academy.attendance_marks: keyed by (program_id, day, player_id) (no id, no recorded_at)
--   - schedules table: academy.training_programs (not academy.programs)
--   - academy.class_media_items: uses reserved_at (no created_at)

create or replace function public.x30_build_export_payload_v1(p_academy_id uuid, p_export_id uuid)
returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='15s' set lock_timeout='3s' as $$
declare
  subject_id text;
  job academy.platform_export_jobs;
  bundle jsonb := '{}'::jsonb;
  part jsonb;
begin
  if p_academy_id is null or p_export_id is null then
    raise exception 'Invalid export request' using errcode='22023';
  end if;

  begin
    subject_id := academy.m1_platform();
  exception when sqlstate '42501' then
    subject_id := academy.m1_owner(p_academy_id);
  end;

  select * into job from academy.platform_export_jobs e
   where e.id = p_export_id and e.academy_id = p_academy_id
   for update;
  if not found then
    raise exception 'Export job not found' using errcode='PT404';
  end if;
  if job.expires_at <= academy.x23_now() then
    update academy.platform_export_jobs set status = 'expired' where id = job.id;
    raise exception 'Export job expired' using errcode='PT412';
  end if;

  if 'players' = any(job.scopes) and to_regclass('academy.players') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''displayName'', display_name, ''createdAt'', created_at) order by created_at), ''[]''::jsonb) from academy.players where academy_id = $1'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('players', part);
  elsif 'players' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('players', '[]'::jsonb);
  end if;

  if 'guardians' = any(job.scopes) and to_regclass('academy.guardian_links') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''playerId'', player_id, ''state'', state, ''endedAt'', ended_at) order by id), ''[]''::jsonb) from academy.guardian_links where academy_id = $1'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('guardians', part);
  elsif 'guardians' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('guardians', '[]'::jsonb);
  end if;

  if 'attendance' = any(job.scopes) and to_regclass('academy.attendance_marks') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''programId'', program_id, ''day'', day, ''playerId'', player_id, ''eventId'', event_id, ''status'', status, ''version'', version) order by day desc, player_id), ''[]''::jsonb) from (select program_id, day, player_id, event_id, status, version from academy.attendance_marks where academy_id = $1 order by day desc, player_id limit 500) t'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('attendance', part);
  elsif 'attendance' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('attendance', '[]'::jsonb);
  end if;

  if 'schedules' = any(job.scopes) and to_regclass('academy.training_programs') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''branchId'', branch_id, ''sportId'', sport_id, ''startsOn'', starts_on, ''endsOn'', ends_on, ''state'', state, ''createdAt'', created_at) order by created_at), ''[]''::jsonb) from academy.training_programs where academy_id = $1'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('schedules', part);
  elsif 'schedules' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('schedules', '[]'::jsonb);
  end if;

  if 'billing' = any(job.scopes) then
    select jsonb_build_object(
      'invoices', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', i.id, 'amount', i.amount, 'issuedOn', i.issued_on, 'dueOn', i.due_on,
          'periodStart', i.period_start, 'periodEnd', i.period_end, 'issuedBy', i.issued_by
        ) order by i.period_start desc)
        from academy.platform_invoices i where i.academy_id = p_academy_id
      ), '[]'::jsonb),
      'settlements', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id, 'invoiceId', s.invoice_id, 'amount', s.amount, 'confirmedAt', s.confirmed_at
        ) order by s.confirmed_at desc)
        from academy.platform_settlements s where s.academy_id = p_academy_id
      ), '[]'::jsonb),
      'refunds', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', r.id, 'sourceType', r.source_type, 'amount', r.amount, 'method', r.method, 'status', r.status, 'createdAt', r.created_at
        ) order by r.created_at desc)
        from academy.platform_refunds r where r.academy_id = p_academy_id
      ), '[]'::jsonb)
    ) into part;
    bundle := bundle || jsonb_build_object('billing', part);
  end if;

  if 'staff' = any(job.scopes) then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id, 'role', m.role, 'status', m.status, 'createdAt', m.created_at
    ) order by m.created_at), '[]'::jsonb)
      into part from academy.memberships m where m.academy_id = p_academy_id;
    bundle := bundle || jsonb_build_object('staff', part);
  end if;

  if 'notes' = any(job.scopes) then
    select jsonb_build_object('auditEventCount', count(*)) into part
      from academy.audit_events a where a.academy_id = p_academy_id;
    bundle := bundle || jsonb_build_object('notes', part);
  end if;

  if 'media_manifest' = any(job.scopes) and to_regclass('academy.class_media_items') is not null then
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''eventId'', event_id, ''state'', state, ''reservedAt'', reserved_at) order by reserved_at desc), ''[]''::jsonb) from academy.class_media_items where academy_id = $1 and deleted_at is null'
      into part using p_academy_id;
    bundle := bundle || jsonb_build_object('media_manifest', part);
  elsif 'media_manifest' = any(job.scopes) then
    bundle := bundle || jsonb_build_object('media_manifest', '[]'::jsonb);
  end if;

  update academy.platform_export_jobs
     set status = 'ready',
         storage_object_path = 'exports/' || p_academy_id::text || '/' || job.id::text || '.json'
   where id = job.id;

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
    values (subject_id, p_academy_id, 'platform_commerce.owner_download_export', job.id,
            jsonb_build_object('exportId', job.id, 'scopes', job.scopes));

  return jsonb_build_object(
    'exportId', job.id,
    'academyId', p_academy_id,
    'generatedAt', academy.x23_now(),
    'expiresAt', job.expires_at,
    'scopes', job.scopes,
    'data', bundle
  );
end $$;
