-- Wave 2A: Trainer Reactivation (t4_reactivate_v1), Server-Side Coach Permission Enforcement
-- (t4_has_permission + triggers + t4_my_permissions_v1), and Owner Readiness Checklist (o2_readiness_v1).

-- 1. Reactivate an ended, revoked, or expired trainer without needing a new email.
create or replace function public.t4_reactivate_v1(
  a uuid,
  op uuid,
  invitation uuid,
  expected_version integer,
  reason text default 'Reactivated by owner'
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  fp text;
  old academy.trainer_operations;
  v academy.trainer_invitations;
  tp academy.trainer_people;
  ta academy.trainer_assignments;
  clean_reason text := coalesce(nullif(trim(coalesce(reason, '')), ''), 'Reactivated by owner');
  new_state text;
  r jsonb;
begin
  perform academy.t4_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or invitation is null or expected_version is null or expected_version < 1 or length(clean_reason) > 240 then
    raise exception 'Invalid reactivation command' using errcode='22023';
  end if;

  fp := encode(extensions.digest(jsonb_build_array('reactivate', a, invitation, expected_version, clean_reason)::text, 'sha256'), 'hex');
  perform pg_advisory_xact_lock(hashtextextended('trainer-op:' || s || op::text, 0));
  select * into old from academy.trainer_operations where actor = s and id = op;
  if found then
    if old.academy_id <> a or old.fingerprint is distinct from fp then
      raise exception 'Operation conflict' using errcode='23505';
    end if;
    return old.result;
  end if;

  select * into v from academy.trainer_invitations where id = invitation and academy_id = a for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  if v.version <> expected_version then raise exception 'Stale trainer version' using errcode='40001'; end if;

  select * into tp from academy.trainer_people where id = v.staff_id and academy_id = a for update;
  select * into ta from academy.trainer_assignments where invitation_id = v.id and academy_id = a for update;

  if ta.id is not null and ta.state = 'ended' then
    -- Restore ended trainer assignment + membership + active profile flag
    update academy.trainer_assignments
       set state = 'active', end_reason = null, ended_at = null
     where id = ta.id;
    if tp.membership_id is not null then
      update academy.memberships set status = 'active' where id = tp.membership_id and academy_id = a;
    end if;
    update academy.trainer_people set active = true where id = tp.id;
    update academy.trainer_invitations
       set version = version + 1, state = 'accepted'
     where id = v.id returning * into v;
    new_state := 'accepted';
  elsif v.state = 'revoked' or (v.state = 'pending' and v.expires_at <= now()) then
    -- Re-open revoked or expired invitation for another 72 hours
    update academy.trainer_invitations
       set state = 'pending',
           revoke_reason = null,
           expires_at = now() + interval '72 hours',
           delivery = 'queued',
           version = version + 1
     where id = v.id returning * into v;
    update academy.trainer_people set active = true where id = tp.id;
    new_state := 'pending';
  else
    -- Already active/pending: ensure active flag is true and return current state
    update academy.trainer_people set active = true where id = tp.id;
    new_state := v.state;
  end if;

  r := jsonb_build_object('invitation_id', v.id, 'version', v.version, 'state', new_state);
  insert into academy.trainer_operations(actor, id, academy_id, invitation_id, fingerprint, result)
  values (s, op, a, v.id, fp, r);

  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'trainer.reactivated', op, jsonb_build_object('invitation_id', v.id, 'staff_id', v.staff_id, 'state', new_state, 'reason', clean_reason));

  return r;
end $$;

-- 2. Server-side Coach Permission Helper & Read RPC
create or replace function academy.t4_has_permission(a uuid, perm text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare
  s text;
  is_owner boolean;
  p academy.trainer_permissions;
begin
  s := nullif(auth.jwt()->>'sub', '');
  if s is null then return true; end if;

  -- Active owners always have full authority.
  select exists(
    select 1 from academy.memberships m
    join academy.identities i on i.id = m.identity_id
    where m.academy_id = a and i.clerk_subject = s and m.role = 'owner' and m.status = 'active'
  ) into is_owner;
  if is_owner then return true; end if;

  select tp.* into p
  from academy.trainer_people pe
  join academy.identities i on i.id = pe.identity_id
  join academy.trainer_invitations ti on ti.staff_id = pe.id and ti.academy_id = pe.academy_id
  join academy.trainer_permissions tp on tp.invitation_id = ti.id and tp.academy_id = a
  where pe.academy_id = a and i.clerk_subject = s
  limit 1;

  if not found then
    -- Backward-compatible defaults when no explicit row exists yet.
    return perm in ('can_record_attendance', 'can_evaluate_players');
  end if;

  return case perm
    when 'can_record_attendance' then p.can_record_attendance
    when 'can_evaluate_players' then p.can_evaluate_players
    when 'can_view_phone_numbers' then p.can_view_phone_numbers
    when 'can_send_group_notices' then p.can_send_group_notices
    when 'can_view_reports' then p.can_view_reports
    when 'can_manage_events' then p.can_manage_events
    when 'can_invite_players' then p.can_invite_players
    else false
  end;
end $$;

create or replace function public.t4_my_permissions_v1(a uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
begin
  s := academy.verified_subject();
  if a is null then raise exception 'Invalid academy' using errcode='22023'; end if;
  return jsonb_build_object(
    'can_record_attendance', academy.t4_has_permission(a, 'can_record_attendance'),
    'can_evaluate_players', academy.t4_has_permission(a, 'can_evaluate_players'),
    'can_view_phone_numbers', academy.t4_has_permission(a, 'can_view_phone_numbers'),
    'can_send_group_notices', academy.t4_has_permission(a, 'can_send_group_notices'),
    'can_view_reports', academy.t4_has_permission(a, 'can_view_reports'),
    'can_manage_events', academy.t4_has_permission(a, 'can_manage_events'),
    'can_invite_players', academy.t4_has_permission(a, 'can_invite_players')
  );
end $$;

-- Enforce attendance & evaluation permissions at the database layer for non-owner trainers
create or replace function academy.t4_enforce_attendance_perm_fn() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not academy.t4_has_permission(new.academy_id, 'can_record_attendance') then
    raise exception 'Permission denied: attendance recording is disabled for this coach' using errcode='42501';
  end if;
  return new;
end $$;

create or replace trigger trg_t4_enforce_attendance_perm
  before insert or update on academy.attendance_marks
  for each row execute function academy.t4_enforce_attendance_perm_fn();

create or replace function academy.t4_enforce_eval_perm_fn() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not academy.t4_has_permission(new.academy_id, 'can_evaluate_players') then
    raise exception 'Permission denied: player evaluation is disabled for this coach' using errcode='42501';
  end if;
  return new;
end $$;

create or replace trigger trg_t4_enforce_eval_perm
  before insert or update on academy.development_assessments
  for each row execute function academy.t4_enforce_eval_perm_fn();

-- 3. Owner Onboarding Readiness Checklist (6 live setup milestones)
create or replace function public.o2_readiness_v1(a uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  has_branch boolean;
  has_program boolean;
  has_trainer boolean;
  has_player boolean;
  has_billing_setup boolean;
  has_published_session boolean;
  steps jsonb;
  completed integer := 0;
begin
  s := academy.i2_owner(a);

  select exists(select 1 from academy.branches where academy_id = a) into has_branch;
  select exists(select 1 from academy.training_programs where academy_id = a) into has_program;
  select exists(select 1 from academy.trainer_assignments where academy_id = a and state = 'active') into has_trainer;
  select exists(select 1 from academy.players where academy_id = a and archived_at is null) into has_player;
  select exists(select 1 from academy.billing_catalog_plans where academy_id = a and active) into has_billing_setup;
  select exists(select 1 from academy.publication_events where academy_id = a and published) into has_published_session;

  completed :=
    (case when has_branch then 1 else 0 end) +
    (case when has_program then 1 else 0 end) +
    (case when has_trainer then 1 else 0 end) +
    (case when has_player then 1 else 0 end) +
    (case when has_billing_setup then 1 else 0 end) +
    (case when has_published_session then 1 else 0 end);

  steps := jsonb_build_array(
    jsonb_build_object('key', 'branch', 'done', has_branch),
    jsonb_build_object('key', 'program', 'done', has_program),
    jsonb_build_object('key', 'trainer', 'done', has_trainer),
    jsonb_build_object('key', 'player', 'done', has_player),
    jsonb_build_object('key', 'billing_plan', 'done', has_billing_setup),
    jsonb_build_object('key', 'published_session', 'done', has_published_session)
  );

  return jsonb_build_object(
    'completed', completed,
    'total', 6,
    'all_done', completed = 6,
    'steps', steps
  );
end $$;

grant execute on function public.t4_reactivate_v1(uuid, uuid, uuid, integer, text) to authenticated;
grant execute on function public.t4_my_permissions_v1(uuid) to authenticated;
grant execute on function public.o2_readiness_v1(uuid) to authenticated;

do $$
declare def text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into def;
  if def not like '%t4_reactivate_v1%' then
    def := replace(def, '|t4_update_profile_v1', '|t4_update_profile_v1|t4_reactivate_v1|t4_my_permissions_v1|o2_readiness_v1');
    execute def;
  end if;
end $$;
