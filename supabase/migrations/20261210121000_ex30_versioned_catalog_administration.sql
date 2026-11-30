-- Drafts are separate from agreed commercial terms. Published prices and units
-- stay in the existing billing tables under immutable version identifiers.
create table academy.platform_catalog_versions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('plan','addon')),
  family text not null check (family ~ '^[a-z][a-z0-9_]{0,39}$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  price bigint not null check (price between 1 and 1000000000),
  program_limit integer not null check (program_limit between 1 and 1000000),
  storage_bytes bigint not null check (storage_bytes between 1 and 1000000000000),
  unit text not null check (unit in ('programs','storage_gb','flat')),
  eligible_from integer not null check (eligible_from between 1 and 1000000),
  effective_on date not null check (effective_on between date '2000-01-01' and date '9998-12-31'),
  revision integer not null default 1 check (revision > 0),
  status text not null default 'draft' check (status in ('draft','published','retired')),
  plan_id uuid unique references academy.platform_plan_versions,
  addon_code text unique references academy.platform_addon_catalog,
  check (
    (status='draft' and plan_id is null and addon_code is null)
    or (status<>'draft' and kind='plan' and plan_id is not null and addon_code is null)
    or (status<>'draft' and kind='addon' and plan_id is null and addon_code is not null)
  )
);
alter table academy.platform_catalog_versions enable row level security;
revoke all on academy.platform_catalog_versions from public,anon,authenticated;

insert into academy.platform_catalog_versions(kind,family,name,price,program_limit,storage_bytes,unit,eligible_from,effective_on,status,plan_id)
select 'plan','standard','Standard',price,program_limit,storage_limit_bytes,'flat',1,'2000-01-01','published',id
from academy.platform_plan_versions;
insert into academy.platform_catalog_versions(kind,family,name,price,program_limit,storage_bytes,unit,eligible_from,effective_on,status,addon_code)
select 'addon',code,name,unit_price,1,1,unit,eligible_from_version,'2000-01-01',
  case when active then 'published' else 'retired' end,code
from academy.platform_addon_catalog;

create function academy.x30_catalog_available(plan uuid, addon text, on_day date) returns boolean
language sql security invoker set search_path='' as $$
  select not exists(select from academy.platform_catalog_versions c
    where (c.plan_id=plan or c.addon_code=addon)
      and (c.status='retired' or c.effective_on>on_day))
$$;

create function academy.x30_catalog_context() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare response jsonb;
begin
  perform academy.m1_platform();
  select jsonb_build_object('items',coalesce(jsonb_agg(q.item order by q.kind,q.family,q.version desc nulls first,q.id),'[]'),
    'total',(select count(*) from academy.platform_catalog_versions)) into response
  from (
    select c.id,c.kind,c.family,p.version,jsonb_build_object('id',c.id,'kind',c.kind,'family',c.family,
      'name',c.name,'price',c.price,'programLimit',c.program_limit,'storageBytes',c.storage_bytes,
      'unit',c.unit,'eligibleFrom',c.eligible_from,'effectiveOn',c.effective_on,'status',c.status,
      'revision',c.revision,'version',p.version) as item
    from academy.platform_catalog_versions c
    left join academy.platform_plan_versions p on p.id=c.plan_id
    order by (c.status='draft') desc,c.kind,c.family,p.version desc nulls first,c.id limit 50
  ) q;
  return response;
end $$;

create function academy.x30_catalog_command(op uuid,act text,body jsonb) returns jsonb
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
    if body-array['id','revision','kind','family','name','price','programLimit','storageBytes','unit','eligibleFrom','effectiveOn']<>'{}'
      or (item_id is null and expected is not null)
      or (item_id is not null and (item.status<>'draft' or item.kind is distinct from body->>'kind' or item.family is distinct from body->>'family')) then
      raise exception 'Invalid catalog draft' using errcode='22023';
    end if;
    insert into academy.platform_catalog_versions(id,kind,family,name,price,program_limit,storage_bytes,unit,eligible_from,effective_on)
    values(coalesce(item_id,gen_random_uuid()),body->>'kind',body->>'family',btrim(body->>'name'),(body->>'price')::bigint,
      (body->>'programLimit')::integer,(body->>'storageBytes')::bigint,body->>'unit',
      (body->>'eligibleFrom')::integer,(body->>'effectiveOn')::date)
    on conflict(id) do update set name=excluded.name,price=excluded.price,program_limit=excluded.program_limit,
      storage_bytes=excluded.storage_bytes,unit=excluded.unit,eligible_from=excluded.eligible_from,
      effective_on=excluded.effective_on,revision=platform_catalog_versions.revision+1
    returning * into item;
  elsif act in ('catalog_publish','catalog_retire') then
    if body-array['id','revision']<>'{}' or item_id is null then
      raise exception 'Invalid catalog transition' using errcode='22023';
    end if;
    if act='catalog_publish' and item.status='draft' then
      if item.kind='plan' then
        select greatest(coalesce(max(version),2),2)+1 into offer_version from academy.platform_plan_versions;
        insert into academy.platform_plan_versions(version,price,trial_days,program_limit,storage_limit_bytes,created_by)
          values(offer_version,item.price,14,item.program_limit,item.storage_bytes,subject_id) returning id into offer_id;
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

revoke all on function academy.x30_catalog_available(uuid,text,date), academy.x30_catalog_context(),
  academy.x30_catalog_command(uuid,text,jsonb) from public,anon,authenticated;

-- Validate eligibility after the original-operation check in each existing writer.
do $$
declare
  entry record;
  definition text;
begin
  for entry in select * from (values
    ('academy.x23_command_before_prepaid(uuid,uuid,text,jsonb)'::regprocedure,
      'select * into plan from academy.platform_plan_versions where id=target;',
      'perform pg_advisory_xact_lock_shared(hashtextextended(''platform-commerce-offer-catalog'',0));
       select * into plan from academy.platform_plan_versions where id=target and academy.x30_catalog_available(id,null,academy.x23_local_day(a));'),
    ('public.x30_plan_change_v1(uuid,uuid,text,jsonb)'::regprocedure,
      'select * into to_plan from academy.platform_plan_versions where id=(p_payload->>''toPlan'')::uuid;',
      'perform pg_advisory_xact_lock_shared(hashtextextended(''platform-commerce-offer-catalog'',0));
       select * into to_plan from academy.platform_plan_versions where id=(p_payload->>''toPlan'')::uuid and academy.x30_catalog_available(id,null,academy.x23_local_day(p_academy_id));'),
    ('academy.x30_completion_before_prepaid(uuid,uuid,text,jsonb)'::regprocedure,
      'select c.* into line from academy.platform_addon_catalog c where c.code=(p_payload->>''code'') and c.active;',
      'perform pg_advisory_xact_lock_shared(hashtextextended(''platform-commerce-offer-catalog'',0));
       select c.* into line from academy.platform_addon_catalog c
       where c.code=(p_payload->>''code'') and c.active
         and academy.x30_catalog_available(null,c.code,academy.x23_local_day(p_academy_id))
         and not exists(
           select from academy.platform_subscription_addons existing
           join academy.platform_catalog_versions old on old.addon_code=existing.addon_code
           join academy.platform_catalog_versions offered on offered.addon_code=c.code and offered.family=old.family
           where existing.subscription_id=sub.id
             and (existing.removed_on is null or existing.removed_on>(p_payload->>''effectiveOn'')::date)
         );'),
    ('academy.x30_completion_context_before_prepaid(uuid)'::regprocedure,
      'from academy.platform_addon_catalog c where c.active)',
      'from academy.platform_addon_catalog c where c.active and c.eligible_from_version<=plan.version and academy.x30_catalog_available(null,c.code,academy.x23_local_day(p_academy_id)))')
  ) as replacements(target,previous,next)
  loop
    definition:=pg_get_functiondef(entry.target);
    if strpos(definition,entry.previous)=0 then raise exception 'Unexpected catalog consumer %',entry.target; end if;
    execute replace(definition,entry.previous,entry.next);
  end loop;
end $$;

alter function public.x23_command_v1(uuid,uuid,text,jsonb) set schema academy;
alter function academy.x23_command_v1(uuid,uuid,text,jsonb) rename to x23_command_before_catalog;
revoke all on function academy.x23_command_before_catalog(uuid,uuid,text,jsonb) from public,anon,authenticated;
create function public.x23_command_v1(a uuid,op uuid,act text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
begin
  if act in ('catalog_save','catalog_publish','catalog_retire') then
    if a is not null then raise exception 'Invalid scope' using errcode='22023'; end if;
    return academy.x30_catalog_command(op,act,payload);
  end if;
  return academy.x23_command_before_catalog(a,op,act,payload);
end $$;
revoke all on function public.x23_command_v1(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.x23_command_v1(uuid,uuid,text,jsonb) to authenticated;

alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_catalog;
revoke all on function academy.x23_context_before_catalog(uuid,text) from public,anon,authenticated;
create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare response jsonb; available jsonb;
begin
  if v='platform_catalog' then
    if a is not null then raise exception 'Invalid scope' using errcode='22023'; end if;
    return academy.x30_catalog_context();
  end if;
  response:=academy.x23_context_before_catalog(a,v);
  if v='platform' then
    select coalesce(jsonb_agg(value order by n),'[]') into available
      from jsonb_array_elements(response->'plans') with ordinality p(value,n)
      where academy.x30_catalog_available((value->>'id')::uuid,null,
        coalesce(academy.x23_local_day(a),(academy.x23_now() at time zone 'UTC')::date));
    return jsonb_set(response,'{plans}',available)||'{"platformCatalogAvailable":true}';
  end if;
  return response;
end $$;
revoke all on function public.x23_context_v1(uuid,text) from public,anon,authenticated;
grant execute on function public.x23_context_v1(uuid,text) to authenticated;
