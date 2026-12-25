-- EX-26 Candidate 2: Durable Guardian Privacy Requests & Per-Subsystem Erasure Tracking
-- Strict Owner + Requesting-Guardian-only authority (Trainers & other Guardians denied).
-- Closure requires verified/retention_hold/not_applicable evidence across all 6 D-015 subsystems.

create table academy.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies(id),
  requester_subject text not null,
  link_id uuid not null references academy.guardian_links(id),
  player_id uuid not null references academy.players(id),
  kind text not null check (kind in ('access_export','correction','consent_change','deletion_anonymization')),
  status text not null default 'submitted' check (status in ('submitted','in_review','approved','completed','rejected','withdrawn')),
  policy_basis text not null default 'd015_pending_jurisdiction' check (length(policy_basis) between 1 and 120),
  due_at timestamptz,
  note text not null default '' check (length(note) <= 1000),
  handler_subject text,
  decision_note text not null default '' check (length(decision_note) <= 1000),
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  decided_at timestamptz,
  completed_at timestamptz
);

create table academy.privacy_request_subsystems (
  request_id uuid not null references academy.privacy_requests(id) on delete cascade,
  subsystem text not null check (subsystem in (
    'database_records',
    'private_media',
    'identity_provider_clerk',
    'email_provider_resend',
    'local_offline_replicas',
    'encrypted_backups'
  )),
  status text not null default 'pending' check (status in ('pending','verified','retention_hold','not_applicable','failed')),
  evidence_note text not null default '' check (length(evidence_note) <= 500),
  updated_by text,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (request_id, subsystem)
);

create table academy.privacy_operations (
  actor text not null,
  id uuid not null,
  academy_id uuid not null references academy.academies(id),
  action text not null check (action in ('submit','withdraw','decide','subsystem_update')),
  fingerprint text not null,
  result jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (actor, id)
);

create index idx_privacy_requests_academy on academy.privacy_requests(academy_id, updated_at desc);
create index idx_privacy_requests_requester on academy.privacy_requests(academy_id, requester_subject, updated_at desc);
create index idx_privacy_operations_scope on academy.privacy_operations(academy_id, action);

do $$declare t text;begin foreach t in array array['privacy_requests','privacy_request_subsystems','privacy_operations'] loop
  execute format('alter table academy.%I enable row level security', t);
  execute format('revoke all on academy.%I from public,anon,authenticated', t);
end loop;end$$;

-- Helper: serialize a privacy_requests row together with its 6 subsystem rows and child name.
create function academy.p26_serialize_request(req_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'id', r.id,
    'academyId', r.academy_id,
    'linkId', r.link_id,
    'playerId', r.player_id,
    'playerName', p.display_name,
    'guardianRecipient', coalesce(left(inv.recipient,1)||'***@'||split_part(inv.recipient,'@',2), '—'),
    'kind', r.kind,
    'status', r.status,
    'policyBasis', r.policy_basis,
    'dueAt', r.due_at,
    'note', r.note,
    'decisionNote', r.decision_note,
    'version', r.version,
    'createdAt', r.created_at,
    'updatedAt', r.updated_at,
    'decidedAt', r.decided_at,
    'completedAt', r.completed_at,
    'subsystems', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subsystem', s.subsystem,
        'status', s.status,
        'evidenceNote', s.evidence_note,
        'updatedAt', s.updated_at
      ) order by s.subsystem)
      from academy.privacy_request_subsystems s where s.request_id = r.id
    ), '[]'::jsonb)
  )
  from academy.privacy_requests r
  join academy.players p on p.id = r.player_id
  join academy.guardian_links l on l.id = r.link_id
  left join academy.guardian_invitations inv on inv.id = l.invitation_id
  where r.id = req_id
$$;

-- 1. Guardian submits a durable privacy request for a verified active child link.
create function public.p26_submit_v1(a uuid, op uuid, link uuid, p_kind text, p_note text default '') returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  fp text;
  prior academy.privacy_operations;
  gl academy.guardian_links;
  req_id uuid;
  res jsonb;
  sub text;
begin
  perform academy.g3_lock(a);
  s := academy.verified_subject();
  if a is null or op is null or link is null
     or p_kind not in ('access_export','correction','consent_change','deletion_anonymization')
     or p_note is null or length(p_note) > 1000 then
    raise exception 'Invalid privacy request' using errcode='22023';
  end if;

  -- Verify the authenticated Guardian owns this active link in academy a.
  select l.* into gl
  from academy.guardian_links l
  join academy.guardian_people gp on gp.id = l.guardian_id and gp.academy_id = l.academy_id
  join academy.identities i on i.id = gp.identity_id
  where l.id = link and l.academy_id = a and l.state = 'active' and i.clerk_subject = s;
  if not found then
    raise exception 'Access denied' using errcode='42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('privacy-op:'||s||':'||op::text, 0));
  fp := encode(extensions.digest(jsonb_build_array('submit', a, link, p_kind, p_note)::text, 'sha256'), 'hex');
  select * into prior from academy.privacy_operations where actor = s and id = op;
  if found then
    if prior.academy_id <> a or prior.action <> 'submit' or prior.fingerprint <> fp then
      return '{"error":"conflict"}'::jsonb;
    end if;
    return prior.result;
  end if;

  insert into academy.privacy_requests(academy_id, requester_subject, link_id, player_id, kind, note)
  values (a, s, gl.id, gl.player_id, p_kind, trim(p_note))
  returning id into req_id;

  foreach sub in array array[
    'database_records','private_media','identity_provider_clerk',
    'email_provider_resend','local_offline_replicas','encrypted_backups'
  ] loop
    insert into academy.privacy_request_subsystems(request_id, subsystem, status, evidence_note, updated_by)
    values (
      req_id,
      sub,
      case when sub = 'encrypted_backups' then 'retention_hold' else 'pending' end,
      case when sub = 'encrypted_backups' then 'Encrypted backups retain until expiry; restore triggers deletion replay.' else '' end,
      s
    );
  end loop;

  res := academy.p26_serialize_request(req_id);
  insert into academy.privacy_operations(actor, id, academy_id, action, fingerprint, result)
  values (s, op, a, 'submit', fp, res);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'privacy.request_submitted', op, jsonb_build_object('request_id', req_id, 'player_id', gl.player_id, 'kind', p_kind));
  return res;
end $$;

-- 2. Guardian withdraws their own submitted/in_review privacy request.
create function public.p26_withdraw_v1(a uuid, op uuid, req_id uuid, expected_version bigint) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  fp text;
  prior academy.privacy_operations;
  r academy.privacy_requests;
  res jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.verified_subject();
  if a is null or op is null or req_id is null or expected_version is null or expected_version < 1 then
    raise exception 'Invalid withdraw command' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('privacy-op:'||s||':'||op::text, 0));
  fp := encode(extensions.digest(jsonb_build_array('withdraw', a, req_id, expected_version)::text, 'sha256'), 'hex');
  select * into prior from academy.privacy_operations where actor = s and id = op;
  if found then
    if prior.academy_id <> a or prior.action <> 'withdraw' or prior.fingerprint <> fp then
      return '{"error":"conflict"}'::jsonb;
    end if;
    return prior.result;
  end if;

  select * into r from academy.privacy_requests where id = req_id and academy_id = a for update;
  if not found or r.requester_subject <> s then
    raise exception 'Access denied' using errcode='42501';
  end if;
  if r.version <> expected_version then
    return jsonb_build_object('error', 'stale', 'request', academy.p26_serialize_request(req_id));
  end if;
  if r.status not in ('submitted','in_review') then
    return jsonb_build_object('error', 'invalid_state', 'request', academy.p26_serialize_request(req_id));
  end if;

  update academy.privacy_requests
     set status = 'withdrawn',
         version = version + 1,
         updated_at = clock_timestamp()
   where id = req_id;

  res := academy.p26_serialize_request(req_id);
  insert into academy.privacy_operations(actor, id, academy_id, action, fingerprint, result)
  values (s, op, a, 'withdraw', fp, res);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'privacy.request_withdrawn', op, jsonb_build_object('request_id', req_id, 'player_id', r.player_id));
  return res;
end $$;

-- 3. Role-scoped listing: guardian sees ONLY their own requests; owner sees ALL academy requests.
create function public.p26_list_v1(a uuid, view text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  items jsonb;
begin
  perform academy.g3_lock(a);
  if a is null or view not in ('owner','guardian') then
    raise exception 'Invalid list view' using errcode='22023';
  end if;

  if view = 'owner' then
    s := academy.i2_owner(a);
    select coalesce(jsonb_agg(academy.p26_serialize_request(r.id) order by r.updated_at desc, r.id), '[]'::jsonb)
      into items
      from academy.privacy_requests r
     where r.academy_id = a;
  else
    s := academy.verified_subject();
    select coalesce(jsonb_agg(academy.p26_serialize_request(r.id) order by r.updated_at desc, r.id), '[]'::jsonb)
      into items
      from academy.privacy_requests r
     where r.academy_id = a and r.requester_subject = s;
  end if;

  return jsonb_build_object('items', items);
end $$;

-- 4. Owner updates an individual D-015 subsystem verification status with evidence note.
create function public.p26_subsystem_update_v1(
  a uuid, op uuid, req_id uuid, p_subsystem text, next_status text, p_evidence_note text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  fp text;
  prior academy.privacy_operations;
  r academy.privacy_requests;
  res jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or req_id is null
     or p_subsystem not in ('database_records','private_media','identity_provider_clerk','email_provider_resend','local_offline_replicas','encrypted_backups')
     or next_status not in ('pending','verified','retention_hold','not_applicable','failed')
     or p_evidence_note is null or length(p_evidence_note) > 500 then
    raise exception 'Invalid subsystem update' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('privacy-op:'||s||':'||op::text, 0));
  fp := encode(extensions.digest(jsonb_build_array('subsystem_update', a, req_id, p_subsystem, next_status, p_evidence_note)::text, 'sha256'), 'hex');
  select * into prior from academy.privacy_operations where actor = s and id = op;
  if found then
    if prior.academy_id <> a or prior.action <> 'subsystem_update' or prior.fingerprint <> fp then
      return '{"error":"conflict"}'::jsonb;
    end if;
    return prior.result;
  end if;

  select * into r from academy.privacy_requests where id = req_id and academy_id = a for update;
  if not found then
    return '{"error":"not_found"}'::jsonb;
  end if;
  if r.status in ('withdrawn','rejected') then
    return jsonb_build_object('error', 'invalid_state', 'request', academy.p26_serialize_request(req_id));
  end if;

  update academy.privacy_request_subsystems
     set status = next_status,
         evidence_note = trim(p_evidence_note),
         updated_by = s,
         updated_at = clock_timestamp()
   where request_id = req_id and subsystem = p_subsystem;

  update academy.privacy_requests
     set handler_subject = s,
         updated_at = clock_timestamp()
   where id = req_id;

  res := academy.p26_serialize_request(req_id);
  insert into academy.privacy_operations(actor, id, academy_id, action, fingerprint, result)
  values (s, op, a, 'subsystem_update', fp, res);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'privacy.subsystem_updated', op, jsonb_build_object('request_id', req_id, 'player_id', r.player_id, 'subsystem', p_subsystem, 'status', next_status));
  return res;
end $$;

-- 5. Owner decides / transitions a privacy request; completion blocked until all 6 subsystems are settled.
create function public.p26_decide_v1(
  a uuid, op uuid, req_id uuid, expected_version bigint, next_status text, p_decision_note text default '', p_policy_basis text default null
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  fp text;
  prior academy.privacy_operations;
  r academy.privacy_requests;
  unsettled integer;
  res jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or req_id is null or expected_version is null or expected_version < 1
     or next_status not in ('in_review','approved','completed','rejected')
     or p_decision_note is null or length(p_decision_note) > 1000
     or (p_policy_basis is not null and length(trim(p_policy_basis)) not between 1 and 120) then
    raise exception 'Invalid privacy decision' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('privacy-op:'||s||':'||op::text, 0));
  fp := encode(extensions.digest(jsonb_build_array('decide', a, req_id, expected_version, next_status, p_decision_note, p_policy_basis)::text, 'sha256'), 'hex');
  select * into prior from academy.privacy_operations where actor = s and id = op;
  if found then
    if prior.academy_id <> a or prior.action <> 'decide' or prior.fingerprint <> fp then
      return '{"error":"conflict"}'::jsonb;
    end if;
    return prior.result;
  end if;

  select * into r from academy.privacy_requests where id = req_id and academy_id = a for update;
  if not found then
    return '{"error":"not_found"}'::jsonb;
  end if;
  if r.version <> expected_version then
    return jsonb_build_object('error', 'stale', 'request', academy.p26_serialize_request(req_id));
  end if;
  if r.status in ('withdrawn','completed') then
    return jsonb_build_object('error', 'invalid_state', 'request', academy.p26_serialize_request(req_id));
  end if;

  -- Enforce D-015 per-subsystem closure evidence before allowing 'completed'.
  if next_status = 'completed' then
    select count(*) into unsettled
    from academy.privacy_request_subsystems
    where request_id = req_id and status not in ('verified','retention_hold','not_applicable');
    if unsettled > 0 then
      return jsonb_build_object('error', 'subsystems_incomplete', 'unsettled', unsettled, 'request', academy.p26_serialize_request(req_id));
    end if;
  end if;

  update academy.privacy_requests
     set status = next_status,
         handler_subject = s,
         decision_note = trim(p_decision_note),
         policy_basis = coalesce(nullif(trim(p_policy_basis), ''), policy_basis),
         version = version + 1,
         updated_at = clock_timestamp(),
         decided_at = case when next_status in ('approved','rejected','completed') then coalesce(decided_at, clock_timestamp()) else decided_at end,
         completed_at = case when next_status = 'completed' then clock_timestamp() else completed_at end
   where id = req_id;

  res := academy.p26_serialize_request(req_id);
  insert into academy.privacy_operations(actor, id, academy_id, action, fingerprint, result)
  values (s, op, a, 'decide', fp, res);
  insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values (s, a, 'privacy.request_decided', op, jsonb_build_object('request_id', req_id, 'player_id', r.player_id, 'status', next_status));
  return res;
end $$;

-- 6. Owner authoritative overview of all Guardian links (C2/C4 + Payer grants) and privacy request counts.
create function public.p26_owner_overview_v1(a uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  links jsonb;
  counts jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);

  select coalesce(jsonb_agg(to_jsonb(x) order by x.player_name, x.link_id), '[]'::jsonb) into links from (
    select
      l.id as link_id,
      l.player_id,
      p.display_name as player_name,
      coalesce(left(inv.recipient,1)||'***@'||split_part(inv.recipient,'@',2), '—') as guardian_name,
      l.state,
      coalesce(ta.enabled, false) as training_visibility,
      coalesce(da.enabled, false) as development_visibility,
      coalesce(ba.enabled, false) as payer_authority
    from academy.guardian_links l
    join academy.players p on p.id = l.player_id
    left join academy.guardian_invitations inv on inv.id = l.invitation_id
    left join academy.guardian_training_access ta on ta.link_id = l.id
    left join academy.development_access da on da.link_id = l.id
    left join academy.billing_accounts ba on ba.link = l.id
    where l.academy_id = a
    limit 200
  ) x;

  select jsonb_build_object(
    'total', count(*),
    'open', count(*) filter (where status in ('submitted','in_review','approved')),
    'completed', count(*) filter (where status = 'completed'),
    'rejected', count(*) filter (where status = 'rejected')
  ) into counts
  from academy.privacy_requests
  where academy_id = a;

  return jsonb_build_object('guardianLinks', links, 'requestCounts', counts);
end $$;

-- 7. Original-operation reconciliation for lost-reply recovery.
create function public.p26_operation_v1(a uuid, op uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  prior academy.privacy_operations;
begin
  perform academy.g3_lock(a);
  s := academy.verified_subject();
  if a is null or op is null then raise exception 'Invalid operation lookup' using errcode='22023'; end if;
  select * into prior from academy.privacy_operations where actor = s and id = op and academy_id = a;
  if not found then return '{"found":false}'::jsonb; end if;
  return jsonb_build_object('found', true, 'action', prior.action, 'result', prior.result);
end $$;

revoke all on function public.p26_submit_v1(uuid,uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.p26_withdraw_v1(uuid,uuid,uuid,bigint) from public,anon,authenticated;
revoke all on function public.p26_list_v1(uuid,text) from public,anon,authenticated;
revoke all on function public.p26_subsystem_update_v1(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.p26_decide_v1(uuid,uuid,uuid,bigint,text,text,text) from public,anon,authenticated;
revoke all on function public.p26_owner_overview_v1(uuid) from public,anon,authenticated;
revoke all on function public.p26_operation_v1(uuid,uuid) from public,anon,authenticated;

grant execute on function public.p26_submit_v1(uuid,uuid,uuid,text,text) to authenticated;
grant execute on function public.p26_withdraw_v1(uuid,uuid,uuid,bigint) to authenticated;
grant execute on function public.p26_list_v1(uuid,text) to authenticated;
grant execute on function public.p26_subsystem_update_v1(uuid,uuid,uuid,text,text,text) to authenticated;
grant execute on function public.p26_decide_v1(uuid,uuid,uuid,bigint,text,text,text) to authenticated;
grant execute on function public.p26_owner_overview_v1(uuid) to authenticated;
grant execute on function public.p26_operation_v1(uuid,uuid) to authenticated;

-- Register all 7 EX-26 privacy RPCs in academy.verified_subject() allowlist.
do $$
declare definition text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into definition;
  if position('|p26_submit_v1' in definition) = 0 then
    if position('|g3_owner_list_v1' in definition) = 0 then
      raise exception 'Expected g3_owner_list_v1 in verified_subject allowlist';
    end if;
    execute replace(
      definition,
      '|g3_owner_list_v1',
      '|g3_owner_list_v1|p26_submit_v1|p26_withdraw_v1|p26_list_v1|p26_subsystem_update_v1|p26_decide_v1|p26_owner_overview_v1|p26_operation_v1'
    );
  end if;
end $$;
