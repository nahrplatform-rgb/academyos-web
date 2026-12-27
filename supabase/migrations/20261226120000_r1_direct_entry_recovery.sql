-- Keep direct entries posted before this migration and use their audit references
-- to reconcile historical operation IDs where an unambiguous receipt exists.
create index if not exists audit_direct_entry_operation
  on academy.audit_events(actor, operation_id)
  where action in ('billing.direct_charge','billing.direct_receipt','billing.direct_credit','billing.direct_refund');

create table academy.direct_entry_operations (
  actor text not null,
  id uuid not null,
  academy_id uuid not null references academy.academies(id),
  result jsonb not null,
  primary key(actor,id)
);
alter table academy.direct_entry_operations enable row level security;
revoke all on academy.direct_entry_operations from public,anon,authenticated;

create function academy.b21_direct_original(a uuid, s text, op uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  prior academy.direct_entry_operations;
  event_count integer;
  event_id bigint;
  entry jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('billing-direct:'||s||':'||op,0));
  select * into prior from academy.direct_entry_operations where actor=s and id=op;
  if found then
    if prior.academy_id<>a then
      raise exception 'Direct entry operation conflict' using errcode='PT409';
    end if;
    return prior.result;
  end if;

  select count(*), min(e.id) into event_count, event_id from academy.audit_events e
   where e.actor=s and e.operation_id=op
     and e.action in ('billing.direct_charge','billing.direct_receipt','billing.direct_credit','billing.direct_refund');
  if event_count=0 then return null; end if;
  if event_count=1 then
    select to_jsonb(d) into entry
      from academy.audit_events e join academy.player_direct_entries d
        on d.id::text=e.details->>'entry_id' and d.academy_id=e.academy_id and d.created_by=e.actor
      where e.id=event_id and e.academy_id=a and e.action='billing.direct_'||d.kind;
  end if;
  if entry is null then
    raise exception 'Direct entry operation conflict' using errcode='PT409';
  end if;
  return entry;
end $$;

create or replace function public.b21_direct_entry_v1(
  a uuid, op uuid, p_player uuid, p_kind text, p_amount bigint, p_method text default 'cash', p_ref text default '', p_note text default ''
) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
  s text;
  original jsonb;
  request jsonb;
  row_out academy.player_direct_entries;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_player is null
     or p_kind is null or p_kind not in ('charge','receipt','credit','refund')
     or p_amount is null or p_amount not between 1 and 1000000000
     or p_method is null or p_method not in ('instapay','vodafone_cash','cash','bank_transfer','ledger')
     or length(trim(coalesce(p_ref, ''))) > 120
     or length(trim(coalesce(p_note, ''))) > 500 then
    raise exception 'Invalid direct billing entry' using errcode='22023';
  end if;

  request := jsonb_build_object('player_id',p_player,'kind',p_kind,'amount_minor',p_amount,
    'method',p_method,'reference',trim(coalesce(p_ref,'')),'note',trim(coalesce(p_note,'')));
  original := academy.b21_direct_original(a,s,op);
  if original is not null then
    if not original @> request then
      raise exception 'Direct entry operation conflict' using errcode='PT409';
    end if;
    return original;
  end if;

  if not exists (select 1 from academy.players where id=p_player and academy_id=a) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  insert into academy.player_direct_entries(academy_id,player_id,kind,amount_minor,method,reference,note,created_by)
  values(a,p_player,p_kind,p_amount,p_method,request->>'reference',request->>'note',s)
  returning * into row_out;

  insert into academy.direct_entry_operations(actor,id,academy_id,result)
  values(s,op,a,to_jsonb(row_out));
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
  values(s,a,'billing.direct_'||p_kind,op,jsonb_build_object('entry_id',row_out.id,'player_id',p_player,'amount_minor',p_amount));
  return to_jsonb(row_out);
end $$;

-- A separate entry point ensures a retry-capable client cannot accidentally
-- post to the older, non-idempotent database implementation.
create function public.b21_direct_entry_v2(
  a uuid, op uuid, p_player uuid, p_kind text, p_amount bigint, p_method text default 'cash', p_ref text default '', p_note text default ''
) returns jsonb
language sql security invoker set search_path='' as $$
  select public.b21_direct_entry_v1(a,op,p_player,p_kind,p_amount,p_method,p_ref,p_note);
$$;

create function public.b21_direct_operation_v1(a uuid, op uuid, p_cancel boolean default false) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare s text; original jsonb;
begin
  perform academy.g3_lock(a);
  s := academy.i2_owner(a);
  if a is null or op is null or p_cancel is null then
    raise exception 'Invalid direct entry operation' using errcode='22023';
  end if;
  original := academy.b21_direct_original(a,s,op);
  if original is not null then
    if original->>'state'='cancelled' then return original; end if;
    return jsonb_build_object('state','committed','receipt',original);
  end if;
  if p_cancel then
    original := '{"state":"cancelled"}'::jsonb;
    insert into academy.direct_entry_operations(actor,id,academy_id,result)
    values(s,op,a,original);
    return original;
  end if;
  return '{"state":"unconfirmed"}'::jsonb;
end $$;

revoke all on function academy.b21_direct_original(uuid,text,uuid) from public,anon,authenticated;
revoke all on function public.b21_direct_entry_v2(uuid,uuid,uuid,text,bigint,text,text,text),
  public.b21_direct_operation_v1(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.b21_direct_entry_v2(uuid,uuid,uuid,text,bigint,text,text,text),
  public.b21_direct_operation_v1(uuid,uuid,boolean) to authenticated;

do $$
declare definition text;
begin
  select pg_get_functiondef('academy.verified_subject()'::regprocedure) into definition;
  if position('|b21_direct_entry_v1|' in definition)=0 then
    raise exception 'Expected b21_direct_entry_v1 in verified_subject allowlist';
  end if;
  execute replace(definition,'|b21_direct_entry_v1|',
    '|b21_direct_entry_v1|b21_direct_entry_v2|b21_direct_operation_v1|');
end $$;
