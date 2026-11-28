-- EX-30 provider-free commercial follow-up.
-- Plan-change acceptance and demo management remain synthetic and local-only.

create table if not exists academy.platform_plan_change_requests (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies,
  subscription_id uuid not null references academy.platform_subscriptions,
  from_plan_id uuid not null references academy.platform_plan_versions,
  to_plan_id uuid not null references academy.platform_plan_versions,
  change_type text not null check(change_type in ('price_increase','limit_decrease')),
  effective_on date not null,
  current_price bigint not null check(current_price > 0),
  new_price bigint not null check(new_price > 0),
  current_program_limit integer not null check(current_program_limit > 0),
  new_program_limit integer not null check(new_program_limit > 0),
  status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled')),
  accepted_at timestamptz,
  accepted_by text,
  resolved_at timestamptz,
  resolved_by text,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists platform_plan_change_pending
  on academy.platform_plan_change_requests(academy_id) where status='pending';

alter table academy.platform_benefit_migrations
  add column if not exists effective_on date not null default current_date;
alter table academy.platform_benefit_migrations
  add column if not exists approved_by text;
alter table academy.platform_benefit_migrations
  add column if not exists operation_id uuid;

create or replace function public.x30_plan_change_context(p_academy_id uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare actor text; current_plan jsonb; requests jsonb;
begin
  if p_academy_id is null then raise exception 'Access denied' using errcode='42501'; end if;
  if exists(select 1 from academy.platform_grants g where g.subject=academy.verified_subject() and g.active) then
    perform academy.m1_platform();
  else
    perform academy.i2_owner(p_academy_id);
  end if;
  select jsonb_build_object('version',p.version,'price',p.price,'programLimit',p.program_limit)
    into current_plan
    from academy.platform_subscriptions s join academy.platform_plan_versions p on p.id=s.plan_id
    where s.academy_id=p_academy_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'changeType',r.change_type,'effectiveOn',r.effective_on,
    'fromVersion',fp.version,'toVersion',tp.version,'currentPrice',r.current_price,
    'newPrice',r.new_price,'currentProgramLimit',r.current_program_limit,
    'newProgramLimit',r.new_program_limit,'status',r.status,
    'acceptedAt',r.accepted_at,'acceptedBy',r.accepted_by)
    order by r.created_at desc,r.id desc),'[]'::jsonb)
    into requests
    from academy.platform_plan_change_requests r
    join academy.platform_plan_versions fp on fp.id=r.from_plan_id
    join academy.platform_plan_versions tp on tp.id=r.to_plan_id
    where r.academy_id=p_academy_id;
  return jsonb_build_object('academyId',p_academy_id,'currentPlan',current_plan,'requests',requests);
end $$;

create or replace function public.x30_plan_change_v1(
  p_academy_id uuid, p_operation_id uuid, p_action text, p_payload jsonb
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; previous academy.platform_commerce_operations; fingerprint text;
  sub academy.platform_subscriptions; from_plan academy.platform_plan_versions; to_plan academy.platform_plan_versions;
  request academy.platform_plan_change_requests; request_id uuid:=gen_random_uuid(); effective_on date;
  result jsonb; change_type text; actor_is_platform boolean;
begin
  if p_academy_id is null or p_operation_id is null or p_action not in ('propose','accept','decline','reconcile')
    or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Invalid plan change' using errcode='22023';
  end if;
  actor_is_platform := exists(select 1 from academy.platform_grants g
    where g.subject=academy.verified_subject() and g.active);
  if p_action in ('propose','reconcile') then
    subject_id:=academy.m1_platform();
  else
    subject_id:=academy.i2_owner(p_academy_id);
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||p_operation_id::text,0));
  fingerprint:=encode(extensions.digest(jsonb_build_array(p_academy_id,p_action,p_payload)::text,'sha256'),'hex');
  select * into previous from academy.platform_commerce_operations o
    where o.actor=subject_id and o.id=p_operation_id;
  if found then
    if previous.academy_id is distinct from p_academy_id or previous.fingerprint is distinct from fingerprint then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return previous.result;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||p_academy_id::text,0));

  if p_action='propose' then
    if p_payload ?| array['toPlan','effectiveOn'] is not true
      or (p_payload->>'toPlan') is null or (p_payload->>'effectiveOn') is null then
      raise exception 'Invalid plan change' using errcode='22023';
    end if;
    select * into sub from academy.platform_subscriptions where academy_id=p_academy_id for update;
    if not found then raise exception 'Subscription unavailable' using errcode='22023'; end if;
    select * into from_plan from academy.platform_plan_versions where id=sub.plan_id;
    select * into to_plan from academy.platform_plan_versions where id=(p_payload->>'toPlan')::uuid;
    effective_on:=(p_payload->>'effectiveOn')::date;
    if not found or effective_on is null or effective_on < sub.period_end + 1 then
      raise exception 'Invalid plan change' using errcode='22023';
    end if;
    if to_plan.price > from_plan.price then change_type:='price_increase';
    elsif to_plan.program_limit < from_plan.program_limit then change_type:='limit_decrease';
    else raise exception 'No accepted reduction' using errcode='22023'; end if;
    insert into academy.platform_plan_change_requests(
      id,academy_id,subscription_id,from_plan_id,to_plan_id,change_type,effective_on,
      current_price,new_price,current_program_limit,new_program_limit,created_by)
      values(request_id,p_academy_id,sub.id,from_plan.id,to_plan.id,change_type,effective_on,
        from_plan.price,to_plan.price,from_plan.program_limit,to_plan.program_limit,subject_id);
    result:=jsonb_build_object('id',request_id,'action','plan_change_propose','status','pending',
      'changeType',change_type,'effectiveOn',effective_on,'fromVersion',from_plan.version,'toVersion',to_plan.version);
  elsif p_action in ('accept','decline') then
    if (p_payload->>'changeId') is null then raise exception 'Invalid plan change' using errcode='22023'; end if;
    select * into request from academy.platform_plan_change_requests
      where id=(p_payload->>'changeId')::uuid and academy_id=p_academy_id for update;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    if request.status <> 'pending' then raise exception 'Plan change changed' using errcode='PT412'; end if;
    update academy.platform_plan_change_requests
      set status=case when p_action='accept' then 'accepted' else 'declined' end,
          accepted_at=case when p_action='accept' then now() else null end,
          accepted_by=case when p_action='accept' then subject_id else null end,
          resolved_at=now(), resolved_by=subject_id, updated_at=now()
      where id=request.id;
    result:=jsonb_build_object('id',request.id,'action','plan_change_'||p_action,
      'status',case when p_action='accept' then 'accepted' else 'declined' end,
      'effectiveOn',request.effective_on,'toVersion',(select version from academy.platform_plan_versions where id=request.to_plan_id));
  else
    if (p_payload->>'changeId') is null then raise exception 'Invalid plan change' using errcode='22023'; end if;
    select * into request from academy.platform_plan_change_requests
      where id=(p_payload->>'changeId')::uuid and academy_id=p_academy_id for update;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    if request.status='pending' and request.effective_on <= academy.x23_local_day(p_academy_id) then
      update academy.platform_plan_change_requests set status='cancelled',resolved_at=now(),resolved_by=subject_id,updated_at=now()
        where id=request.id;
      result:=jsonb_build_object('id',request.id,'action','plan_change_reconcile','status','cancelled',
        'subscriptionPlanUnchanged',true,'effectiveOn',request.effective_on);
    else
      result:=jsonb_build_object('id',request.id,'action','plan_change_reconcile','status',request.status,
        'subscriptionPlanUnchanged',true,'effectiveOn',request.effective_on);
    end if;
  end if;
  insert into academy.platform_commerce_operations values(subject_id,p_operation_id,p_academy_id,fingerprint,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,p_academy_id,('platform_commerce.'||(result->>'action')),p_operation_id,result);
  return result;
end $$;

create or replace function public.x30_benefit_migration_v1(
  p_academy_id uuid, p_operation_id uuid, p_action text, p_payload jsonb
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; previous academy.platform_commerce_operations; fingerprint text;
  v_effective_on date; v_benefit text; v_from_version integer; v_to_version integer; migration_id uuid:=gen_random_uuid(); result jsonb;
begin
  if p_academy_id is null or p_operation_id is null or p_action not in ('apply','list')
    or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Invalid benefit migration' using errcode='22023'; end if;
  if p_action='apply' then
    subject_id:=academy.m1_platform();
    if p_payload->>'approved' <> 'true' then raise exception 'Explicit approval required' using errcode='22023'; end if;
    v_benefit:=nullif(btrim(p_payload->>'benefit'),''); v_from_version:=(p_payload->>'fromVersion')::integer;
    v_to_version:=(p_payload->>'toVersion')::integer; v_effective_on:=(p_payload->>'effectiveOn')::date;
    if v_benefit is null or v_from_version is null or v_to_version is null or v_to_version <= v_from_version or v_effective_on is null then
      raise exception 'Invalid benefit migration' using errcode='22023';
    end if;
  else
    if exists(select 1 from academy.platform_grants g where g.subject=academy.verified_subject() and g.active) then
      subject_id:=academy.m1_platform();
    else subject_id:=academy.i2_owner(p_academy_id); end if;
  end if;
  fingerprint:=encode(extensions.digest(jsonb_build_array(p_academy_id,p_action,p_payload)::text,'sha256'),'hex');
  select * into previous from academy.platform_commerce_operations o where o.actor=subject_id and o.id=p_operation_id;
  if found then
    if previous.academy_id is distinct from p_academy_id or previous.fingerprint is distinct from fingerprint then raise exception 'Original intent conflicts' using errcode='23505'; end if;
    return previous.result;
  end if;
  if p_action='apply' then
    insert into academy.platform_benefit_migrations(id,academy_id,from_version,to_version,benefit,effective_on,approved_by,operation_id,migrated_by)
      values(migration_id,p_academy_id,v_from_version,v_to_version,v_benefit,v_effective_on,subject_id,p_operation_id,subject_id)
      on conflict (academy_id,from_version,to_version,benefit) do update set effective_on=excluded.effective_on,approved_by=excluded.approved_by;
    select bm.id into migration_id from academy.platform_benefit_migrations bm
      where bm.academy_id=p_academy_id and bm.from_version=v_from_version and bm.to_version=v_to_version and bm.benefit=v_benefit;
    result:=jsonb_build_object('id',migration_id,'action','benefit_migration_apply','status','approved','effectiveOn',v_effective_on);
  else
    select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'fromVersion',m.from_version,'toVersion',m.to_version,
      'benefit',m.benefit,'effectiveOn',m.effective_on,'approvedBy',m.approved_by) order by m.effective_on,m.id),'[]'::jsonb)
      into result from academy.platform_benefit_migrations m where m.academy_id=p_academy_id;
  end if;
  insert into academy.platform_commerce_operations values(subject_id,p_operation_id,p_academy_id,fingerprint,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,p_academy_id,'platform_commerce.'||case when p_action='apply' then 'benefit_migration_apply' else 'benefit_migration_list' end,p_operation_id,result);
  return result;
end $$;

create or replace function public.x30_benefit_migration_context(p_academy_id uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare result jsonb;
begin
  if p_academy_id is null then raise exception 'Access denied' using errcode='42501'; end if;
  if exists(select 1 from academy.platform_grants g where g.subject=academy.verified_subject() and g.active) then
    perform academy.m1_platform();
  else
    perform academy.i2_owner(p_academy_id);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'fromVersion',m.from_version,'toVersion',m.to_version,
    'benefit',m.benefit,'effectiveOn',m.effective_on,'approvedBy',m.approved_by) order by m.effective_on,m.id),'[]'::jsonb)
    into result from academy.platform_benefit_migrations m where m.academy_id=p_academy_id;
  return result;
end $$;

create or replace function public.x30_demo_context() returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare result jsonb;
begin
  perform academy.m1_platform();
  select coalesce(jsonb_agg(jsonb_build_object(
    'academyId',l.academy_id,'name',a.name,'status',case when l.deleted_at is not null then 'deleted' when l.held_at is not null then 'held' else 'active' end,
    'lastActiveAt',l.last_active_at,'heldAt',l.held_at,'deletedAt',l.deleted_at,
    'invitationId',i.id,'deliveryStatus',d.status,'deliveryAttempts',d.attempts,
    'deliveryChannel',d.channel,'expiresAt',i.expires_at)
    order by l.seeded_at desc,l.academy_id),'[]'::jsonb)
    into result
    from academy.platform_demo_lifecycle l
    join academy.academies a on a.id=l.academy_id
    left join lateral (select * from academy.platform_demo_invitations i0 where i0.academy_id=l.academy_id order by i0.created_at desc limit 1) i on true
    left join academy.platform_demo_deliveries d on d.invitation_id=i.id;
  return jsonb_build_object('demos',result);
end $$;

create or replace function public.x30_demo_lifecycle_v1(p_academy_id uuid,p_operation_id uuid,p_action text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; previous academy.platform_commerce_operations; fingerprint text; lifecycle academy.platform_demo_lifecycle; result jsonb;
begin
  if p_academy_id is null or p_operation_id is null or p_action not in ('hold','delete') then raise exception 'Invalid demo lifecycle' using errcode='22023'; end if;
  subject_id:=academy.m1_platform();
  fingerprint:=encode(extensions.digest(jsonb_build_array(p_academy_id,p_action)::text,'sha256'),'hex');
  select * into previous from academy.platform_commerce_operations where actor=subject_id and id=p_operation_id;
  if found then
    if previous.academy_id is distinct from p_academy_id or previous.fingerprint is distinct from fingerprint then raise exception 'Original intent conflicts' using errcode='23505'; end if;
    return previous.result;
  end if;
  select * into lifecycle from academy.platform_demo_lifecycle where academy_id=p_academy_id for update;
  if not found then raise exception 'Demo not found' using errcode='22023'; end if;
  if p_action='hold' then
    if lifecycle.deleted_at is not null then raise exception 'Demo has been deleted' using errcode='22023'; end if;
    update academy.platform_demo_lifecycle set held_at=coalesce(held_at,now()) where academy_id=p_academy_id;
    result:=jsonb_build_object('id',p_academy_id,'action','hold_demo','status','held');
  else
    if lifecycle.held_at is null or lifecycle.deleted_at is not null then raise exception 'Demo is not held' using errcode='22023'; end if;
    update academy.platform_demo_lifecycle set deleted_at=coalesce(deleted_at,now()) where academy_id=p_academy_id;
    update academy.academies set name=case when name like '% (deleted)' then name else name||' (deleted)' end where id=p_academy_id;
    result:=jsonb_build_object('id',p_academy_id,'action','delete_demo','status','deleted');
  end if;
  insert into academy.platform_commerce_operations values(subject_id,p_operation_id,p_academy_id,fingerprint,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details) values(subject_id,p_academy_id,'platform_commerce.'||p_action||'_demo',p_operation_id,result);
  return result;
end $$;

do $$
declare definition text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition,'x30_set_demo_delivery')=0 then raise exception 'Unexpected gateway path contract'; end if;
  definition:=replace(definition,'x30_set_demo_delivery','x30_set_demo_delivery|x30_plan_change_context|x30_plan_change_v1|x30_benefit_migration_v1|x30_demo_context|x30_demo_lifecycle_v1');
  execute definition;
end $$;

do $$
declare entry record;
begin
  for entry in select n.nspname,f.oid::regprocedure as signature from pg_proc f join pg_namespace n on n.oid=f.pronamespace
    where n.nspname='public' and f.proname in ('x30_plan_change_context','x30_plan_change_v1','x30_benefit_migration_v1','x30_benefit_migration_context','x30_demo_context','x30_demo_lifecycle_v1')
  loop
    execute format('revoke all on function %s from public,anon,authenticated',entry.signature);
    execute format('grant execute on function %s to authenticated',entry.signature);
  end loop;
end $$;

do $$
declare definition text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition,'x30_benefit_migration_context')=0 then
    definition:=replace(definition,'x30_benefit_migration_v1','x30_benefit_migration_v1|x30_benefit_migration_context');
    execute definition;
  end if;
end $$;
