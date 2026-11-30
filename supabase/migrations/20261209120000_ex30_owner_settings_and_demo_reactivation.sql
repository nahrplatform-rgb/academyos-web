create table academy.platform_billing_settings (
  academy_id uuid primary key references academy.academies,
  billing_name text not null default '' check (char_length(billing_name) <= 120),
  billing_email text not null default '' check (char_length(billing_email) <= 200),
  billing_reminders boolean not null default true,
  revision integer not null default 0 check (revision >= 0)
);
create table academy.platform_renewal_cancellations (
  subscription_id uuid primary key references academy.platform_subscriptions,
  requested_at timestamptz not null,
  effective_on date not null
);
create table academy.platform_program_exceptions (
  id uuid primary key,
  academy_id uuid not null references academy.academies,
  program_limit integer not null check (program_limit>0),
  expires_at timestamptz not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 300),
  issued_at timestamptz not null,
  check (expires_at>issued_at)
);
create index platform_program_exceptions_scope on academy.platform_program_exceptions(academy_id,expires_at);
alter table academy.platform_billing_settings enable row level security;
alter table academy.platform_renewal_cancellations enable row level security;
alter table academy.platform_program_exceptions enable row level security;
revoke all on academy.platform_billing_settings, academy.platform_renewal_cancellations, academy.platform_program_exceptions
  from public, anon, authenticated;

create function academy.x30_program_limit(a uuid) returns bigint
language sql stable security invoker set search_path='' as $$
  select greatest(coalesce(academy.x30_prepaid_limit(a,'programs'),p.program_limit),
    (select max(e.program_limit) from academy.platform_program_exceptions e
      where e.academy_id=a and e.expires_at>academy.x23_now()))
  from academy.platform_subscriptions s join academy.platform_plan_versions p on p.id=s.plan_id where s.academy_id=a
$$;

create or replace function academy.x23_check_write(a uuid,kind text) returns void
language plpgsql volatile security invoker set search_path='' as $$
declare state text; quota bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
  select academy.x23_state(a),academy.x30_program_limit(a) into state,quota;
  if quota is null then return; end if;
  if state in ('scheduled','restricted') then
    raise exception 'Academy subscription restricts new work' using errcode='PT423';
  end if;
  if kind='program' and (select count(*) from academy.training_programs where academy_id=a)>=quota then
    raise exception 'Program plan limit reached' using errcode='PT426';
  end if;
end $$;

create function academy.x30_cancellation_status(a uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('paidThrough',paid.through,'cancelledAt',c.requested_at,'effectiveOn',c.effective_on,
    'canCancel',s.id is not null and coalesce(paid.through >= academy.x23_local_day(a),false) and c.subscription_id is null
      and not exists (select from academy.platform_invoices i where i.subscription_id=s.id
        and i.superseded_at is null and i.period_end>=academy.x23_local_day(a)
        and not exists (select from academy.platform_settlements st where st.invoice_id=i.id))
      and not exists (select from academy.platform_claims p where p.academy_id=a and p.state='pending'))
  from (values (a)) scope(id)
  left join academy.platform_subscriptions s on s.academy_id=scope.id
  left join academy.platform_renewal_cancellations c on c.subscription_id=s.id
  left join lateral (
    select max(i.period_end) through from academy.platform_invoices i
    join academy.platform_settlements st on st.invoice_id=i.id where i.subscription_id=s.id
  ) paid on true
$$;

create function academy.x30_owner_settings(a uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare settings academy.platform_billing_settings; storage_limit bigint; measurement academy.platform_usage_snapshots;
begin
  perform academy.i2_owner(a);
  select * into settings from academy.platform_billing_settings where academy_id=a;
  select * into measurement from academy.platform_usage_snapshots where academy_id=a
    and measured_on<=academy.x23_local_day(a) order by measured_on desc limit 1;
  select coalesce(academy.x30_prepaid_limit(a,'storage'),p.storage_limit_bytes)
    into storage_limit from academy.platform_subscriptions s join academy.platform_plan_versions p on p.id=s.plan_id
    where s.academy_id=a;
  return jsonb_build_object(
    'revision',coalesce(settings.revision,0),
    'profile',jsonb_build_object('billingName',coalesce(settings.billing_name,''),'billingEmail',coalesce(settings.billing_email,'')),
    'preferences',jsonb_build_object('billingReminders',coalesce(settings.billing_reminders,true)),
    'cancellation',academy.x30_cancellation_status(a),
    'usage',jsonb_build_object(
      'players',(select count(*) from academy.players where academy_id=a and archived_at is null),
      'branches',(select count(*) from academy.branches where academy_id=a),
      'staff',(select count(distinct identity_id) from academy.memberships where academy_id=a
        and status='active' and role in ('owner','manager','trainer')),
      'storageBytes',measurement.storage_bytes,'storageMeasuredOn',measurement.measured_on,
      'storageLimitBytes',storage_limit));
end $$;

create function academy.x30_platform_receivables(a uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare totals jsonb;
begin
  perform academy.m1_platform();
  if a is null or not exists(select from academy.academies where id=a and account_type<>'demo') then
    raise exception 'Access denied' using errcode='42501';
  end if;
  select jsonb_build_object(
    'invoiced',coalesce(sum(i.amount) filter(where i.superseded_at is null),0),
    'applied',coalesce(sum(s.amount),0),
    'confirmedCash',coalesce(sum(s.amount+coalesce(c.amount,0)),0),
    'unappliedCredit',coalesce(sum(c.amount),0),
    'unpaidOutstanding',coalesce(sum(i.amount) filter(where i.superseded_at is null and s.id is null),0),
    'pendingClaims',(select count(*) from academy.platform_claims p where p.academy_id=a and p.state='pending'))
    into totals from academy.platform_invoices i
    left join academy.platform_settlements s on s.invoice_id=i.id and s.academy_id=a
    left join academy.platform_prepaid_credits c on c.settlement_id=s.id where i.academy_id=a;
  return totals;
end $$;

alter function academy.x30_prepaid_quote(uuid,integer) rename to x30_prepaid_quote_before_cancellation;
create function academy.x30_prepaid_quote(a uuid, term integer) returns jsonb
language sql stable security invoker set search_path='' as $$
  select case when not exists(select from academy.platform_subscriptions s
    join academy.platform_renewal_cancellations c on c.subscription_id=s.id where s.academy_id=a)
    then academy.x30_prepaid_quote_before_cancellation(a,term) end
$$;

alter function academy.x30_prepaid_context(uuid,text,uuid) rename to x30_prepaid_context_before_cancellation;
create function academy.x30_prepaid_context(a uuid,v text,selected uuid default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
  result:=academy.x30_prepaid_context_before_cancellation(a,v,selected);
  if exists(select from academy.platform_subscriptions s
    join academy.platform_renewal_cancellations c on c.subscription_id=s.id where s.academy_id=a) then
    return result||'{"needsCycleInvoice":false}'::jsonb;
  end if;
  return result;
end $$;

alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_settings;
create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare result jsonb; quota bigint;
begin
  if v='owner_settings' then return academy.x30_owner_settings(a); end if;
  if v='platform_receivables' then return academy.x30_platform_receivables(a); end if;
  if v in ('owner','platform') then
    result:=academy.x23_context_before_settings(a,v)||'{"launchSettingsAvailable":true}'::jsonb;
    if a is not null and jsonb_typeof(result->'subscription')='object' then
      quota:=academy.x30_program_limit(a);
      result:=jsonb_set(result,'{subscription,programLimit}',to_jsonb(quota));
    end if;
    return result;
  end if;
  return academy.x23_context_before_settings(a,v);
end $$;

alter function public.x23_command_v1(uuid,uuid,text,jsonb) set schema academy;
alter function academy.x23_command_v1(uuid,uuid,text,jsonb) rename to x23_command_before_settings;
create function public.x23_command_v1(a uuid,op uuid,act text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; intent text; original academy.platform_commerce_operations; settings academy.platform_billing_settings;
  profile jsonb; preferences jsonb; billing_name text; billing_email text;
  cancellation jsonb; result jsonb; next_revision integer; effective_on date;
  expires_at timestamptz; quota integer; reason text;
begin
  if act not in ('owner_settings_save','owner_cancel_renewal','platform_grant_program_exception') or act is null then
    return academy.x23_command_before_settings(a,op,act,payload);
  end if;
  if a is null or op is null or jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Invalid billing settings' using errcode='22023';
  end if;
  subject_id:=case when act='platform_grant_program_exception' then academy.m1_platform() else academy.i2_owner(a) end;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||op::text,0));
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
  intent:=encode(extensions.digest(jsonb_build_array(a,act,payload)::text,'sha256'),'hex');
  select * into original from academy.platform_commerce_operations o where o.actor=subject_id and o.id=op;
  if found then
    if original.academy_id is distinct from a or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;
  if act='platform_grant_program_exception' then
    if payload-array['programLimit','expiresOn','reason']<>'{}'::jsonb
      or jsonb_typeof(payload->'programLimit') is distinct from 'number'
      or coalesce(payload->>'programLimit','') !~ '^[1-9][0-9]{0,8}$'
      or jsonb_typeof(payload->'expiresOn') is distinct from 'string'
      or coalesce(payload->>'expiresOn','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or jsonb_typeof(payload->'reason') is distinct from 'string'
      or char_length(btrim(payload->>'reason')) not between 1 and 300
      or (payload->>'reason') ~ '[[:cntrl:]]' then
      raise exception 'Invalid program exception' using errcode='22023';
    end if;
    quota:=(payload->>'programLimit')::integer;
    reason:=btrim(payload->>'reason');
    select ((payload->>'expiresOn')::date+1)::timestamp at time zone ac.timezone into expires_at
      from academy.academies ac where ac.id=a and ac.account_type<>'demo';
    if expires_at is null or expires_at<=academy.x23_now() or academy.x30_program_limit(a) is null
      or quota<=academy.x30_program_limit(a) then
      raise exception 'Program exception must extend current capacity with a future expiry' using errcode='PT412';
    end if;
    insert into academy.platform_program_exceptions values(op,a,quota,expires_at,reason,academy.x23_now());
    result:=jsonb_build_object('id',op,'action',act,'programLimit',quota,'expiresAt',expires_at);
    insert into academy.platform_commerce_operations values(subject_id,op,a,intent,result);
    insert into academy.audit_events(actor,academy_id,action,operation_id,details)
      values(subject_id,a,'platform_commerce.'||act,op,result);
    return result;
  end if;
  if jsonb_typeof(payload->'revision') is distinct from 'number'
    or coalesce(payload->>'revision','') !~ '^[0-9]{1,9}$' then
    raise exception 'Invalid billing settings revision' using errcode='22023';
  end if;
  select * into settings from academy.platform_billing_settings s where s.academy_id=a;
  if coalesce(settings.revision,0)<>(payload->>'revision')::integer then
    raise exception 'Billing settings changed' using errcode='PT412';
  end if;
  next_revision:=coalesce(settings.revision,0)+1;
  if act='owner_settings_save' then
    profile:=payload->'profile'; preferences:=payload->'preferences';
    billing_name:=profile->>'billingName'; billing_email:=profile->>'billingEmail';
    if payload-array['profile','preferences','revision']<>'{}'::jsonb
      or jsonb_typeof(profile) is distinct from 'object' or profile-array['billingName','billingEmail']<>'{}'::jsonb
      or jsonb_typeof(profile->'billingName') is distinct from 'string' or char_length(btrim(billing_name)) not between 1 and 120
      or billing_name ~ '[[:cntrl:]]'
      or jsonb_typeof(profile->'billingEmail') is distinct from 'string' or char_length(billing_email)>200
      or billing_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      or billing_email ~ '[[:cntrl:]]'
      or jsonb_typeof(preferences) is distinct from 'object' or preferences-'billingReminders'<>'{}'::jsonb
      or jsonb_typeof(preferences->'billingReminders') is distinct from 'boolean' then
      raise exception 'Invalid billing profile or preferences' using errcode='22023';
    end if;
    insert into academy.platform_billing_settings values(a,btrim(billing_name),billing_email,
      (preferences->>'billingReminders')::boolean,next_revision)
    on conflict (academy_id) do update set billing_name=excluded.billing_name,billing_email=excluded.billing_email,
      billing_reminders=excluded.billing_reminders,revision=excluded.revision;
  else
    if payload-'revision'<>'{}'::jsonb then raise exception 'Invalid cancellation' using errcode='22023'; end if;
    cancellation:=academy.x30_cancellation_status(a);
    if cancellation->'canCancel' is distinct from 'true'::jsonb then
      raise exception 'Resolve outstanding billing before cancelling renewal' using errcode='PT412';
    end if;
    effective_on:=(cancellation->>'paidThrough')::date+1;
    insert into academy.platform_renewal_cancellations
      select s.id,academy.x23_now(),effective_on from academy.platform_subscriptions s where s.academy_id=a;
    insert into academy.platform_billing_settings(academy_id,revision) values(a,next_revision)
      on conflict (academy_id) do update set revision=excluded.revision;
  end if;
  result:=jsonb_build_object('id',op,'action',act,'revision',next_revision,'effectiveOn',effective_on);
  insert into academy.platform_commerce_operations values(subject_id,op,a,intent,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,a,'platform_commerce.'||act,op,result);
  return result;
end $$;

alter function public.x30_demo_lifecycle_v1(uuid,uuid,text) set schema academy;
alter function academy.x30_demo_lifecycle_v1(uuid,uuid,text) rename to x30_demo_lifecycle_before_reactivation;
create function public.x30_demo_lifecycle_v1(p_academy_id uuid,p_operation_id uuid,p_action text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; original academy.platform_commerce_operations; intent text; result jsonb;
begin
  if p_academy_id is null or p_operation_id is null or p_action is null then
    raise exception 'Invalid demo lifecycle' using errcode='22023';
  end if;
  subject_id:=academy.m1_platform();
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||p_operation_id::text,0));
  if p_action<>'reactivate' then
    return academy.x30_demo_lifecycle_before_reactivation(p_academy_id,p_operation_id,p_action);
  end if;
  intent:=encode(extensions.digest(jsonb_build_array(p_academy_id,p_action)::text,'sha256'),'hex');
  select * into original from academy.platform_commerce_operations o where o.actor=subject_id and o.id=p_operation_id;
  if found then
    if original.academy_id is distinct from p_academy_id or original.fingerprint is distinct from intent then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    return original.result;
  end if;
  update academy.platform_demo_lifecycle l set held_at=null,last_active_at=academy.x23_now()
    where l.academy_id=p_academy_id and l.held_at is not null and l.deleted_at is null and l.converted_at is null
    and exists (select from academy.platform_demo_preview_snapshots s where s.academy_id=l.academy_id);
  if not found then raise exception 'Demo must be held with a preserved snapshot' using errcode='PT412'; end if;
  result:=jsonb_build_object('id',p_academy_id,'action','reactivate_demo','status','active');
  insert into academy.platform_commerce_operations values(subject_id,p_operation_id,p_academy_id,intent,result);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,p_academy_id,'platform_commerce.reactivate_demo',p_operation_id,result);
  return result;
end $$;

revoke all on function academy.x30_owner_settings(uuid), academy.x30_cancellation_status(uuid),
  academy.x30_platform_receivables(uuid), academy.x30_program_limit(uuid),
  academy.x30_prepaid_quote_before_cancellation(uuid,integer), academy.x30_prepaid_quote(uuid,integer),
  academy.x30_prepaid_context_before_cancellation(uuid,text,uuid), academy.x30_prepaid_context(uuid,text,uuid),
  academy.x23_context_before_settings(uuid,text), academy.x23_command_before_settings(uuid,uuid,text,jsonb),
  academy.x30_demo_lifecycle_before_reactivation(uuid,uuid,text),
  public.x23_context_v1(uuid,text), public.x23_command_v1(uuid,uuid,text,jsonb),
  public.x30_demo_lifecycle_v1(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.x23_context_v1(uuid,text),public.x23_command_v1(uuid,uuid,text,jsonb),
  public.x30_demo_lifecycle_v1(uuid,uuid,text) to authenticated;
