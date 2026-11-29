-- EX-30 provider-free commercial completion.
-- Renewal, add-ons, usage snapshots, manual payment methods and demo seed
-- records are fictional, local-only and provider-neutral.

alter table academy.platform_plan_versions
  add column if not exists storage_limit_bytes bigint not null default 5000000000
    check (storage_limit_bytes > 0);

update academy.platform_plan_versions
set storage_limit_bytes = case when version >= 2 then 25000000000 else 5000000000 end
where storage_limit_bytes = 5000000000;

alter table academy.platform_subscriptions
  drop constraint if exists platform_subscriptions_check;
alter table academy.platform_subscriptions
  add constraint platform_subscriptions_dates_check check (
    trial_end >= trial_start and period_end >= period_start and due_on >= period_start and grace_end >= due_on
  );

alter table academy.platform_invoices
  add column if not exists billing_cycle text;

update academy.platform_invoices
set billing_cycle = period_start::text
where billing_cycle is null;

alter table academy.platform_invoices
  drop constraint if exists platform_invoices_subscription_id_key;

create unique index if not exists platform_invoice_cycle_unique
  on academy.platform_invoices(subscription_id, period_start);

alter table academy.platform_plan_change_requests
  add column if not exists applied_at timestamptz;

create table if not exists academy.platform_addon_catalog (
  code text primary key,
  name text not null,
  eligible_from_version integer not null default 1 check (eligible_from_version > 0),
  unit_price bigint not null check (unit_price > 0),
  unit text not null check (unit in ('programs','storage_gb','flat')),
  active boolean not null default true
);

insert into academy.platform_addon_catalog(code,name,eligible_from_version,unit_price,unit)
values
  ('extra_programs','Extra programs',1,50000,'programs'),
  ('extra_storage','Extra storage',1,25000,'storage_gb'),
  ('advanced_analytics','Advanced analytics',2,10000,'flat')
on conflict (code) do update set
  name=excluded.name,
  eligible_from_version=excluded.eligible_from_version,
  unit_price=excluded.unit_price,
  unit=excluded.unit,
  active=excluded.active;

create table if not exists academy.platform_subscription_addons (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies,
  subscription_id uuid not null references academy.platform_subscriptions,
  addon_code text not null references academy.platform_addon_catalog(code),
  quantity integer not null check (quantity > 0 and quantity <= 1000),
  unit_price bigint not null check (unit_price > 0),
  effective_on date not null,
  removed_on date,
  created_by text not null,
  created_at timestamptz not null default now(),
  check (removed_on is null or removed_on >= effective_on)
);

create unique index if not exists platform_subscription_addon_active
  on academy.platform_subscription_addons(subscription_id,addon_code)
  where removed_on is null;

create index if not exists platform_subscription_addon_scope
  on academy.platform_subscription_addons(academy_id,effective_on,removed_on);

create table if not exists academy.platform_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies,
  invoice_id uuid not null references academy.platform_invoices on delete cascade,
  line_type text not null check (line_type in ('plan','addon')),
  code text not null,
  description text not null,
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price > 0),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique(invoice_id,line_type,code)
);

create index if not exists platform_invoice_lines_scope
  on academy.platform_invoice_lines(academy_id,invoice_id);

create table if not exists academy.platform_payment_methods (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies,
  method_type text not null check (method_type in ('bank_transfer','manual_card','cash')),
  label text not null check (length(btrim(label)) between 1 and 120),
  last4 text check (last4 is null or last4 ~ '^[0-9]{4}$'),
  provider text not null default 'manual' check (provider = 'manual'),
  status text not null default 'active' check (status in ('active','removed')),
  added_by text not null,
  added_at timestamptz not null default now(),
  removed_at timestamptz
);

create unique index if not exists platform_payment_method_active_label
  on academy.platform_payment_methods(academy_id,lower(label)) where status='active';

create table if not exists academy.platform_usage_snapshots (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies,
  storage_bytes bigint not null check (storage_bytes >= 0),
  storage_limit_bytes bigint not null check (storage_limit_bytes > 0),
  measured_on date not null,
  source text not null check (source in ('synthetic_measurement','media_variants','manual_reconciliation')),
  recorded_by text not null,
  operation_id uuid not null,
  created_at timestamptz not null default now(),
  unique(academy_id,measured_on)
);

create table if not exists academy.platform_demo_seed_items (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academy.academies,
  data_type text not null,
  quantity integer not null check (quantity > 0),
  label_en text not null,
  label_ar text not null,
  created_at timestamptz not null default now(),
  unique(academy_id,data_type)
);

do $$ declare t text; begin
  foreach t in array array['platform_addon_catalog','platform_subscription_addons',
    'platform_invoice_lines','platform_payment_methods','platform_usage_snapshots',
    'platform_demo_seed_items'] loop
    execute format('alter table academy.%I enable row level security',t);
    execute format('revoke all on academy.%I from public,anon,authenticated',t);
  end loop;
end $$;

create or replace function public.x30_commercial_completion_context(p_academy_id uuid)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare actor text; sub academy.platform_subscriptions; plan academy.platform_plan_versions;
  current_invoice jsonb; renewal jsonb; addons jsonb; methods jsonb; usage jsonb; seeds jsonb;
begin
  if p_academy_id is null then raise exception 'Access denied' using errcode='42501'; end if;
  if exists(select 1 from academy.platform_grants g where g.subject=academy.verified_subject() and g.active)
    then actor:=academy.m1_platform();
    else actor:=academy.i2_owner(p_academy_id);
  end if;
  select * into sub from academy.platform_subscriptions where academy_id=p_academy_id;
  if not found then
    return jsonb_build_object('academyId',p_academy_id,'subscription',null,'renewal',null,
      'addons','[]'::jsonb,'paymentMethods','[]'::jsonb,'storage',null,'demoSeed','[]'::jsonb);
  end if;
  select * into plan from academy.platform_plan_versions where id=sub.plan_id;
  select jsonb_build_object(
      'id',i.id,'amount',i.amount,'paid',coalesce(s.amount,0),'balance',i.amount-coalesce(s.amount,0),
      'billingCycle',i.billing_cycle,'periodStart',i.period_start,'periodEnd',i.period_end)
    into current_invoice
    from academy.platform_invoices i
    left join academy.platform_settlements s on s.invoice_id=i.id
    where i.subscription_id=sub.id and i.period_start=sub.period_start
    order by i.created_at desc limit 1;
  select jsonb_build_object(
      'nextPeriodStart',sub.period_end+1,
      'acceptedChange',coalesce((select jsonb_build_object('id',r.id,'toVersion',tp.version,
        'changeType',r.change_type,'effectiveOn',r.effective_on,'appliedAt',r.applied_at)
        from academy.platform_plan_change_requests r
        join academy.platform_plan_versions tp on tp.id=r.to_plan_id
        where r.subscription_id=sub.id and r.status='accepted' and r.effective_on<=sub.period_end+1
          and r.applied_at is null order by r.effective_on,r.created_at limit 1),'null'::jsonb),
      'ready',sub.period_end+1<=academy.x23_local_day(p_academy_id)) into renewal;
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'code',a.addon_code,'quantity',a.quantity,
      'unitPrice',a.unit_price,'effectiveOn',a.effective_on,'removedOn',a.removed_on,
      'name',c.name,'unit',c.unit) order by a.effective_on,a.id),'[]'::jsonb)
    into addons from academy.platform_subscription_addons a
    join academy.platform_addon_catalog c on c.code=a.addon_code
    where a.subscription_id=sub.id;
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'type',m.method_type,'label',m.label,
      'last4',m.last4,'provider',m.provider,'status',m.status) order by m.added_at,m.id),'[]'::jsonb)
    into methods from academy.platform_payment_methods m where m.academy_id=p_academy_id;
  select jsonb_build_object('bytes',coalesce(u.storage_bytes,0),'limitBytes',coalesce(u.storage_limit_bytes,plan.storage_limit_bytes),
      'measuredOn',u.measured_on,'source',u.source)
    into usage from academy.platform_usage_snapshots u
    where u.academy_id=p_academy_id order by u.measured_on desc,u.created_at desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('type',s.data_type,'quantity',s.quantity,'labelEn',s.label_en,'labelAr',s.label_ar)
      order by s.data_type),'[]'::jsonb) into seeds
    from academy.platform_demo_seed_items s where s.academy_id=p_academy_id;
  return jsonb_build_object('academyId',p_academy_id,'subscription',jsonb_build_object('id',sub.id,
    'planVersion',plan.version,'price',plan.price,'periodStart',sub.period_start,'periodEnd',sub.period_end,
    'storageLimitBytes',plan.storage_limit_bytes),'invoice',current_invoice,'renewal',renewal,
    'addons',addons,'paymentMethods',methods,'storage',coalesce(usage,jsonb_build_object('bytes',0,'limitBytes',plan.storage_limit_bytes,'measuredOn',null,'source','plan_default')),
    'availableAddons',(select coalesce(jsonb_agg(jsonb_build_object('code',c.code,'name',c.name,'eligibleFromVersion',c.eligible_from_version,
      'unitPrice',c.unit_price,'unit',c.unit) order by c.code),'[]'::jsonb) from academy.platform_addon_catalog c where c.active),
    'demoSeed',seeds);
end $$;

create or replace function public.x30_commercial_completion_v1(
  p_academy_id uuid,p_operation_id uuid,p_action text,p_payload jsonb
) returns jsonb language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; previous academy.platform_commerce_operations; fingerprint text; result jsonb;
  sub academy.platform_subscriptions; plan academy.platform_plan_versions; next_plan academy.platform_plan_versions;
  req academy.platform_plan_change_requests; today date; next_start date; next_end date; next_due date; next_grace date;
  invoice_id uuid; total bigint; line record; code text; quantity integer; effective_on date; method_id uuid;
  v_usage_bytes bigint; usage_limit bigint; v_measured_on date; v_source text;
begin
  if p_academy_id is null or p_operation_id is null or p_action not in
    ('renew','addon_add','addon_remove','payment_method_add','payment_method_remove','storage_usage_record')
    or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Invalid commercial completion command' using errcode='22023'; end if;
  if p_action in ('renew','storage_usage_record') then subject_id:=academy.m1_platform();
  else
    if exists(select 1 from academy.platform_grants g where g.subject=academy.verified_subject() and g.active)
      then subject_id:=academy.m1_platform(); else subject_id:=academy.i2_owner(p_academy_id); end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||p_operation_id::text,0));
  fingerprint:=encode(extensions.digest(jsonb_build_array(p_academy_id,p_action,p_payload)::text,'sha256'),'hex');
  select * into previous from academy.platform_commerce_operations where actor=subject_id and id=p_operation_id;
  if found then
    if previous.academy_id is distinct from p_academy_id or previous.fingerprint is distinct from fingerprint then
      raise exception 'Original intent conflicts' using errcode='23505'; end if;
    return previous.result;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||p_academy_id::text,0));
  if p_action='renew' then
    select * into sub from academy.platform_subscriptions where academy_id=p_academy_id for update;
    if not found then raise exception 'Subscription unavailable' using errcode='22023'; end if;
    today:=academy.x23_local_day(p_academy_id);
    if today < sub.period_end+1 then raise exception 'Renewal not due' using errcode='PT412'; end if;
    if exists(select 1 from academy.platform_invoices i left join academy.platform_settlements s on s.invoice_id=i.id
      where i.subscription_id=sub.id and i.period_start=sub.period_start and coalesce(s.amount,0)<i.amount)
      then raise exception 'Outstanding balance' using errcode='PT402'; end if;
    select * into plan from academy.platform_plan_versions where id=sub.plan_id;
    select r.* into req from academy.platform_plan_change_requests r
      where r.subscription_id=sub.id and r.status='accepted' and r.applied_at is null and r.effective_on<=today
      order by r.effective_on,r.created_at limit 1 for update;
    if found then
      select * into next_plan from academy.platform_plan_versions where id=req.to_plan_id;
      update academy.platform_subscriptions set plan_id=next_plan.id where id=sub.id;
      update academy.platform_plan_change_requests set applied_at=now(),updated_at=now() where id=req.id;
      plan:=next_plan;
    end if;
    next_start:=sub.period_end+1;
    next_end:=((next_start+interval '1 month - 1 day')::date);
    next_due:=next_start+6; next_grace:=next_due+7;
    update academy.platform_subscriptions set period_start=next_start,period_end=next_end,due_on=next_due,grace_end=next_grace where id=sub.id;
    select coalesce(sum(a.quantity*a.unit_price),0)+plan.price into total
      from academy.platform_subscription_addons a
      where a.subscription_id=sub.id and a.effective_on<=next_start and (a.removed_on is null or a.removed_on>next_start);
    invoice_id:=gen_random_uuid();
    insert into academy.platform_invoices(id,academy_id,subscription_id,amount,issued_on,due_on,period_start,period_end,billing_cycle,created_by)
      values(invoice_id,p_academy_id,sub.id,total,today,next_due,next_start,next_end,next_start::text,subject_id);
    insert into academy.platform_invoice_lines(academy_id,invoice_id,line_type,code,description,quantity,unit_price,amount)
      values(p_academy_id,invoice_id,'plan','plan-v'||plan.version,'Plan version '||plan.version,1,plan.price,plan.price);
    for line in select a.addon_code,a.quantity,a.unit_price,c.name from academy.platform_subscription_addons a join academy.platform_addon_catalog c on c.code=a.addon_code
      where a.subscription_id=sub.id and a.effective_on<=next_start and (a.removed_on is null or a.removed_on>next_start) loop
      insert into academy.platform_invoice_lines(academy_id,invoice_id,line_type,code,description,quantity,unit_price,amount)
        values(p_academy_id,invoice_id,'addon',line.addon_code,line.name,line.quantity,line.unit_price,line.quantity*line.unit_price);
    end loop;
    result:=jsonb_build_object('id',invoice_id,'action','renew','status','issued','planVersion',plan.version,
      'periodStart',next_start,'periodEnd',next_end,'amount',total,'appliedChange',req.id is not null);
  elsif p_action='addon_add' then
    code:=nullif(btrim(p_payload->>'code'),''); quantity:=(p_payload->>'quantity')::integer; effective_on:=(p_payload->>'effectiveOn')::date;
    select * into sub from academy.platform_subscriptions where academy_id=p_academy_id for update;
    select c.* into line from academy.platform_addon_catalog c where c.code=(p_payload->>'code') and c.active;
    if not found or quantity is null or quantity<1 or effective_on is null or effective_on<sub.period_start
      or (select version from academy.platform_plan_versions where id=sub.plan_id)<line.eligible_from_version then raise exception 'Invalid add-on' using errcode='22023'; end if;
    insert into academy.platform_subscription_addons(academy_id,subscription_id,addon_code,quantity,unit_price,effective_on,created_by)
      values(p_academy_id,sub.id,code,quantity,line.unit_price,effective_on,subject_id);
    result:=jsonb_build_object('id',p_operation_id,'action','addon_add','code',code,'quantity',quantity,'effectiveOn',effective_on);
  elsif p_action='addon_remove' then
    code:=nullif(btrim(p_payload->>'code'),''); effective_on:=(p_payload->>'effectiveOn')::date;
    select * into sub from academy.platform_subscriptions where academy_id=p_academy_id for update;
    if code is null or effective_on is null then raise exception 'Invalid add-on removal' using errcode='22023'; end if;
    update academy.platform_subscription_addons set removed_on=effective_on where subscription_id=sub.id and addon_code=code and removed_on is null;
    if not found then raise exception 'Add-on unavailable' using errcode='22023'; end if;
    result:=jsonb_build_object('id',p_operation_id,'action','addon_remove','code',code,'effectiveOn',effective_on);
  elsif p_action='payment_method_add' then
    if p_payload->>'type' not in ('bank_transfer','manual_card','cash') then raise exception 'Invalid payment method' using errcode='22023'; end if;
    insert into academy.platform_payment_methods(academy_id,method_type,label,last4,added_by)
      values(p_academy_id,p_payload->>'type',btrim(p_payload->>'label'),nullif(p_payload->>'last4',''),subject_id)
      returning id into method_id;
    result:=jsonb_build_object('id',method_id,'action','payment_method_add','status','active');
  elsif p_action='payment_method_remove' then
    method_id:=(p_payload->>'methodId')::uuid;
    update academy.platform_payment_methods set status='removed',removed_at=now() where id=method_id and academy_id=p_academy_id and status='active';
    if not found then raise exception 'Payment method unavailable' using errcode='22023'; end if;
    result:=jsonb_build_object('id',method_id,'action','payment_method_remove','status','removed');
  else
    v_usage_bytes:=(p_payload->>'storageBytes')::bigint; v_measured_on:=(p_payload->>'measuredOn')::date; v_source:=p_payload->>'source';
    select p.storage_limit_bytes into usage_limit from academy.platform_subscriptions s join academy.platform_plan_versions p on p.id=s.plan_id where s.academy_id=p_academy_id;
    if v_usage_bytes is null or v_usage_bytes<0 or v_measured_on is null or v_source not in ('synthetic_measurement','media_variants','manual_reconciliation') then raise exception 'Invalid usage snapshot' using errcode='22023'; end if;
    insert into academy.platform_usage_snapshots(academy_id,storage_bytes,storage_limit_bytes,measured_on,source,recorded_by,operation_id)
      values(p_academy_id,v_usage_bytes,usage_limit,v_measured_on,v_source,subject_id,p_operation_id)
      on conflict(academy_id,measured_on) do update set storage_bytes=excluded.storage_bytes,storage_limit_bytes=excluded.storage_limit_bytes,source=excluded.source,recorded_by=excluded.recorded_by,operation_id=excluded.operation_id;
    result:=jsonb_build_object('id',p_operation_id,'action','storage_usage_record','bytes',v_usage_bytes,'limitBytes',usage_limit,'measuredOn',v_measured_on,'source',v_source);
  end if;
  insert into academy.platform_commerce_operations values(subject_id,p_operation_id,p_academy_id,fingerprint,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,p_academy_id,'platform_commerce.'||(result->>'action'),p_operation_id,result);
  return result;
end $$;

create or replace function academy.x23_state(a uuid) returns text
language sql stable security invoker set search_path='' as $$
  select case
    when academy.x23_local_day(a) < s.trial_start then 'scheduled'
    when academy.x23_local_day(a) <= s.trial_end then 'trial'
    when exists(select 1 from academy.platform_settlements p join academy.platform_invoices i on i.id=p.invoice_id
      where i.subscription_id=s.id and i.period_start=s.period_start and academy.x23_local_day(a) <= i.period_end) then 'active'
    when academy.x23_local_day(a) <= s.due_on then 'due'
    when academy.x23_local_day(a) <= s.grace_end then 'grace'
    else 'restricted' end
  from academy.platform_subscriptions s where s.academy_id=a
$$;

do $$ declare definition text := pg_get_functiondef('public.x23_context_v1(uuid,text)'::regprocedure); begin
  if strpos(definition,'select * into inv from academy.platform_invoices where subscription_id=sub.id;')=0
     and strpos(definition,'period_start=sub.period_start')=0 then
    raise exception 'Unexpected EX-23 invoice projection';
  end if;
  if strpos(definition,'period_start=sub.period_start')=0 then
    execute replace(definition,
      'select * into inv from academy.platform_invoices where subscription_id=sub.id;',
      'select * into inv from academy.platform_invoices where subscription_id=sub.id and period_start=sub.period_start order by created_at desc limit 1;');
  end if;
end $$;

do $$ declare definition text := pg_get_functiondef('public.x30_create_demo(text,text,text)'::regprocedure); begin
  if strpos(definition,'insert into academy.platform_demo_lifecycle(academy_id) values(academy_id);')=0 then
    raise exception 'Unexpected demo creation implementation';
  end if;
  execute replace(definition,
    'insert into academy.platform_demo_lifecycle(academy_id) values(academy_id);',
    $replacement$
  insert into academy.platform_demo_lifecycle(academy_id) values(academy_id);
  insert into academy.platform_demo_seed_items(academy_id,data_type,quantity,label_en,label_ar) values
    (academy_id,'academy',1,'Demo academy','أكاديمية تجريبية'),
    (academy_id,'branches',1,'Main branch','الفرع الرئيسي'),
    (academy_id,'players',20,'Fictional players','لاعبون افتراضيون'),
    (academy_id,'classes',3,'Age-group classes','مجموعات عمرية'),
    (academy_id,'attendance',40,'Attendance records','سجلات حضور'),
    (academy_id,'staff',3,'Fictional staff','طاقم افتراضي'),
    (academy_id,'invoices',5,'Sample invoices','فواتير نموذجية'),
    (academy_id,'reports',2,'Sample reports','تقارير نموذجية');
$replacement$);
end $$;

create or replace function public.x30_demo_context() returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare result jsonb;
begin
  perform academy.m1_platform();
  select coalesce(jsonb_agg(jsonb_build_object(
    'academyId',l.academy_id,'name',a.name,
    'status',case when l.deleted_at is not null then 'deleted' when l.held_at is not null then 'held' else 'active' end,
    'lastActiveAt',l.last_active_at,'heldAt',l.held_at,'deletedAt',l.deleted_at,
    'invitationId',i.id,'deliveryStatus',d.status,'deliveryAttempts',d.attempts,
    'deliveryChannel',d.channel,'expiresAt',i.expires_at,
    'seedItems',coalesce((select jsonb_agg(jsonb_build_object('type',s.data_type,'quantity',s.quantity,
      'labelEn',s.label_en,'labelAr',s.label_ar) order by s.data_type) from academy.platform_demo_seed_items s
      where s.academy_id=l.academy_id),'[]'::jsonb)) order by l.seeded_at desc,l.academy_id),'[]'::jsonb)
    into result
    from academy.platform_demo_lifecycle l
    join academy.academies a on a.id=l.academy_id
    left join lateral (select * from academy.platform_demo_invitations i0 where i0.academy_id=l.academy_id order by i0.created_at desc limit 1) i on true
    left join academy.platform_demo_deliveries d on d.invitation_id=i.id;
  return jsonb_build_object('demos',result);
end $$;

do $$ declare entry record; begin
  for entry in select n.nspname,f.oid::regprocedure as signature from pg_proc f join pg_namespace n on n.oid=f.pronamespace
    where n.nspname in ('public','academy') and f.proname in ('x30_commercial_completion_context','x30_commercial_completion_v1') loop
    execute format('revoke all on function %s from public,anon,authenticated',entry.signature);
    if entry.nspname='public' then execute format('grant execute on function %s to authenticated',entry.signature); end if;
  end loop;
end $$;

do $$ declare definition text:=pg_get_functiondef('academy.verified_subject()'::regprocedure); begin
  if strpos(definition,'x30_benefit_migration_context')=0 then raise exception 'Gateway anchor missing'; end if;
  execute replace(definition,'x30_benefit_migration_context','x30_benefit_migration_context|x30_commercial_completion_context|x30_commercial_completion_v1');
end $$;
