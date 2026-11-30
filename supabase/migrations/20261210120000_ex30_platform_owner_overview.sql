-- Commercial-only read for the Platform Owner. Private evidence stays on the scoped invoice route.
alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_overview;
revoke all on function academy.x23_context_before_overview(uuid,text) from public,anon,authenticated;

create function academy.x30_platform_overview() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare response jsonb;
begin
  perform academy.m1_platform();
  with customers as materialized (
    select a.id,a.name,a.setup_complete as setup,p.version as "planVersion",
      case when s.id is not null then academy.x23_state(a.id) end as status,s.period_end as "periodEnd"
    from academy.academies a
    left join academy.platform_subscriptions s on s.academy_id=a.id
    left join academy.platform_plan_versions p on p.id=s.plan_id
    where a.account_type<>'demo'
  ), outstanding as materialized (
    select i.id,i.academy_id as academy,a.name,i.due_on as due,i.amount,
      t.invoice_id is not null as prepaid
    from academy.platform_invoices i
    join customers a on a.id=i.academy_id
    left join academy.platform_prepaid_terms t on t.invoice_id=i.id
    where i.superseded_at is null
      and (t.invoice_id is null or t.expires_on>=academy.x23_local_day(i.academy_id))
      and not exists(select from academy.platform_settlements s where s.invoice_id=i.id)
  ), claims as materialized (
    select c.id,c.invoice_id as invoice,c.academy_id as academy,a.name,c.amount,
      c.submitted_on as submitted,t.invoice_id is not null as prepaid
    from academy.platform_claims c
    join customers a on a.id=c.academy_id
    join academy.platform_invoices i on i.id=c.invoice_id and i.academy_id=c.academy_id
    left join academy.platform_prepaid_terms t on t.invoice_id=i.id
    where c.state='pending' and i.superseded_at is null
  )
  select jsonb_build_object(
    'customerCount',(select count(*) from customers),
    'activeCount',(select count(*) from customers where status='active'),
    'outstandingCount',(select count(*) from outstanding),
    'pendingCount',(select count(*) from claims),
    'customers',coalesce((select jsonb_agg(to_jsonb(q) order by q.name,q.id)
      from (select * from customers order by name,id limit 12) q),'[]'),
    'outstanding',coalesce((select jsonb_agg(to_jsonb(q) order by q.due,q.id)
      from (select * from outstanding order by due,id limit 12) q),'[]'),
    'claims',coalesce((select jsonb_agg(to_jsonb(q) order by q.submitted,q.id)
      from (select * from claims order by submitted,id limit 12) q),'[]'),
    'audit',coalesce((select jsonb_agg(jsonb_build_object(
      'id',q.id::text,'event',q.action,'at',q.created_at,'academy',q.academy_id,'operation',q.operation_id)
      order by q.id desc) from (
        select e.id,e.action,e.created_at,e.academy_id,e.operation_id
        from academy.audit_events e
        where e.action like 'platform_commerce.%' or e.action like 'platform_prepaid.%'
        order by e.id desc limit 12
      ) q),'[]'),
    'demos',(select jsonb_build_object(
      'active',count(*) filter(where deleted_at is null and held_at is null),
      'held',count(*) filter(where deleted_at is null and held_at is not null),
      'deleted',count(*) filter(where deleted_at is not null))
      from academy.platform_demo_lifecycle)
  ) into response;
  return response;
end $$;
revoke all on function academy.x30_platform_overview() from public,anon,authenticated;

create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare response jsonb;
begin
  if v='platform_overview' then
    if a is not null then raise exception 'Invalid scope' using errcode='22023'; end if;
    return academy.x30_platform_overview();
  end if;
  response:=academy.x23_context_before_overview(a,v);
  if v='platform' then response:=response||'{"platformOverviewAvailable":true}'::jsonb; end if;
  return response;
end $$;
revoke all on function public.x23_context_v1(uuid,text) from public,anon,authenticated;
grant execute on function public.x23_context_v1(uuid,text) to authenticated;
