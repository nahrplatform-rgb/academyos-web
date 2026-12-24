-- Frozen, resumable monthly bill runs. Each bill remains an immutable ledger row.
alter table academy.billing_entries
  add column generation_run uuid;

create table academy.billing_generation_runs (
  actor text not null,
  id uuid not null,
  academy_id uuid not null references academy.academies(id),
  period date not null,
  review text not null,
  fingerprint text not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key(actor,id),
  unique(id)
);

create table academy.billing_generation_operations (
  actor text not null,
  id uuid not null,
  academy_id uuid not null references academy.academies(id),
  fingerprint text not null,
  run_id uuid not null,
  primary key(actor,id),
  foreign key(actor,run_id) references academy.billing_generation_runs(actor,id)
);

create table academy.billing_generation_items (
  actor text not null,
  run_id uuid not null,
  ordinal integer not null,
  player uuid not null references academy.players(id),
  link uuid not null references academy.guardian_links(id),
  item_operation uuid not null default gen_random_uuid(),
  snapshot jsonb not null,
  state text not null check(state in ('ready','blocked','retryable','issued')),
  failure_code text,
  bill_id uuid references academy.billing_entries(id),
  primary key(actor,run_id,player),
  unique(actor,run_id,ordinal),
  unique(actor,item_operation),
  foreign key(actor,run_id) references academy.billing_generation_runs(actor,id),
  check((state='issued')=(bill_id is not null))
);

alter table academy.billing_entries
  add constraint billing_entries_generation_run_fk
  foreign key (generation_run) references academy.billing_generation_runs(id);

create index billing_generation_runs_academy_period_idx
  on academy.billing_generation_runs(academy_id,period,created_at desc);
create index billing_generation_items_run_state_idx
  on academy.billing_generation_items(actor,run_id,state,ordinal);

alter table academy.billing_generation_runs enable row level security;
alter table academy.billing_generation_operations enable row level security;
alter table academy.billing_generation_items enable row level security;
revoke all on academy.billing_generation_runs, academy.billing_generation_operations,
  academy.billing_generation_items from public, anon, authenticated;

create function public.f21_generation_preview_v1(a uuid,m date,scope_input jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare entry jsonb; p uuid; l uuid; preview jsonb; item jsonb; items jsonb := '[]';
        state_name text; code text; item_no integer := 0; review_token text;
begin
  perform academy.g3_lock(a);
  perform academy.i2_owner(a);
  if m is null or extract(day from m)<>1 or m not between date '0001-01-01' and date '9998-12-01'
    or jsonb_typeof(scope_input) is distinct from 'array'
    or jsonb_array_length(scope_input)<1 or jsonb_array_length(scope_input)>50 then
    raise exception 'Invalid bill generation scope' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(scope_input) x
    where jsonb_typeof(x) is distinct from 'object'
      or (x->>'player') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or (x->>'link') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    raise exception 'Invalid bill generation item' using errcode='22023';
  end if;
  if (select count(distinct (x->>'player')::uuid) from jsonb_array_elements(scope_input) x)
      <> jsonb_array_length(scope_input) then
    raise exception 'A child can appear only once in a bill run' using errcode='22023';
  end if;
  for entry in select value from jsonb_array_elements(scope_input) loop
    item_no := item_no + 1;
    p := (entry->>'player')::uuid;
    l := (entry->>'link')::uuid;
    if not exists(select 1 from academy.players pl where pl.id=p and pl.academy_id=a)
      or not exists(select 1 from academy.guardian_links gl
        where gl.id=l and gl.academy_id=a and gl.player_id=p) then
      raise exception 'Billing scope unavailable' using errcode='42501';
    end if;
    preview := null;
    state_name := 'ready';
    code := null;
    begin
      preview := academy.f21_review(a,p,l,m);
    exception
      when unique_violation then state_name := 'blocked'; code := 'already_issued';
      when insufficient_privilege then state_name := 'blocked'; code := 'payer_unavailable';
      when invalid_parameter_value then state_name := 'blocked'; code := 'fee_unavailable';
    end;
    item := jsonb_build_object('ordinal',item_no,'player',p,'link',l,'state',state_name,'code',code);
    if preview is not null then item := item || preview; end if;
    items := items || jsonb_build_array(item);
  end loop;
  review_token := encode(extensions.digest(jsonb_build_array(a,m,items)::text,'sha256'),'hex');
  return jsonb_build_object('month',to_char(m,'YYYY-MM'),'review',review_token,
    'expected',jsonb_array_length(items),'ready',(select count(*) from jsonb_array_elements(items) x where x->>'state'='ready'),
    'unresolved',(select count(*) from jsonb_array_elements(items) x where x->>'state'<>'ready'),'items',items);
end $$;

create function public.f21_generation_read_v1(a uuid,run uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare subject text; batch academy.billing_generation_runs; items jsonb; expected_count integer;
        completed_count integer; failed_count integer; ready_count integer; blocked_count integer; run_state text;
begin
  perform academy.g3_lock(a);
  subject := academy.i2_owner(a);
  select * into batch from academy.billing_generation_runs r
    where r.actor=subject and r.id=run and r.academy_id=a;
  if not found then raise exception 'Bill run unavailable' using errcode='42501'; end if;
  select count(*),count(*) filter(where i.state='issued'),count(*) filter(where i.state<>'issued'),
      count(*) filter(where i.state='ready'),count(*) filter(where i.state in ('blocked','retryable')),
      coalesce(jsonb_agg(jsonb_build_object('ordinal',i.ordinal,'player',i.player,'link',i.link,
        'state',i.state,'code',i.failure_code,'bill',i.bill_id,'snapshot',i.snapshot) order by i.ordinal),'[]')
    into expected_count,completed_count,failed_count,ready_count,blocked_count,items
    from academy.billing_generation_items i where i.actor=subject and i.run_id=run;
  run_state := case when completed_count=expected_count then 'complete'
                    when completed_count>0 then 'partial'
                    when ready_count=expected_count and blocked_count=0 then 'ready'
                    else 'needs_attention' end;
  return jsonb_build_object('id',run,'month',to_char(batch.period,'YYYY-MM'),'state',run_state,
    'expected',expected_count,'completed',completed_count,'failed',failed_count,'items',items);
end $$;

create function public.f21_generation_start_v1(a uuid,m date,scope_input jsonb,review text,op uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare subject text; fp text; checked jsonb; existing academy.billing_generation_operations;
        run_id uuid := gen_random_uuid(); item jsonb;
begin
  perform academy.g3_lock(a);
  subject := academy.i2_owner(a);
  if op is null or review is null or review !~ '^[a-f0-9]{64}$'
      or jsonb_typeof(scope_input) is distinct from 'array' then
    raise exception 'Invalid frozen bill run' using errcode='22023';
  end if;
  fp := encode(extensions.digest(jsonb_build_array(a,m,scope_input,review)::text,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended('billing-generation:'||subject||':'||op::text,0));
  select * into existing from academy.billing_generation_operations o where o.actor=subject and o.id=op;
  if found then
    if (existing.academy_id,existing.fingerprint) is distinct from (a,fp) then
      raise exception 'Original bill run conflicts' using errcode='23505';
    end if;
    return public.f21_generation_read_v1(a,existing.run_id);
  end if;
  checked := public.f21_generation_preview_v1(a,m,scope_input);
  if checked->>'review' is distinct from review then
    raise exception 'Bill run review changed' using errcode='PT412';
  end if;
  insert into academy.billing_generation_runs(actor,id,academy_id,period,review,fingerprint)
    values(subject,run_id,a,m,review,fp);
  for item in select value from jsonb_array_elements(checked->'items') loop
    insert into academy.billing_generation_items(actor,run_id,ordinal,player,link,snapshot,state,failure_code)
      values(subject,run_id,(item->>'ordinal')::integer,(item->>'player')::uuid,(item->>'link')::uuid,
        item,case when item->>'state'='ready' then 'ready' else 'blocked' end,item->>'code');
  end loop;
  insert into academy.billing_generation_operations(actor,id,academy_id,fingerprint,run_id)
    values(subject,op,a,fp,run_id);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
    values(subject,a,'billing.generation_frozen',op,
      jsonb_build_object('run',run_id,'period',m,'expected',jsonb_array_length(checked->'items')));
  return public.f21_generation_read_v1(a,run_id);
end $$;

create function public.f21_generation_process_v1(a uuid,run uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='2s' as $$
declare subject text; batch academy.billing_generation_runs; item record; snapshot jsonb;
        posted_day date; entry_id uuid; item_fp text; result jsonb; existing_bill uuid;
begin
  perform academy.g3_lock(a);
  subject := academy.i2_owner(a);
  select * into batch from academy.billing_generation_runs r
    where r.actor=subject and r.id=run and r.academy_id=a for update;
  if not found then raise exception 'Bill run unavailable' using errcode='42501'; end if;
  select (now() at time zone x.timezone)::date into posted_day from academy.academies x where x.id=a;
  for item in select * from academy.billing_generation_items i
      where i.actor=subject and i.run_id=run and i.state in ('ready','retryable') order by i.ordinal for update loop
    if not exists(select 1 from academy.billing_accounts b where b.link=item.link and b.academy_id=a
        and b.player=item.player and b.enabled)
      or not academy.f21_current_link(a,item.link,item.player)
      or not exists(select 1 from academy.players p where p.id=item.player and p.academy_id=a and p.archived_at is null) then
      update academy.billing_generation_items set state='retryable',failure_code='access_changed'
        where actor=subject and run_id=run and player=item.player;
      continue;
    end if;
    select e.id into existing_bill from academy.billing_entries e
      where e.academy_id=a and e.player=item.player and e.period=batch.period and e.kind='bill';
    if found then
      if exists(select 1 from academy.billing_entries e where e.id=existing_bill and e.generation_run=run) then
        update academy.billing_generation_items set state='issued',failure_code=null,bill_id=existing_bill
          where actor=subject and run_id=run and player=item.player;
      else
        update academy.billing_generation_items set state='blocked',failure_code='already_issued'
          where actor=subject and run_id=run and player=item.player;
      end if;
      continue;
    end if;
    snapshot := item.snapshot;
    if snapshot->>'state'<>'ready' or snapshot->>'plan' is null then
      update academy.billing_generation_items set state='blocked',failure_code=coalesce(snapshot->>'code','review_required')
        where actor=subject and run_id=run and player=item.player;
      continue;
    end if;
    entry_id := gen_random_uuid();
    item_fp := encode(extensions.digest(jsonb_build_array(a,item.player,item.link,batch.period,snapshot)::text,'sha256'),'hex');
    begin
      insert into academy.billing_entries(id,academy_id,player,link,kind,amount,posted_on,period,plan,
        covered_from,covered_to,due_on,generation_run)
      values(entry_id,a,item.player,item.link,'bill',(snapshot->>'amount')::bigint,posted_day,batch.period,
        (snapshot->>'plan')::uuid,(snapshot->>'start')::date,(snapshot->>'end')::date,
        (snapshot->>'due')::date,run);
      result := jsonb_build_object('id',entry_id,'action','issue');
      insert into academy.billing_operations(actor,id,academy_id,player,link,fingerprint,result)
        values(subject,item.item_operation,a,item.player,item.link,item_fp,result);
      insert into academy.audit_events(actor,academy_id,action,operation_id,details)
        values(subject,a,'billing.issue',item.item_operation,
          jsonb_build_object('id',entry_id,'player',item.player,'link',item.link,'generation_run',run));
      update academy.billing_generation_items set state='issued',failure_code=null,bill_id=entry_id
        where actor=subject and run_id=run and player=item.player;
    exception when unique_violation then
      update academy.billing_generation_items set state='blocked',failure_code='already_issued'
        where actor=subject and run_id=run and player=item.player;
    end;
  end loop;
  return public.f21_generation_read_v1(a,run);
end $$;

do $$
declare entry record;
begin
  for entry in select n.nspname,f.oid::regprocedure as signature from pg_proc f
    join pg_namespace n on n.oid=f.pronamespace where n.nspname='public' and f.proname like 'f21_generation_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated',entry.signature);
    execute format('grant execute on function %s to authenticated',entry.signature);
  end loop;
end $$;

do $$
declare definition text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(definition,'|i2_register_v1|')=0 then raise exception 'Unexpected prior signed gateway allowlist'; end if;
  execute replace(definition,'|i2_register_v1|',
    '|f21_generation_preview_v1|f21_generation_read_v1|f21_generation_start_v1|f21_generation_process_v1|i2_register_v1|');
end $$;
