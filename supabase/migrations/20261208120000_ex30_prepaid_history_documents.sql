-- Read-only history and fictional documents over the original prepaid ledger.
create index platform_invoice_history_order
  on academy.platform_invoices(academy_id,period_start desc,created_at desc,id desc);
create index platform_prepaid_audit_order
  on academy.audit_events(academy_id,id desc) where starts_with(action,'platform_prepaid.');

create function academy.x30_prepaid_history(a uuid,v text,section text,cursor_key text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare cursor_invoice academy.platform_invoices; anchor bigint; local_day date; items jsonb; next_cursor text;
begin
  perform academy.x30_prepaid_scope(a,v);
  if not academy.x30_prepaid_available(a) or (section='audit' and v<>'platform') then
    raise exception 'Access denied' using errcode='42501';
  end if;

  if section='invoices' then
    if cursor_key<>'start' then
      select i.* into cursor_invoice from academy.platform_invoices i
      join academy.platform_prepaid_terms t on t.invoice_id=i.id
      where i.academy_id=a and i.id=cursor_key::uuid;
      if not found then raise exception 'Access denied' using errcode='42501'; end if;
    end if;
    local_day:=academy.x23_local_day(a);
    with page as (
      select i.id,i.period_start,i.period_end,i.amount,i.created_at,
        case when i.superseded_at is not null then 'superseded'
          when s.id is not null then 'paid'
          when exists(select 1 from academy.platform_claims c
            where c.academy_id=a and c.invoice_id=i.id and c.state='pending') then 'pending'
          when local_day>t.expires_on then 'expired' else 'due' end as state
      from academy.platform_invoices i
      join academy.platform_prepaid_terms t on t.invoice_id=i.id
      left join academy.platform_settlements s on s.invoice_id=i.id and s.academy_id=a
      where i.academy_id=a and (cursor_invoice.id is null or
        (i.period_start,i.created_at,i.id)<(cursor_invoice.period_start,cursor_invoice.created_at,cursor_invoice.id))
      order by i.period_start desc,i.created_at desc,i.id desc limit 13
    ), numbered as (
      select p.*,row_number() over(order by p.period_start desc,p.created_at desc,p.id desc) as rn from page p
    )
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'start',period_start,'end',period_end,
      'amount',amount,'state',state) order by rn) filter(where rn<=12),'[]'),
      case when count(*)=13 then max(id::text) filter(where rn=12) end
    into items,next_cursor from numbered;
  elsif section='audit' then
    if cursor_key<>'start' then
      anchor:=cursor_key::bigint;
      if not exists(select 1 from academy.audit_events e
        where e.academy_id=a and e.id=anchor and starts_with(e.action,'platform_prepaid.')) then
        raise exception 'Access denied' using errcode='42501';
      end if;
    end if;
    with page as (
      select e.id,e.action,e.created_at,e.operation_id,e.details->>'id' as target
      from academy.audit_events e
      where e.academy_id=a and starts_with(e.action,'platform_prepaid.') and (anchor is null or e.id<anchor)
      order by e.id desc limit 21
    ), numbered as (
      select p.*,row_number() over(order by p.id desc) as rn from page p
    )
    select coalesce(jsonb_agg(jsonb_build_object('id',id::text,'event',action,'at',created_at,
      'operation',operation_id,'target',target) order by rn) filter(where rn<=20),'[]'),
      case when count(*)=21 then max(id::text) filter(where rn=20) end
    into items,next_cursor from numbered;
  else
    raise exception 'Invalid history section' using errcode='22023';
  end if;
  return jsonb_build_object('items',items,'nextCursor',next_cursor);
end $$;

create function academy.x30_prepaid_document(a uuid,v text,kind text,selected uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare snapshot jsonb; invoice jsonb; academy_name text; issued date;
begin
  snapshot:=academy.x30_prepaid_context(a,v,selected);
  if snapshot->>'available'<>'true' then raise exception 'Access denied' using errcode='42501'; end if;
  select item into strict invoice from jsonb_array_elements(snapshot->'invoices') item where item->>'id'=selected::text;
  if kind='receipt' and invoice->>'state'<>'paid' then
    raise exception 'The invoice has no confirmed settlement' using errcode='PT409';
  end if;
  select name into strict academy_name from academy.academies where id=a;
  select issued_on into strict issued from academy.platform_invoices where academy_id=a and id=selected;
  return jsonb_build_object('academyName',academy_name,
    'invoice',invoice||jsonb_build_object('issuedOn',issued),'lines',snapshot->'lines');
end $$;

alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_prepaid_history;

create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare base jsonb; selected uuid; report jsonb; today date;
begin
  if v ~ '^prepaid_history_(owner|platform)_(invoices_(start|[a-f0-9-]{36})|audit_(start|[1-9][0-9]{0,18}))$' then
    return academy.x30_prepaid_history(a,split_part(v,'_',3),split_part(v,'_',4),split_part(v,'_',5));
  end if;
  if v ~ '^prepaid_document_(owner|platform)_(invoice|receipt)_[a-f0-9-]{36}$' then
    return academy.x30_prepaid_document(a,split_part(v,'_',3),split_part(v,'_',4),split_part(v,'_',5)::uuid);
  end if;

  base:=academy.x23_context_before_prepaid_history(a,v);
  if v ~ '^prepaid_platform_[a-f0-9-]{36}$' and base->>'available'='true' then
    selected:=split_part(v,'_',3)::uuid;
    if exists(select 1 from academy.platform_settlements s where s.academy_id=a and s.invoice_id=selected) then
      today:=academy.x23_local_day(a);
      select coalesce(jsonb_agg(jsonb_build_object('month',m.service_month,'amount',m.amount,
        'recognized',m.recognized) order by m.service_month),'[]') into report
      from (select l.service_month,sum(l.amount) as amount,
        sum(floor(l.amount::numeric*greatest(0,least(today-1,l.service_end)-l.service_start+1)
          /(l.service_end-l.service_start+1))) as recognized
        from academy.platform_invoice_lines l where l.academy_id=a and l.invoice_id=selected
        group by l.service_month) m;
      return base||jsonb_build_object('financeInvoice',selected,'recognition',report);
    end if;
  end if;
  return base;
end $$;

revoke all on function academy.x30_prepaid_history(uuid,text,text,text),
  academy.x30_prepaid_document(uuid,text,text,uuid),
  academy.x23_context_before_prepaid_history(uuid,text),
  public.x23_context_v1(uuid,text) from public,anon,authenticated;
grant execute on function public.x23_context_v1(uuid,text) to authenticated;
