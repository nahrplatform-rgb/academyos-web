-- EX-30 manual prepaid billing. This migration has no provider or job dependency.
alter table academy.platform_invoices add column superseded_at timestamptz;
alter table academy.platform_invoices drop constraint if exists platform_invoices_subscription_period_key;
drop index academy.platform_invoice_cycle_unique;
create unique index platform_invoice_cycle_unique
  on academy.platform_invoices(subscription_id,period_start) where superseded_at is null;

alter table academy.platform_invoice_lines
  drop constraint platform_invoice_lines_invoice_id_line_type_code_key,
  add column service_month date,
  add column service_start date,
  add column service_end date,
  add column entitlement_unit text check (entitlement_unit in ('programs','storage_gb','flat')),
  add constraint platform_invoice_line_service_dates check (
    (service_month is null and service_start is null and service_end is null)
    or (service_month is not null and service_start is not null and service_end is not null
      and service_month <= service_start and service_start <= service_end)
  );
create unique index platform_invoice_lines_legacy_key
  on academy.platform_invoice_lines(invoice_id,line_type,code) where service_month is null;
create unique index platform_invoice_lines_service_key
  on academy.platform_invoice_lines(invoice_id,line_type,code,service_month,service_start) where service_month is not null;

create table academy.platform_prepaid_terms (
  invoice_id uuid primary key references academy.platform_invoices,
  plan_id uuid not null references academy.platform_plan_versions,
  change_id uuid references academy.platform_plan_change_requests,
  months integer not null check (months in (1,3,6,12)),
  monthly_price bigint not null check (monthly_price > 0),
  program_limit integer not null check (program_limit > 0),
  storage_limit_bytes bigint not null check (storage_limit_bytes > 0),
  quote_basis text not null,
  expires_on date not null,
  cancellation_policy text not null check (cancellation_policy in ('no_unused_refund','annual_full_month_review')),
  check ((months=12)=(cancellation_policy='annual_full_month_review'))
);

create table academy.platform_manual_channels (
  code text primary key check (code in ('instapay','wallet')),
  label_en text not null,
  label_ar text not null,
  active boolean not null default true
);
insert into academy.platform_manual_channels(code,label_en,label_ar) values
  ('instapay','InstaPay','إنستاباي'),('wallet','Approved wallet','محفظة معتمدة');

create table academy.platform_prepaid_claim_details (
  claim_id uuid primary key references academy.platform_claims,
  method text not null references academy.platform_manual_channels,
  transferred_on date not null,
  sender text not null check (length(sender) between 1 and 100),
  proof bytea check (octet_length(proof) between 4 and 1048576),
  proof_expires_at timestamptz,
  proof_deleted_at timestamptz,
  check ((proof is null)=(proof_deleted_at is not null))
);

create table academy.platform_prepaid_credits (
  settlement_id uuid primary key references academy.platform_settlements,
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);

do $$ declare name text; begin
  foreach name in array array['platform_prepaid_terms','platform_manual_channels',
    'platform_prepaid_claim_details','platform_prepaid_credits'] loop
    execute format('alter table academy.%I enable row level security',name);
    execute format('revoke all on table academy.%I from public,anon,authenticated',name);
  end loop;
end $$;

create function academy.x30_prepaid_available(a uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists(select 1 from academy.academies ac join academy.platform_subscriptions s on s.academy_id=ac.id
    where ac.id=a and ac.setup_complete and ac.account_type <> 'demo')
$$;

-- Build the signed offer from current immutable prices, the eligible accepted change,
-- and the exact service dates during which each add-on is included.
create function academy.x30_prepaid_quote(a uuid, term integer) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare sub academy.platform_subscriptions; offer academy.platform_plan_versions;
  unpaid academy.platform_invoices; change uuid; offer_id uuid;
  today date:=academy.x23_local_day(a); last_paid date; begins date; finishes date;
  lines jsonb; total bigint; quote jsonb; basis text;
begin
  if term is null or term not in (1,3,6,12) then raise exception 'Invalid term' using errcode='22023'; end if;
  select * into sub from academy.platform_subscriptions where academy_id=a;
  select max(i.period_end) into last_paid from academy.platform_invoices i
    join academy.platform_settlements s on s.invoice_id=i.id
    where i.subscription_id=sub.id and i.academy_id=a;
  if last_paid is not null and today<=last_paid then return null; end if;

  select i.* into unpaid from academy.platform_invoices i
    where i.subscription_id=sub.id and i.academy_id=a and i.superseded_at is null
      and not exists(select 1 from academy.platform_settlements s where s.invoice_id=i.id)
    order by i.period_start desc limit 1;
  if exists(select 1 from academy.platform_claims c join academy.platform_invoices i on i.id=c.invoice_id
    where c.academy_id=a and i.subscription_id=sub.id and i.superseded_at is null and c.state='pending') then
    return null;
  end if;
  begins:=coalesce(unpaid.period_start,last_paid+1,sub.period_start);
  -- Start a fresh covered term after a completely lapsed billing window.
  if today >= (begins + interval '1 month')::date then begins:=today; end if;
  finishes:=(begins + make_interval(months=>term))::date-1;
  select r.id,r.to_plan_id into change,offer_id
    from academy.platform_plan_change_requests r
    where r.academy_id=a and r.subscription_id=sub.id and r.from_plan_id=sub.plan_id
      and r.status='accepted' and r.applied_at is null and r.effective_on<=begins
    order by r.effective_on,r.created_at,r.id limit 1;
  select * into offer from academy.platform_plan_versions where id=coalesce(offer_id,sub.plan_id);

  with months as (
    select (begins+make_interval(months=>n))::date as starts,
      (begins+make_interval(months=>n+1))::date-1 as ends
    from generate_series(0,term-1) n
  ), entries as (
    select 'plan' as kind, 'plan-v'||offer.version as code, 'Plan version '||offer.version as name,
      1 as quantity, offer.price as price, offer.price as amount, m.starts as month,
      m.starts as starts, m.ends as ends, null::text as unit from months m
    union all
    select 'addon', c.code,c.name,d.quantity,d.unit_price,
      round(d.quantity*d.unit_price::numeric * (range.ends-range.starts+1)/(m.ends-m.starts+1))::bigint,
      m.starts,range.starts,range.ends,c.unit
    from months m
    join academy.platform_subscription_addons d on d.academy_id=a and d.subscription_id=sub.id
      and d.effective_on<=m.ends and coalesce(d.removed_on,'infinity'::date)>m.starts
    join academy.platform_addon_catalog c on c.code=d.addon_code and offer.version>=c.eligible_from_version
    cross join lateral (select greatest(m.starts,d.effective_on) as starts,
      least(m.ends,coalesce(d.removed_on-1,m.ends)) as ends) range
    where range.starts<=range.ends
  )
  select jsonb_agg(jsonb_build_object('kind',e.kind,'code',e.code,'name',e.name,'quantity',e.quantity,
      'price',e.price,'amount',e.amount,'month',e.month,'start',e.starts,'end',e.ends,'unit',e.unit)
    order by e.month,e.kind desc,e.code,e.starts),sum(e.amount)
  into lines,total from entries e;
  quote:=jsonb_build_object('subscription',sub.id,'replaces',unpaid.id,'months',term,
    'plan',offer.id,'planVersion',offer.version,'monthlyPrice',offer.price,'programLimit',offer.program_limit,
    'storageLimitBytes',offer.storage_limit_bytes,'change',change,'start',begins,'end',finishes,
    'amount',total,'discount',0,'lines',lines,
    'cancellationPolicy',case when term=12 then 'annual_full_month_review' else 'no_unused_refund' end);
  basis:=encode(extensions.digest((quote-'replaces')::text,'sha256'),'hex');
  return quote || jsonb_build_object('revision',encode(extensions.digest(quote::text,'sha256'),'hex'),
    'basis',basis,'alreadyIssued',exists(select 1 from academy.platform_prepaid_terms p
      where p.invoice_id=unpaid.id and p.expires_on>=today and p.quote_basis=basis));
end $$;

create function academy.x30_prepaid_scope(a uuid, v text) returns text
language plpgsql security invoker set search_path='' as $$
begin
  if a is null then raise exception 'Access denied' using errcode='42501'; end if;
  if v='platform' then return academy.m1_platform(); end if;
  if v='owner' then return academy.i2_owner(a); end if;
  raise exception 'Invalid commercial role' using errcode='22023';
end $$;

create function academy.x30_prepaid_context(a uuid, v text, selected uuid default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare today date:=academy.x23_local_day(a); current_id uuid; detail_id uuid; last_paid date; last_prepaid date;
  items jsonb; current_claims jsonb; stored_lines jsonb; history jsonb;
  activity jsonb:='[]'; months jsonb; balance_credit bigint; has_legacy_claim boolean;
begin
  perform academy.x30_prepaid_scope(a,v);
  if not academy.x30_prepaid_available(a) then return jsonb_build_object('available',false); end if;
  select max(i.period_end),max(i.period_end) filter(where t.invoice_id is not null)
    into last_paid,last_prepaid from academy.platform_invoices i
    join academy.platform_settlements s on s.invoice_id=i.id
    left join academy.platform_prepaid_terms t on t.invoice_id=i.id where i.academy_id=a;
  select i.id into current_id from academy.platform_invoices i
    join academy.platform_prepaid_terms t on t.invoice_id=i.id
    where i.academy_id=a and i.superseded_at is null order by i.period_start desc limit 1;
  if selected is not null and not exists(select 1 from academy.platform_invoices i
    join academy.platform_prepaid_terms t on t.invoice_id=i.id where i.academy_id=a and i.id=selected) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  detail_id:=coalesce(selected,current_id);
  select exists(select 1 from academy.platform_claims c join academy.platform_invoices i on i.id=c.invoice_id
    left join academy.platform_prepaid_terms t on t.invoice_id=i.id
    where c.academy_id=a and c.state='pending' and t.invoice_id is null) into has_legacy_claim;
  select coalesce(jsonb_agg(jsonb_build_object('code',c.code,'en',c.label_en,'ar',c.label_ar)
    order by c.code),'[]') into items from academy.platform_manual_channels c where c.active;

  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'amount',c.amount,'state',c.state,
    'version',c.version,'reference',c.reference,'method',d.method,'sender',d.sender,
    'transferredOn',d.transferred_on,'reason',r.reason,'outcome',
      case when c.amount<i.amount then 'underpayment' when c.amount>i.amount then 'overpayment' else 'exact' end,
    'proofStatus',case when d.proof is null then 'deleted' when d.proof_expires_at<=academy.x23_now()
      then 'expired' else 'available' end) order by c.created_at desc,c.id),'[]') into current_claims
    from (select * from academy.platform_claims where academy_id=a and invoice_id=detail_id
      order by (state='pending') desc,created_at desc limit 8) c
    join academy.platform_prepaid_claim_details d on d.claim_id=c.id
    join academy.platform_invoices i on i.id=c.invoice_id
    left join academy.platform_claim_reviews r on r.claim_id=c.id;

  select coalesce(jsonb_agg(jsonb_build_object('kind',l.line_type,'code',l.code,'name',l.description,
    'quantity',l.quantity,'price',l.unit_price,'amount',l.amount,'month',l.service_month,
    'start',l.service_start,'end',l.service_end) order by l.service_month,l.line_type desc,l.code,l.service_start),'[]')
    into stored_lines from academy.platform_invoice_lines l where l.academy_id=a and l.invoice_id=detail_id;

  select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'start',h.period_start,'end',h.period_end,
    'months',h.months,'amount',h.amount,'planVersion',h.version,'monthlyPrice',h.monthly_price,'due',h.due_on,
    'paid',h.paid,'cash',h.cash,'credit',h.credit,'expiresOn',h.expires_on,'cancellationPolicy',h.cancellation_policy,
    'state',h.state,'settledOn',h.settled_on,'transferredOn',h.transferred_on,'settlementId',h.settlement_id,
    'unusedFullMonths',h.unused_full_months)
    order by h.period_start desc,h.created_at desc),'[]') into history
  from (
    select i.*,t.months,t.monthly_price,t.expires_on,t.cancellation_policy,p.version,
      coalesce(s.amount,0) as paid,coalesce(c.amount,0) as cash,coalesce(cr.amount,0) as credit,
      s.confirmed_at as settled_on,s.id as settlement_id,d.transferred_on,
      case when t.months=12 and s.id is not null then coalesce((select sum(l.amount)
        from academy.platform_invoice_lines l where l.invoice_id=i.id and l.service_month>=today),0) end as unused_full_months,
      case when i.superseded_at is not null then 'superseded' when s.id is not null then 'paid'
        when exists(select 1 from academy.platform_claims c where c.invoice_id=i.id and c.state='pending') then 'pending'
        when today>t.expires_on then 'expired' else 'due' end as state
    from academy.platform_invoices i
    join academy.platform_prepaid_terms t on t.invoice_id=i.id join academy.platform_plan_versions p on p.id=t.plan_id
    left join academy.platform_settlements s on s.invoice_id=i.id
    left join academy.platform_claims c on c.id=s.claim_id
    left join academy.platform_prepaid_claim_details d on d.claim_id=c.id
    left join academy.platform_prepaid_credits cr on cr.settlement_id=s.id
    where i.academy_id=a order by (i.id=detail_id) desc,(i.id=current_id) desc,
      (s.id is not null and i.period_end=last_prepaid) desc,i.period_start desc,i.created_at desc limit 8
  ) h;
  if v='platform' then
    select coalesce(jsonb_agg(jsonb_build_object('month',m.service_month,'amount',m.amount,
      'recognized',m.recognized) order by m.service_month),'[]') into months
    from (select l.service_month,sum(l.amount) amount,
      sum(floor(l.amount::numeric*greatest(0,least(today-1,l.service_end)-l.service_start+1)
        /(l.service_end-l.service_start+1))) recognized
      from academy.platform_invoice_lines l where l.invoice_id=(
        select i.id from academy.platform_invoices i join academy.platform_prepaid_terms t on t.invoice_id=i.id
        join academy.platform_settlements s on s.invoice_id=i.id where i.academy_id=a
        order by i.period_end desc limit 1)
      group by l.service_month) m;
    select coalesce(jsonb_agg(jsonb_build_object('event',e.action,'at',e.created_at,'operation',e.operation_id,
      'id',e.details->>'id') order by e.id desc),'[]') into activity
    from (select * from academy.audit_events where academy_id=a and action like 'platform_prepaid.%'
      order by id desc limit 20) e;
  end if;
  select coalesce(sum(c.amount),0) into balance_credit from academy.platform_prepaid_credits c
    join academy.platform_settlements s on s.id=c.settlement_id where s.academy_id=a;
  return jsonb_build_object('available',true,'today',today,'paidThrough',last_paid,
    'daysRemaining',greatest(0,last_paid-today+1),'automaticRenewal',false,'current',current_id,'detail',detail_id,
    'lastPrepaidThrough',last_prepaid,
    'legacyClaimPending',has_legacy_claim,'methods',items,'invoices',history,'claims',current_claims,
    'lines',stored_lines,'creditBalance',balance_credit,'recognition',coalesce(months,'[]'::jsonb),'audit',activity,
    'needsCycleInvoice',last_prepaid is not null and last_prepaid=last_paid and today>last_paid
      and not exists(select 1 from academy.platform_invoices i where i.id=current_id and i.period_start>last_paid));
end $$;

-- Exactly one confirmed transfer per collection channel, even when it was
-- reported against another academy. Unverified submissions reserve no cash.
alter table academy.platform_prepaid_claim_details add column confirmed_reference text;
create unique index platform_prepaid_confirmed_transfer
  on academy.platform_prepaid_claim_details(method,confirmed_reference) where confirmed_reference is not null;

create function academy.x30_prepaid_command(a uuid, op uuid, act text, p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare subject_id text; original academy.platform_commerce_operations; fingerprint text;
  q jsonb; result jsonb; record_id uuid:=gen_random_uuid(); invoice_id uuid; review_id uuid; settlement_id uuid;
  today date; starts date; ends date; due date; inv academy.platform_invoices;
  term academy.platform_prepaid_terms; claim academy.platform_claims; detail academy.platform_prepaid_claim_details;
  received bigint; ref text; sender text; transferred date; channel text; decision text; reason text;
  proof bytea; credit bigint:=0; outcome text; access_role text;
begin
  if op is null or jsonb_typeof(p) is distinct from 'object' or act not in
    ('prepaid_issue','prepaid_cycle','prepaid_claim','prepaid_review','prepaid_proof','prepaid_purge_proof') then
    raise exception 'Invalid prepaid operation' using errcode='22023';
  end if;
  access_role:=case when act in ('prepaid_review','prepaid_purge_proof') then 'platform'
    when act in ('prepaid_proof','prepaid_cycle') then p->>'view' else 'owner' end;
  subject_id:=academy.x30_prepaid_scope(a,access_role);
  if not academy.x30_prepaid_available(a) then raise exception 'Access denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||op::text,0));
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
  fingerprint:=encode(extensions.digest(jsonb_build_array(a,act,p)::text,'sha256'),'hex');
  select * into original from academy.platform_commerce_operations o where o.actor=subject_id and o.id=op;
  if found then
    if original.academy_id is distinct from a or original.fingerprint is distinct from fingerprint then
      raise exception 'Original intent conflicts' using errcode='23505';
    end if;
    insert into academy.audit_events(actor,academy_id,action,operation_id,details)
      values(subject_id,a,'platform_prepaid.replay',op,jsonb_build_object('id',original.result->>'id','action',act));
    if act<>'prepaid_proof' then return original.result; end if;
  end if;
  today:=academy.x23_local_day(a);

  if act in ('prepaid_issue','prepaid_cycle') then
    if act='prepaid_cycle' then
      if (p-array['view'])<>'{}'::jsonb then raise exception 'Invalid cycle' using errcode='22023'; end if;
      if (academy.x30_prepaid_context(a,access_role)->>'needsCycleInvoice')::boolean is not true then
        raise exception 'Cycle changed' using errcode='PT412';
      end if;
      q:=academy.x30_prepaid_quote(a,1);
    else
      if (p-array['months','revision'])<>'{}'::jsonb then raise exception 'Invalid issue' using errcode='22023'; end if;
      q:=academy.x30_prepaid_quote(a,(p->>'months')::integer);
      if q is null or q->>'revision' is distinct from p->>'revision' then
        raise exception 'Quote changed' using errcode='PT412';
      end if;
    end if;
    if q is null then raise exception 'Quote unavailable' using errcode='PT412'; end if;
    invoice_id:=(q->>'replaces')::uuid;
    starts:=(q->>'start')::date; ends:=(q->>'end')::date;
    if (q->>'alreadyIssued')::boolean then
      raise exception 'Current invoice already covers this term' using errcode='PT412';
    end if;
    if invoice_id is not null then
      update academy.platform_invoices set superseded_at=academy.x23_now() where academy_id=a and id=invoice_id;
    end if;
    due:=greatest(starts,today)+6;
    insert into academy.platform_invoices(id,academy_id,subscription_id,amount,issued_on,due_on,
      period_start,period_end,billing_cycle,created_by)
    values(record_id,a,(q->>'subscription')::uuid,(q->>'amount')::bigint,today,due,starts,ends,starts::text,subject_id);
    insert into academy.platform_prepaid_terms(invoice_id,plan_id,change_id,months,monthly_price,
      program_limit,storage_limit_bytes,quote_basis,expires_on,cancellation_policy)
    values(record_id,(q->>'plan')::uuid,(q->>'change')::uuid,(q->>'months')::integer,(q->>'monthlyPrice')::bigint,
      (q->>'programLimit')::integer,(q->>'storageLimitBytes')::bigint,q->>'basis',least(ends,due+7),q->>'cancellationPolicy');
    insert into academy.platform_invoice_lines(academy_id,invoice_id,line_type,code,description,quantity,unit_price,
      amount,service_month,service_start,service_end,entitlement_unit)
    select a,record_id,l.kind,l.code,l.name,l.quantity,l.price,l.amount,l.month,l.start,l."end",l.unit
    from jsonb_to_recordset(q->'lines') as l(kind text,code text,name text,quantity integer,price bigint,
      amount bigint,month date,start date,"end" date,unit text);
    result:=jsonb_build_object('id',record_id,'action',act,'replaces',invoice_id,'amount',q->'amount');
  elsif act='prepaid_claim' then
    if (p-array['invoice','amount','reference','transferredOn','sender','method','proof'])<>'{}'::jsonb then
      raise exception 'Invalid claim' using errcode='22023';
    end if;
    select * into inv from academy.platform_invoices i where i.id=(p->>'invoice')::uuid and i.academy_id=a;
    select * into term from academy.platform_prepaid_terms t where t.invoice_id=inv.id;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    if inv.superseded_at is not null or today>term.expires_on
      or exists(select 1 from academy.platform_settlements s where s.invoice_id=inv.id) then
      raise exception 'Invoice no longer open' using errcode='PT412';
    end if;
    received:=(p->>'amount')::bigint; ref:=regexp_replace(btrim(p->>'reference'),'[[:space:]]+',' ','g');
    transferred:=(p->>'transferredOn')::date; sender:=btrim(p->>'sender'); channel:=p->>'method';
    if received is null or received not between 1 and 1000000000 or ref is null or length(ref) not between 1 and 120
      or ref ~ '[[:cntrl:]]' or sender is null or length(sender) not between 1 and 100 or sender ~ '[[:cntrl:]]'
      or transferred is null or transferred not between inv.issued_on and today
      or not exists(select 1 from academy.platform_manual_channels m where m.code=channel and m.active)
      or p->>'proof' is null or length(p->>'proof') not between 8 and 1398104 then
      raise exception 'Invalid payment details' using errcode='22023';
    end if;
    proof:=decode(p->>'proof','base64');
    if octet_length(proof) not between 4 and 1048576 or substring(proof from 1 for 3)<>decode('ffd8ff','hex')
      or substring(proof from octet_length(proof)-1)<>decode('ffd9','hex') then
      raise exception 'Invalid payment proof' using errcode='22023';
    end if;
    if exists(select 1 from academy.platform_claims c where c.academy_id=a and
      (lower(regexp_replace(btrim(c.reference),'[[:space:]]+',' ','g'))=lower(ref)
        or (c.invoice_id=inv.id and c.state in ('pending','accepted')))) then
      raise exception 'Payment claim already recorded' using errcode='23505';
    end if;
    insert into academy.platform_claims(id,academy_id,invoice_id,amount,reference,submitted_on,submitted_by)
      values(record_id,a,inv.id,received,ref,today,subject_id);
    insert into academy.platform_prepaid_claim_details(claim_id,method,transferred_on,sender,proof)
      values(record_id,channel,transferred,sender,proof);
    outcome:=case when received<inv.amount then 'underpayment' when received>inv.amount then 'overpayment' else 'exact' end;
    result:=jsonb_build_object('id',record_id,'action',act,'invoice',inv.id,'outcome',outcome);
  else
    select c.* into claim from academy.platform_claims c where c.id=(p->>'claim')::uuid and c.academy_id=a;
    select * into detail from academy.platform_prepaid_claim_details d where d.claim_id=claim.id;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    if act='prepaid_proof' then
      if (p-array['claim','view'])<>'{}'::jsonb then raise exception 'Invalid proof request' using errcode='22023'; end if;
      if detail.proof is null or detail.proof_expires_at<=academy.x23_now() then
        raise exception 'Proof unavailable' using errcode='PT412';
      end if;
      result:=jsonb_build_object('id',claim.id,'action',act);
      if original.actor is null then
        insert into academy.platform_commerce_operations values(subject_id,op,a,fingerprint,result);
        insert into academy.audit_events(actor,academy_id,action,operation_id,details)
          values(subject_id,a,'platform_prepaid.proof_viewed',op,result);
      end if;
      return result || jsonb_build_object('image',translate(encode(detail.proof,'base64'),chr(10),''));
    elsif act='prepaid_purge_proof' then
      if (p-array['claim'])<>'{}'::jsonb then raise exception 'Invalid proof deletion' using errcode='22023'; end if;
      if detail.proof is null or detail.proof_expires_at is null or detail.proof_expires_at>academy.x23_now()
        or claim.state='pending' then raise exception 'Proof retained' using errcode='PT412'; end if;
      update academy.platform_prepaid_claim_details set proof=null,proof_deleted_at=academy.x23_now() where claim_id=claim.id;
      result:=jsonb_build_object('id',claim.id,'action',act);
    else
      if (p-array['claim','version','decision','reason','credited'])<>'{}'::jsonb then
        raise exception 'Invalid review' using errcode='22023';
      end if;
      decision:=p->>'decision'; reason:=btrim(p->>'reason'); review_id:=record_id;
      if decision is null or decision not in ('accepted','rejected') or reason is null
        or length(reason) not between 1 and 300 or reason ~ '[[:cntrl:]]' then
        raise exception 'Invalid review' using errcode='22023';
      end if;
      if claim.submitted_by=subject_id then raise exception 'Separate reviewer required' using errcode='42501'; end if;
      if claim.version is distinct from (p->>'version')::bigint or claim.state<>'pending' then
        raise exception 'Claim changed' using errcode='PT412';
      end if;
      select * into inv from academy.platform_invoices i where i.id=claim.invoice_id and i.academy_id=a;
      select * into term from academy.platform_prepaid_terms t where t.invoice_id=inv.id;
      if decision='accepted' then
        if p->'credited' is distinct from 'true'::jsonb or claim.amount<inv.amount then
          raise exception 'Full payment confirmation required' using errcode='22023';
        end if;
        if inv.superseded_at is not null or today>inv.period_end or detail.proof is null
          or not exists(select 1 from academy.audit_events e where e.academy_id=a and e.actor=subject_id
            and e.action='platform_prepaid.proof_viewed' and e.details->>'id'=claim.id::text)
          or exists(select 1 from academy.platform_invoices i join academy.platform_settlements s on s.invoice_id=i.id
            where i.subscription_id=inv.subscription_id and i.period_end>=inv.period_start) then
          raise exception 'Payment review requires current proof and coverage' using errcode='PT412';
        end if;
        update academy.platform_prepaid_claim_details set confirmed_reference=lower(claim.reference) where claim_id=claim.id;
        insert into academy.platform_settlements(academy_id,invoice_id,claim_id,amount,confirmed_by)
          values(a,inv.id,claim.id,inv.amount,subject_id) returning platform_settlements.id into settlement_id;
        credit:=claim.amount-inv.amount;
        if credit>0 then
          insert into academy.platform_prepaid_credits(settlement_id,amount) values(settlement_id,credit);
        end if;
        update academy.platform_subscriptions set plan_id=term.plan_id,period_start=inv.period_start,period_end=inv.period_end,
          due_on=inv.due_on,grace_end=term.expires_on where id=inv.subscription_id and academy_id=a;
        if term.change_id is not null then
          update academy.platform_plan_change_requests set applied_at=academy.x23_now(),updated_at=academy.x23_now()
            where id=term.change_id and academy_id=a and status='accepted' and applied_at is null;
          if not found then raise exception 'Accepted change no longer current' using errcode='PT412'; end if;
        end if;
      end if;
      update academy.platform_claims set state=decision,version=version+1 where platform_claims.id=claim.id;
      insert into academy.platform_claim_reviews(id,academy_id,claim_id,decision,reason,actor)
        values(review_id,a,claim.id,decision,reason,subject_id);
      update academy.platform_prepaid_claim_details set proof_expires_at=academy.x23_now()+interval '90 days'
        where claim_id=claim.id;
      result:=jsonb_build_object('id',review_id,'action',act,'claim',claim.id,'invoice',inv.id,
        'decision',decision,'settlement',settlement_id,'credit',credit,
        'paidThrough',case when decision='accepted' then inv.period_end end);
    end if;
  end if;
  insert into academy.platform_commerce_operations values(subject_id,op,a,fingerprint,result);
  outcome:=case when act='prepaid_review' then decision else substr(act,length('prepaid_')+1) end;
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject_id,a,'platform_prepaid.'||outcome,op,result);
  return result;
end $$;

create function academy.x30_prepaid_limit(a uuid, unit text) returns bigint
language sql stable security invoker set search_path='' as $$
  select (case unit when 'programs' then t.program_limit::bigint else t.storage_limit_bytes end)
    + coalesce((select sum(l.quantity)::bigint * case unit when 'programs' then 1 else 1000000000 end
      from academy.platform_invoice_lines l where l.invoice_id=i.id and l.entitlement_unit=unit
        and academy.x23_local_day(a) between l.service_start and l.service_end),0)
  from academy.platform_invoices i join academy.platform_prepaid_terms t on t.invoice_id=i.id
  join academy.platform_settlements s on s.invoice_id=i.id
  where i.academy_id=a and academy.x23_local_day(a) between i.period_start and i.period_end
  order by i.period_start desc limit 1
$$;

-- Preserve the existing role contracts, legacy readbacks and replay API. New
-- financial writes stay inside the existing signed route and original-op fence.
alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_prepaid;
alter function public.x23_command_v1(uuid,uuid,text,jsonb) set schema academy;
alter function academy.x23_command_v1(uuid,uuid,text,jsonb) rename to x23_command_before_prepaid;
alter function public.x23_operation_v1(uuid,uuid) set schema academy;
alter function academy.x23_operation_v1(uuid,uuid) rename to x23_operation_before_prepaid;

create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare base jsonb; lim bigint; role_name text; selected uuid;
begin
  if v in ('prepaid_owner','prepaid_platform') then
    return academy.x30_prepaid_context(a,substr(v,9));
  end if;
  if v ~ '^prepaid_quote_(1|3|6|12)$' then
    perform academy.x30_prepaid_scope(a,'owner');
    if not academy.x30_prepaid_available(a) then raise exception 'Access denied' using errcode='42501'; end if;
    return jsonb_build_object('quote',academy.x30_prepaid_quote(a,substr(v,15)::integer));
  end if;
  if v ~ '^prepaid_(owner|platform)_[a-f0-9-]{36}$' then
    role_name:=split_part(v,'_',2); selected:=split_part(v,'_',3)::uuid;
    return academy.x30_prepaid_context(a,role_name,selected);
  end if;
  base:=academy.x23_context_before_prepaid(a,v);
  if a is null or not academy.x30_prepaid_available(a) then return base; end if;
  lim:=academy.x30_prepaid_limit(a,'programs');
  if lim is not null then base:=jsonb_set(base,'{subscription,programLimit}',to_jsonb(lim)); end if;
  return base||jsonb_build_object('prepaidAvailable',true,'prepaidCurrent',exists(
    select 1 from academy.platform_invoices i left join academy.platform_prepaid_terms t on t.invoice_id=i.id
    where i.id=(base->'invoice'->>'id')::uuid and (t.invoice_id is not null or i.superseded_at is not null)));
end $$;

create function public.x23_command_v1(a uuid,op uuid,act text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text; target uuid;
begin
  if left(act,8)='prepaid_' then return academy.x30_prepaid_command(a,op,act,payload); end if;
  if a is not null and op is not null then
    subject_id:=academy.verified_subject();
    perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||op::text,0));
    perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
    if academy.x30_prepaid_available(a) and not exists(select 1 from academy.platform_commerce_operations o
      where o.actor=subject_id and o.id=op) then
      if act='claim' then
        perform academy.i2_owner(a);
        raise exception 'Use manual prepaid claims' using errcode='PT412';
      elsif act='issue' then
        perform academy.m1_platform();
        raise exception 'Use manual prepaid invoicing' using errcode='PT412';
      elsif act='review' then
        perform academy.m1_platform();
        target:=(payload->>'claim')::uuid;
        if exists(select 1 from academy.platform_claims c join academy.platform_prepaid_claim_details d on d.claim_id=c.id
          where c.id=target and c.academy_id=a) then
          raise exception 'Use manual prepaid review' using errcode='PT412';
        end if;
      end if;
    end if;
  end if;
  return academy.x23_command_before_prepaid(a,op,act,payload);
end $$;

create function public.x23_operation_v1(a uuid,op uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text:=academy.verified_subject(); result jsonb;
begin
  if op is not null then
    perform pg_advisory_xact_lock(hashtextextended('platform-commerce-op:'||subject_id||':'||op::text,0));
  end if;
  result:=academy.x23_operation_before_prepaid(a,op);
  if left(result->>'action',8)='prepaid_' then
    insert into academy.audit_events(actor,academy_id,action,operation_id,details)
      values(subject_id,a,'platform_prepaid.recovery',op,jsonb_build_object('id',result->>'id','action',result->>'action'));
  end if;
  return result;
end $$;

alter function public.x30_commercial_completion_v1(uuid,uuid,text,jsonb) set schema academy;
alter function academy.x30_commercial_completion_v1(uuid,uuid,text,jsonb) rename to x30_completion_before_prepaid;
create function public.x30_commercial_completion_v1(p_academy_id uuid,p_operation_id uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare subject_id text;
begin
  if p_action='renew' and academy.x30_prepaid_available(p_academy_id) then
    subject_id:=academy.m1_platform();
    if not exists(select 1 from academy.platform_commerce_operations o where o.actor=subject_id and o.id=p_operation_id) then
      raise exception 'Use manual prepaid invoicing' using errcode='PT412';
    end if;
  end if;
  return academy.x30_completion_before_prepaid(p_academy_id,p_operation_id,p_action,p_payload);
end $$;

alter function public.x30_commercial_completion_context(uuid) set schema academy;
alter function academy.x30_commercial_completion_context(uuid) rename to x30_completion_context_before_prepaid;
create function public.x30_commercial_completion_context(p_academy_id uuid)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
declare base jsonb; lim bigint;
begin
  base:=academy.x30_completion_context_before_prepaid(p_academy_id);
  lim:=academy.x30_prepaid_limit(p_academy_id,'storage_gb');
  if lim is null then return base; end if;
  return jsonb_set(jsonb_set(base,'{storage,limitBytes}',to_jsonb(lim)),'{subscription,storageLimitBytes}',to_jsonb(lim));
end $$;

create or replace function academy.x23_check_write(a uuid,kind text) returns void
language plpgsql volatile security invoker set search_path='' as $$
declare state text; quota bigint; used bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('platform-entitlement:'||a::text,0));
  select academy.x23_state(a),coalesce(academy.x30_prepaid_limit(a,'programs'),p.program_limit)
    into state,quota from academy.platform_subscriptions s
    join academy.platform_plan_versions p on p.id=s.plan_id where s.academy_id=a;
  if not found then return; end if;
  if state in ('scheduled','restricted') then
    raise exception 'Academy subscription restricts new work' using errcode='PT423';
  end if;
  if kind='program' then
    select count(*) into used from academy.training_programs where academy_id=a;
    if used>=quota then raise exception 'Program plan limit reached' using errcode='PT426'; end if;
  end if;
end $$;

do $$ declare entry record; begin
  for entry in select n.nspname,f.oid::regprocedure as signature from pg_proc f
    join pg_namespace n on n.oid=f.pronamespace
    where (n.nspname='academy' and (f.proname like 'x30_prepaid_%' or f.proname in (
      'x23_context_before_prepaid','x23_command_before_prepaid','x23_operation_before_prepaid',
      'x30_completion_before_prepaid','x30_completion_context_before_prepaid')))
    or (n.nspname='public' and f.proname in ('x23_context_v1','x23_command_v1','x23_operation_v1',
      'x30_commercial_completion_v1','x30_commercial_completion_context'))
  loop
    execute format('revoke all on function %s from public,anon,authenticated',entry.signature);
    if entry.nspname='public' then execute format('grant execute on function %s to authenticated',entry.signature); end if;
  end loop;
end $$;
