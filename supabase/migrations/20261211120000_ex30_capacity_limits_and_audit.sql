-- EX-30 approved capacity limits, commercial status and scoped audit.
-- Player, branch and staff limits come from the versioned offer. A version
-- without an approved number keeps its existing behavior. Free-tier caps are
-- shown as approved reference values but are not enforced until the
-- free-tier operation-blocking decision is recorded.
alter table academy.platform_plan_versions
  add column if not exists player_limit integer check (player_limit > 0),
  add column if not exists branch_limit integer check (branch_limit > 0),
  add column if not exists staff_limit integer check (staff_limit > 0);

alter table academy.platform_catalog_versions
  add column if not exists player_limit integer check (player_limit > 0),
  add column if not exists branch_limit integer check (branch_limit > 0),
  add column if not exists staff_limit integer check (staff_limit > 0);

-- One exception ledger for every metered capacity. Existing program grants keep
-- their identifiers and expiry semantics.
alter table academy.platform_program_exceptions rename to platform_capacity_exceptions;
alter table academy.platform_capacity_exceptions rename column program_limit to limit_value;
alter table academy.platform_capacity_exceptions
  add column resource text not null default 'program'
    check (resource in ('program','player','branch','staff'));
drop index if exists academy.platform_program_exceptions_scope;
create index platform_capacity_exceptions_scope
  on academy.platform_capacity_exceptions(academy_id,resource,expires_at);

create function academy.x30_capacity_base(a uuid, resource text) returns bigint
language sql stable security invoker set search_path='' as $$
  select case resource
    when 'program' then p.program_limit::bigint
    when 'player' then p.player_limit::bigint
    when 'branch' then p.branch_limit::bigint
    when 'staff' then p.staff_limit::bigint
    when 'storage' then p.storage_limit_bytes
  end
  from academy.platform_subscriptions s join academy.platform_plan_versions p on p.id=s.plan_id
  where s.academy_id=a
$$;

create function academy.x30_capacity_limit(a uuid, resource text) returns bigint
language sql stable security invoker set search_path='' as $$
  select greatest(
    case when resource='program' then coalesce(academy.x30_prepaid_limit(a,'programs'),academy.x30_capacity_base(a,resource))
         when resource='storage' then coalesce(academy.x30_prepaid_limit(a,'storage'),academy.x30_capacity_base(a,resource))
         else academy.x30_capacity_base(a,resource) end,
    (select max(e.limit_value) from academy.platform_capacity_exceptions e
      where e.academy_id=a and e.resource=x30_capacity_limit.resource and e.expires_at>academy.x23_now()))
$$;

create or replace function academy.x30_program_limit(a uuid) returns bigint
language sql stable security invoker set search_path='' as $$
  select academy.x30_capacity_limit(a,'program')
$$;

create function academy.x30_capacity_used(a uuid, resource text) returns bigint
language sql stable security invoker set search_path='' as $$
  select case resource
    when 'program' then (select count(*) from academy.training_programs where academy_id=a)
    when 'player' then (select count(*) from academy.players where academy_id=a and archived_at is null)
    when 'branch' then (select count(*) from academy.branches where academy_id=a)
    when 'staff' then (select count(distinct identity_id) from academy.memberships
      where academy_id=a and status='active' and role in ('owner','manager','trainer'))
    when 'storage' then (select u.storage_bytes from academy.platform_usage_snapshots u
      where u.academy_id=a and u.measured_on<=academy.x23_local_day(a) order by u.measured_on desc limit 1)
  end
$$;

create function academy.x30_capacity_limits(a uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare subscribed boolean; limits jsonb; measurement record;
begin
  select exists(select from academy.platform_subscriptions s where s.academy_id=a) into subscribed;
  select * into measurement from academy.platform_usage_snapshots u where u.academy_id=a
    and u.measured_on<=academy.x23_local_day(a) order by u.measured_on desc limit 1;
  select jsonb_object_agg(r.resource, jsonb_build_object(
    'base',academy.x30_capacity_base(a,r.resource),
    'effective',academy.x30_capacity_limit(a,r.resource),
    'used',academy.x30_capacity_used(a,r.resource),
    'exception',(select jsonb_build_object('limit',e.limit_value,
        'expiresOn',(e.expires_at at time zone coalesce((select timezone from academy.academies where id=a),'UTC'))::date,
        'reason',e.reason)
      from academy.platform_capacity_exceptions e where e.academy_id=a
        and e.resource=r.resource and e.expires_at>academy.x23_now()
      order by e.expires_at desc limit 1)))
    into limits
  from (values ('program'),('player'),('branch'),('staff'),('storage')) r(resource);
  return jsonb_build_object(
    'subscribed',subscribed,
    'enforced',subscribed,
    'resources',limits,
    'storageMeasuredOn',measurement.measured_on,
    'freeReference',case when subscribed then null else jsonb_build_object(
      'player',25,'branch',1,'staff',2,'storage',104857600) end);
end $$;

create function academy.x30_commercial_status(a uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare academy_row academy.academies; state text; paid_through date; cancelled boolean;
begin
  select * into academy_row from academy.academies where id=a;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  select max(i.period_end) into paid_through from academy.platform_invoices i
    join academy.platform_settlements s on s.invoice_id=i.id
    join academy.platform_subscriptions sub on sub.id=i.subscription_id
    where sub.academy_id=a;
  select exists(select from academy.platform_renewal_cancellations c
    join academy.platform_subscriptions s on s.id=c.subscription_id where s.academy_id=a) into cancelled;
  if not academy_row.setup_complete then state:='setup_incomplete';
  elsif not exists(select from academy.platform_subscriptions s where s.academy_id=a) then state:='free';
  elsif cancelled and paid_through is not null and paid_through>=academy.x23_local_day(a) then state:='cancelled_paid';
  else state:=academy.x23_state(a);
  end if;
  return jsonb_build_object(
    'state',state,
    'accountType',academy_row.account_type,
    'setupComplete',academy_row.setup_complete,
    'paidThrough',paid_through,
    'nextAction',case state
      when 'setup_incomplete' then 'complete_setup'
      when 'free' then 'choose_plan'
      when 'scheduled' then 'await_start'
      when 'trial' then 'review_plan'
      when 'due' then 'submit_payment'
      when 'grace' then 'submit_payment'
      when 'restricted' then 'renew_plan'
      when 'cancelled_paid' then 'access_until_paid_through'
      when 'active' then 'none'
      else 'review_plan' end);
end $$;

create function academy.x30_commercial_audit(p_academy uuid, p_before bigint, p_action text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare items jsonb; next_before bigint;
begin
  perform academy.m1_platform();
  if p_academy is not null and not exists(select from academy.academies where id=p_academy and account_type<>'demo') then
    raise exception 'Access denied' using errcode='42501';
  end if;
  if p_before is not null and p_before<1 then raise exception 'Invalid audit cursor' using errcode='22023'; end if;
  if p_action is not null and p_action !~ '^[a-z0-9_.]{1,80}$' then
    raise exception 'Invalid audit filter' using errcode='22023';
  end if;
  with events as materialized (
    select e.id,e.action,e.created_at,e.academy_id,e.operation_id,a.name
    from academy.audit_events e left join academy.academies a on a.id=e.academy_id
    where (e.action like 'platform_commerce.%' or e.action like 'platform_prepaid.%')
      and (p_academy is null or e.academy_id=p_academy)
      and (p_action is null or e.action=p_action)
      and (p_before is null or e.id<p_before)
    order by e.id desc limit 20
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id::text,'event',q.action,'at',q.created_at,
      'academy',q.academy_id,'academyName',q.name,'operation',q.operation_id) order by q.id desc),'[]'),
    (select min(q.id) from events q)
    into items,next_before from events q;
  return jsonb_build_object('items',items,'nextBefore',next_before,
    'total',(select count(*) from academy.audit_events e
      where (e.action like 'platform_commerce.%' or e.action like 'platform_prepaid.%')
        and (p_academy is null or e.academy_id=p_academy)
        and (p_action is null or e.action=p_action)));
end $$;

-- Enforce the approved plan capacities atomically on every consuming writer.
create or replace function academy.x23_check_write(a uuid,kind text) returns void
language plpgsql volatile security invoker set search_path='' as $$
declare state text; quota bigint; used bigint; resource text;
begin
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
  select academy.x23_state(a) into state;
  if state is null then return; end if;
  if state in ('scheduled','restricted') then
    raise exception 'Academy subscription restricts new work' using errcode='PT423';
  end if;
  resource:=case kind when 'program' then 'program' when 'registration' then 'player'
    when 'branch' then 'branch' when 'staff' then 'staff' end;
  if resource is null then return; end if;
  quota:=academy.x30_capacity_limit(a,resource);
  if quota is null then return; end if;
  used:=academy.x30_capacity_used(a,resource);
  if used>=quota then
    raise exception '% plan limit reached',
      case resource when 'program' then 'Program' when 'player' then 'Player'
        when 'branch' then 'Branch' else 'Staff' end
      using errcode='PT426';
  end if;
end $$;

create function academy.x30_capacity_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_table_name='memberships' then
    if new.role in ('owner','manager','trainer') and new.status='active' then
      perform academy.x23_check_write(new.academy_id,'staff');
    end if;
  else
    perform academy.x23_check_write(new.academy_id,'branch');
  end if;
  return new;
end $$;
create trigger x30_branch_guard before insert on academy.branches
  for each row execute function academy.x30_capacity_guard();
create trigger x30_staff_guard before insert on academy.memberships
  for each row execute function academy.x30_capacity_guard();

-- Signed Platform grant for any metered capacity, replay-safe by operation ID.
create function academy.x30_grant_capacity(a uuid,op uuid,payload jsonb) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
declare subject_id text; intent text; original academy.platform_commerce_operations;
  resource text; quota integer; reason text; expires_at timestamptz; result jsonb;
begin
  subject_id:=academy.m1_platform();
  if a is null or op is null or jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Invalid capacity exception' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||op::text,0));
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
  intent:=encode(extensions.digest(jsonb_build_array(a,'platform_grant_capacity_exception',payload)::text,'sha256'),'hex');
  select * into original from academy.platform_commerce_operations o where o.actor=subject_id and o.id=op;
  if found then
    if original.academy_id is distinct from a or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;
  if payload-array['resource','limit','expiresOn','reason']<>'{}'::jsonb
    or jsonb_typeof(payload->'resource') is distinct from 'string'
    or (payload->>'resource') not in ('program','player','branch','staff')
    or jsonb_typeof(payload->'limit') is distinct from 'number'
    or coalesce(payload->>'limit','') !~ '^[1-9][0-9]{0,8}$'
    or jsonb_typeof(payload->'expiresOn') is distinct from 'string'
    or coalesce(payload->>'expiresOn','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or jsonb_typeof(payload->'reason') is distinct from 'string'
    or char_length(btrim(payload->>'reason')) not between 1 and 300
    or (payload->>'reason') ~ '[[:cntrl:]]' then
    raise exception 'Invalid capacity exception' using errcode='22023';
  end if;
  resource:=payload->>'resource';
  quota:=(payload->>'limit')::integer;
  reason:=btrim(payload->>'reason');
  select ((payload->>'expiresOn')::date+1)::timestamp at time zone ac.timezone into expires_at
    from academy.academies ac where ac.id=a and ac.account_type<>'demo';
  if expires_at is null or expires_at<=academy.x23_now() or academy.x30_capacity_limit(a,resource) is null
    or quota<=academy.x30_capacity_limit(a,resource) then
    raise exception 'Capacity exception must extend current capacity with a future expiry' using errcode='PT412';
  end if;
  insert into academy.platform_capacity_exceptions(id,academy_id,resource,limit_value,expires_at,reason,issued_at)
    values(op,a,resource,quota,expires_at,reason,academy.x23_now());
  result:=jsonb_build_object('id',op,'action','platform_grant_capacity_exception','resource',resource,
    'limit',quota,'expiresAt',expires_at);
  insert into academy.platform_commerce_operations values(subject_id,op,a,intent,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,a,'platform_commerce.platform_grant_capacity_exception',op,result);
  return result;
end $$;

revoke all on function academy.x30_capacity_base(uuid,text), academy.x30_capacity_limit(uuid,text),
  academy.x30_capacity_used(uuid,text), academy.x30_capacity_limits(uuid),
  academy.x30_commercial_status(uuid), academy.x30_commercial_audit(uuid,bigint,text),
  academy.x30_grant_capacity(uuid,uuid,jsonb), academy.x30_capacity_guard()
  from public,anon,authenticated;

-- The existing program grant writer now targets the shared capacity ledger.
do $$
declare definition text;
begin
  definition:=pg_get_functiondef('academy.x23_command_before_catalog(uuid,uuid,text,jsonb)'::regprocedure);
  if strpos(definition,'insert into academy.platform_program_exceptions values(')=0 then
    raise exception 'Unexpected program exception writer';
  end if;
  definition:=replace(definition,
    'insert into academy.platform_program_exceptions values(',
    'insert into academy.platform_capacity_exceptions(id,academy_id,limit_value,expires_at,reason,issued_at) values(');
  if strpos(definition,'academy.platform_program_exceptions')>0 then
    raise exception 'Unpatched program exception reference';
  end if;
  execute definition;
end $$;

alter function public.x23_command_v1(uuid,uuid,text,jsonb) set schema academy;
alter function academy.x23_command_v1(uuid,uuid,text,jsonb) rename to x23_command_before_capacity;
revoke all on function academy.x23_command_before_capacity(uuid,uuid,text,jsonb) from public,anon,authenticated;
create function public.x23_command_v1(a uuid,op uuid,act text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
begin
  if act='platform_grant_capacity_exception' then
    if a is null then raise exception 'Invalid scope' using errcode='22023'; end if;
    return academy.x30_grant_capacity(a,op,payload);
  end if;
  return academy.x23_command_before_capacity(a,op,act,payload);
end $$;
revoke all on function public.x23_command_v1(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.x23_command_v1(uuid,uuid,text,jsonb) to authenticated;

alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_capacity;
revoke all on function academy.x23_context_before_capacity(uuid,text) from public,anon,authenticated;
create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare response jsonb;
begin
  response:=academy.x23_context_before_capacity(a,v);
  if a is not null and v in ('owner','platform') then
    return response||jsonb_build_object('commercialStatus',academy.x30_commercial_status(a),
      'capacity',academy.x30_capacity_limits(a),'capacityExceptionsAvailable',true);
  end if;
  return response;
end $$;
revoke all on function public.x23_context_v1(uuid,text) from public,anon,authenticated;
grant execute on function public.x23_context_v1(uuid,text) to authenticated;

-- Platform audit browsing keeps its authority check inside the academy
-- function; the public wrapper exists only for the signed gateway route.
create function public.x30_commercial_audit(p_academy uuid, p_before bigint, p_action text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='8s'
set lock_timeout='3s' as $$
begin
  return academy.x30_commercial_audit(p_academy,p_before,p_action);
end $$;
revoke all on function public.x30_commercial_audit(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.x30_commercial_audit(uuid,bigint,text) to authenticated;

-- The audit route joins the signed gateway allowlist with the existing
-- x23 routes; the check keeps the patch idempotent for replays.
do $$
declare definition text:=pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition,'|x30_commercial_audit|')=0 then
    if strpos(definition,'|x23_context_v1|')=0 then raise exception 'Unexpected signed gateway allowlist'; end if;
    execute replace(definition,'|x23_context_v1|','|x30_commercial_audit|x23_context_v1|');
  end if;
end $$;

-- Prospect conversion stays unavailable until a verified prospect identity is
-- bound to the request. The earlier draft trusted a caller-supplied email and
-- is not part of the approved launch path.
do $$
begin
  if exists(select from pg_proc f join pg_namespace n on n.oid=f.pronamespace
    where n.nspname='public' and f.proname='x30_convert_demo') then
    revoke all on function public.x30_convert_demo(uuid,text,text,text,text) from public,anon,authenticated;
  end if;
end $$;

-- The versioned offer carries every approved capacity. Drafts keep the earlier
-- wire shape when the new limits are omitted.
create or replace function academy.x30_catalog_context() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare response jsonb;
begin
  perform academy.m1_platform();
  select jsonb_build_object('items',coalesce(jsonb_agg(q.item order by q.kind,q.family,q.version desc nulls first,q.id),'[]'),
    'total',(select count(*) from academy.platform_catalog_versions)) into response
  from (
    select c.id,c.kind,c.family,p.version,jsonb_build_object('id',c.id,'kind',c.kind,'family',c.family,
      'name',c.name,'price',c.price,'programLimit',c.program_limit,'storageBytes',c.storage_bytes,
      'playerLimit',c.player_limit,'branchLimit',c.branch_limit,'staffLimit',c.staff_limit,
      'unit',c.unit,'eligibleFrom',c.eligible_from,'effectiveOn',c.effective_on,'status',c.status,
      'revision',c.revision,'version',p.version) as item
    from academy.platform_catalog_versions c
    left join academy.platform_plan_versions p on p.id=c.plan_id
    order by (c.status='draft') desc,c.kind,c.family,p.version desc nulls first,c.id limit 50
  ) q;
  return response;
end $$;

create or replace function academy.x30_catalog_command(op uuid,act text,body jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  subject_id text:=academy.m1_platform();
  intent text; original academy.platform_commerce_operations;
  item academy.platform_catalog_versions; item_id uuid; expected integer;
  offer_id uuid; offer_version integer; sku text; result jsonb;
begin
  if op is null or jsonb_typeof(body) is distinct from 'object' then
    raise exception 'Invalid catalog command' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||op::text,0));
  intent:=encode(extensions.digest(jsonb_build_array(null,act,body)::text,'sha256'),'hex');
  select * into original from academy.platform_commerce_operations o where o.actor=subject_id and o.id=op;
  if found then
    if original.academy_id is not null or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-offer-catalog',0));
  item_id:=(body->>'id')::uuid;
  expected:=(body->>'revision')::integer;
  if item_id is not null then
    select * into item from academy.platform_catalog_versions where id=item_id for update;
    if not found or item.revision is distinct from expected then
      raise exception 'Catalog version changed' using errcode='PT412';
    end if;
  end if;
  if act='catalog_save' then
    if body-array['id','revision','kind','family','name','price','programLimit','storageBytes','unit','eligibleFrom','effectiveOn','playerLimit','branchLimit','staffLimit']<>'{}'
      or ((body ?| array['playerLimit','branchLimit','staffLimit'])
        and (coalesce(body->>'playerLimit','') !~ '^[1-9][0-9]{0,6}$'
          or coalesce(body->>'branchLimit','') !~ '^[1-9][0-9]{0,6}$'
          or coalesce(body->>'staffLimit','') !~ '^[1-9][0-9]{0,6}$'))
      or (item_id is null and expected is not null)
      or (item_id is not null and (item.status<>'draft' or item.kind is distinct from body->>'kind' or item.family is distinct from body->>'family')) then
      raise exception 'Invalid catalog draft' using errcode='22023';
    end if;
    insert into academy.platform_catalog_versions(id,kind,family,name,price,program_limit,storage_bytes,
      player_limit,branch_limit,staff_limit,unit,eligible_from,effective_on)
    values(coalesce(item_id,gen_random_uuid()),body->>'kind',body->>'family',btrim(body->>'name'),(body->>'price')::bigint,
      (body->>'programLimit')::integer,(body->>'storageBytes')::bigint,
      (body->>'playerLimit')::integer,(body->>'branchLimit')::integer,(body->>'staffLimit')::integer,
      body->>'unit',(body->>'eligibleFrom')::integer,(body->>'effectiveOn')::date)
    on conflict(id) do update set name=excluded.name,price=excluded.price,program_limit=excluded.program_limit,
      storage_bytes=excluded.storage_bytes,player_limit=excluded.player_limit,branch_limit=excluded.branch_limit,
      staff_limit=excluded.staff_limit,unit=excluded.unit,eligible_from=excluded.eligible_from,
      effective_on=excluded.effective_on,revision=platform_catalog_versions.revision+1
    returning * into item;
  elsif act in ('catalog_publish','catalog_retire') then
    if body-array['id','revision']<>'{}' or item_id is null then
      raise exception 'Invalid catalog transition' using errcode='22023';
    end if;
    if act='catalog_publish' and item.status='draft' then
      if item.kind='plan' then
        select greatest(coalesce(max(version),2),2)+1 into offer_version from academy.platform_plan_versions;
        insert into academy.platform_plan_versions(version,price,trial_days,program_limit,storage_limit_bytes,
          player_limit,branch_limit,staff_limit,created_by)
          values(offer_version,item.price,14,item.program_limit,item.storage_bytes,
            item.player_limit,item.branch_limit,item.staff_limit,subject_id) returning id into offer_id;
      else
        if not exists(select from academy.platform_plan_versions where version=item.eligible_from) then
          raise exception 'Unknown eligible plan version' using errcode='22023';
        end if;
        sku:='addon_'||replace(item.id::text,'-','');
        insert into academy.platform_addon_catalog(code,name,eligible_from_version,unit_price,unit)
          values(sku,item.name,item.eligible_from,item.price,item.unit);
      end if;
      update academy.platform_catalog_versions set status='published',plan_id=offer_id,addon_code=sku,revision=revision+1
        where id=item_id returning * into item;
    elsif act='catalog_retire' and item.status='published' then
      if item.kind='addon' then
        update academy.platform_addon_catalog set active=false where code=item.addon_code;
      end if;
      update academy.platform_catalog_versions set status='retired',revision=revision+1
        where id=item_id returning * into item;
    else
      raise exception 'Catalog version changed' using errcode='PT412';
    end if;
  else
    raise exception 'Invalid catalog command' using errcode='22023';
  end if;
  result:=jsonb_build_object('id',item.id,'action',act,'status',item.status,'revision',item.revision);
  insert into academy.platform_commerce_operations values(subject_id,op,null,intent,result);
  insert into academy.audit_events(actor,action,operation_id,details)
    values(subject_id,'platform_commerce.'||act,op,result);
  return result;
end $$;
revoke all on function academy.x30_catalog_context(), academy.x30_catalog_command(uuid,text,jsonb)
  from public,anon,authenticated;
