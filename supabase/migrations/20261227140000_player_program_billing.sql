-- Opt-in program pricing. Never reinterpret an existing catalog price or bill.
alter table academy.player_direct_entries add column program_subscription uuid unique references academy.player_subscriptions(id);
alter table academy.billing_catalog_plans add column program_policy jsonb;
alter table academy.player_subscriptions add column program_quote jsonb, add column program_close jsonb;
create index program_term_history on academy.player_subscriptions(academy_id, player_id, starts_on)
  where program_quote is not null;

create function academy.program_due(s academy.player_subscriptions) returns bigint
language sql stable set search_path='' as $$
 select case when s.payer_kind='guardian' then coalesce((
   select academy.f21_due(e.link,e.id) from academy.billing_entries e
   where e.academy_id=s.academy_id and e.player=s.player_id and e.link=s.guardian_link_id
     and e.kind='bill' and e.period is not null and e.plan=(s.program_quote->>'term')::uuid
 ),s.amount_minor) else least(s.amount_minor,greatest(0,(
   -- Allocate confirmed receipts oldest charge first. A future renewal cannot lock a paid month.
   select sum(case when d.kind='charge' then
        case when (d.created_at,d.id)<=(current_charge.created_at,current_charge.id) then d.amount_minor else 0 end
      when d.kind='refund' then d.amount_minor else -d.amount_minor end)
   from academy.player_direct_entries d join academy.player_direct_entries current_charge
     on current_charge.program_subscription=s.id
   where d.academy_id=s.academy_id and d.player_id=s.player_id
 ))) end
$$;

-- A new present mark requires a paid period for players using this program.
-- Absences and existing historical marks are retained.
create function academy.program_checkin() returns trigger language plpgsql security definer set search_path='' as $$
declare membership academy.player_subscriptions;
begin
 if new.status<>'present' then return new; end if;
 if tg_op='UPDATE' and old.status='present' then return new; end if;
 select * into membership from academy.player_subscriptions ps
 where ps.academy_id=new.academy_id and ps.player_id=new.player_id
 and ps.program_quote->>'program'=new.program_id::text
 and date_trunc('month',ps.starts_on)::date<=new.day order by ps.starts_on desc limit 1;
 if found and (membership.starts_on>new.day or membership.ends_on<new.day or membership.status<>'active' or academy.program_due(membership)>0)
 then raise exception 'Training on hold' using errcode='PB001'; end if;
 return new;
end $$;
create trigger player_program_checkin before insert or update on academy.attendance_marks
 for each row execute function academy.program_checkin();

-- Prevent legacy assignment, bulk renewal and change-plan commands bypassing a quote.
create function academy.program_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.program_quote is not null and
  (new.plan_id is distinct from old.plan_id or new.starts_on<>old.starts_on or new.ends_on is distinct from old.ends_on
   or new.auto_renew or new.amount_minor<>old.amount_minor) then
  raise exception 'Preview a new month' using errcode='22023';
 end if;
 if new.program_quote is null and exists(select from academy.billing_catalog_plans where id=new.plan_id and program_policy is not null)
 then raise exception 'Program quote required' using errcode='22023'; end if;
 return new;
end $$;
create trigger protect_program_term before insert or update on academy.player_subscriptions
 for each row execute function academy.program_guard();

create function public.b21_program_v1(a uuid, act text, body jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='5s' as $$
declare
 membership academy.player_subscriptions; marked int; actor_id text; op_id uuid:=(body->>'op')::uuid; previous academy.subscription_operations;
 player uuid:=(body->>'player')::uuid; plan academy.billing_catalog_plans; policy jsonb;
 program uuid; first_day date:=(body->>'start')::date; month_day date:=date_trunc('month',first_day)::date;
 last_day date:=(month_day+interval '1 month - 1 day')::date;
 dates date[]; n int; included int; extra int; attended int; monthly bigint; base bigint; supplement bigint;
 quote jsonb; result jsonb; payer text:=body->>'payer'; guardian uuid; term uuid; sub_id uuid:=gen_random_uuid();
begin
 perform academy.g3_lock(a);
 actor_id:=academy.i2_owner(a);
 if act is null or act not in ('save','preview','issue','review_extras','close_extras') or (act not in ('preview','review_extras') and op_id is null)
 then raise exception 'Invalid action' using errcode='22023'; end if;
 if act not in ('preview','review_extras') then
  select * into previous from academy.subscription_operations where academy_id=a and actor=actor_id and operation=op_id;
  if found then
   if previous.intent<>jsonb_build_array(act,body) then raise exception 'Changed request' using errcode='40001'; end if;
   return previous.result;
  end if;
 end if;
 if act in ('review_extras','close_extras') then
  select * into membership from academy.player_subscriptions ps
    where ps.academy_id=a and ps.id=(body->>'subscription')::uuid and ps.program_close is null
      and ps.program_quote#>>'{policy,basis}'='attended' for update;
  if not found then raise exception 'Month unavailable' using errcode='22023'; end if;
  policy:=membership.program_quote->'policy';
  program:=(membership.program_quote->>'program')::uuid;
  player:=membership.player_id;
  select count(*),count(*) filter(where m.status='present') into marked,attended
    from academy.publication_heads h join academy.publication_events e on e.id=h.event_id and e.published
    join academy.publication_rosters r on r.event_id=e.id and r.player_id=player
    join academy.attendance_marks m on m.event_id=e.id and m.player_id=r.player_id
    where h.academy_id=a and h.program_id=program and h.day between membership.starts_on and membership.ends_on
      and (membership.program_quote->'dates') ? h.day::text;
  if marked<>jsonb_array_length(membership.program_quote->'dates') then
    raise exception 'Incomplete attendance' using errcode='PT412';
  end if;
  included:=(policy->>'included')::int;
  monthly:=(membership.program_quote->>'monthly')::bigint;
  extra:=greatest(0,attended-included);
  supplement:=round(extra*coalesce(nullif((policy->>'rate')::numeric,0),monthly::numeric/included));
  result:=jsonb_build_object('subscription',membership.id,'attended',attended,'extra',extra,'supplement',supplement);
  if act='review_extras' then return result; end if;
  if body->'quote' is distinct from result then raise exception 'Attendance changed' using errcode='PT412'; end if;
  if supplement>0 then
   if membership.payer_kind='guardian' then
    guardian:=membership.guardian_link_id;
    if not exists(select from academy.billing_accounts ba where ba.link=guardian and ba.enabled
      and ba.player=membership.player_id and ba.academy_id=a and academy.f21_current_link(a,guardian,ba.player))
    then raise exception 'Guardian unavailable' using errcode='42501'; end if;
    -- One base bill per month. Post a separate dated supplement, preserving the paid base.
    insert into academy.billing_entries(academy_id,player,link,kind,amount,posted_on,plan,covered_from,covered_to,due_on,detail)
      values(a,player,guardian,'bill',supplement,current_date,(membership.program_quote->>'term')::uuid,
        membership.starts_on,membership.ends_on,current_date,'Extra sessions · '||extra);
   else
    insert into academy.player_direct_entries(academy_id,player_id,kind,amount_minor,method,reference,note,posted_on,due_on,created_by)
      values(a,player,'charge',supplement,'ledger','EXTRA-'||left(membership.id::text,8),'Extra sessions · '||extra,current_date,current_date,actor_id);
   end if;
  end if;
  update academy.player_subscriptions set program_close=result where id=membership.id;
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
   values(actor_id,a,'billing.program_extras',op_id,result);
 elsif act='save' then
  policy:=body->'policy';
  if not coalesce(policy->>'basis' in ('scheduled','flat','attended')
    and policy->>'first' in ('days','sessions')
    and (policy->>'included')::integer between 1 and 500
    and (policy->>'rate')::bigint between 0 and 1000000000
    and ((policy->>'effective' is null and policy->>'next' is null) or
      (extract(day from (policy->>'effective')::date)=1 and (policy->>'next')::bigint between 1 and 1000000000)),false)
  then raise exception 'Invalid pricing' using errcode='22023'; end if;
  result:=public.b21_save_plan_v1(a,op_id,null,body->>'name','monthly_plan',(body->>'amount')::bigint,null,'',true);
  update academy.billing_catalog_plans set program_policy=policy where id=(result->>'id')::uuid and academy_id=a;
 else
  select * into plan from academy.billing_catalog_plans where id=(body->>'plan')::uuid
    and academy_id=a and active and kind='monthly_plan';
  policy:=plan.program_policy;
  program:=(body->>'program')::uuid;
  if policy is null or payer is null or payer not in ('guardian','self') or first_day is null
   or not exists(select from academy.players where id=player and academy_id=a and archived_at is null
    and (payer='guardian' or self_pay_enabled))
  then raise exception 'Player or plan unavailable' using errcode='22023'; end if;
  if payer='guardian' then
   select case when count(*)=1 then (array_agg(ba.link))[1] end into guardian
   from academy.billing_accounts ba where ba.academy_id=a and ba.player=(body->>'player')::uuid and ba.enabled
    and academy.f21_current_link(a,ba.link,ba.player);
   if guardian is null then raise exception 'One authorized guardian required' using errcode='PT412'; end if;
  end if;
  if exists(select from academy.billing_entries entry where entry.academy_id=a
    and entry.player=(body->>'player')::uuid and entry.period=month_day and entry.kind='bill')
  then raise exception 'Already billed' using errcode='23505'; end if;
  if exists(select from academy.player_subscriptions ps join academy.billing_catalog_plans bp on bp.id=ps.plan_id
    where ps.academy_id=a and ps.player_id=player and bp.kind='monthly_plan' and ps.status in ('active','frozen')
    and ps.starts_on<=last_day and coalesce(ps.ends_on,'infinity')>=month_day)
  then raise exception 'Month already covered' using errcode='23505'; end if;
  select array_agg(h.day order by h.day) into dates
   from academy.publication_heads h join academy.publication_events e on e.id=h.event_id and e.published
   join academy.publication_rosters r on r.event_id=h.event_id and r.player_id=player
   where h.academy_id=a and h.program_id=program and h.day between first_day and last_day;
  n:=coalesce(cardinality(dates),0);
  if n=0 then raise exception 'No published sessions' using errcode='22023'; end if;
  monthly:=case when month_day>=(policy->>'effective')::date then (policy->>'next')::bigint else plan.amount end;
  included:=(policy->>'included')::int;
  base:=case when first_day=month_day then monthly
    when policy->>'first'='days' then round(monthly::numeric*(last_day-first_day+1)/(last_day-month_day+1))
    when policy->>'basis'='flat' then round(monthly::numeric*n / (select count(*)
      from academy.publication_heads h join academy.publication_events e on e.id=h.event_id and e.published
      where h.academy_id=a and h.program_id=program and h.day between month_day and last_day))
    else round(monthly::numeric*least(n,included)/included) end;
  extra:=greatest(0,(case policy->>'basis' when 'scheduled' then n else 0 end)-included);
  supplement:=round(extra*coalesce(nullif((policy->>'rate')::numeric,0),monthly::numeric/included));
  if base+supplement not between 1 and 1000000000 then raise exception 'Price outside range' using errcode='22023'; end if;
  quote:=jsonb_build_object('dates',dates,'monthly',monthly,'program',program,'player',player,'guardian',guardian,'payer',payer,
    'start',first_day,'end',last_day,'plan',plan.id,'base',base,'extra',extra,'supplement',supplement,
    'total',base+supplement,'policy',policy);
  if act='preview' then return quote; end if;
  if body->'quote' is distinct from quote then raise exception 'Review changed' using errcode='PT412'; end if;
  if payer='guardian' then
   result:=public.f21_command_v1(a,player,guardian,gen_random_uuid(),'assign',
    jsonb_build_object('start',first_day,'end',last_day,'amount',base+supplement));
   term:=(result->>'id')::uuid;
  end if;
  insert into academy.player_subscriptions(id,academy_id,player_id,plan_id,payer_kind,guardian_link_id,status,
   starts_on,ends_on,amount_minor,auto_renew,created_by,program_quote)
   values(sub_id,a,player,plan.id,payer,guardian,'active',first_day,last_day,base+supplement,false,actor_id,
   quote||jsonb_build_object('term',term));
  if payer='guardian' then
   result:=public.f21_command_v1(a,player,guardian,gen_random_uuid(),'issue',
    jsonb_build_object('month',month_day,'review',academy.f21_review(a,player,guardian,month_day)->'review'));
  else
   insert into academy.player_direct_entries(academy_id,player_id,kind,amount_minor,method,reference,note,posted_on,due_on,created_by,program_subscription)
   values(a,player,'charge',base+supplement,'ledger','SUB-'||left(sub_id::text,8),plan.name,first_day,first_day,actor_id,sub_id);
  end if;
  result:=jsonb_build_object('subscription',sub_id,'quote',quote);
  insert into academy.audit_events(actor,academy_id,action,operation_id,details)
   values(actor_id,a,'billing.subscription_assigned',op_id,result);
 end if;
 insert into academy.subscription_operations values(a,actor_id,op_id,jsonb_build_array(act,body),result);
 return result;
end $$;
revoke all on function academy.program_due(academy.player_subscriptions),academy.program_guard(),academy.program_checkin(),
 public.b21_program_v1(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.b21_program_v1(uuid,text,jsonb) to authenticated;

-- Keep existing signed access checks. Program quotes already include first-month proration.
do $$
declare def text;
begin
 def:=pg_get_functiondef('academy.f21_review(uuid,uuid,uuid,date)'::regprocedure);
 if strpos(def,'if charge < 1')=0 then raise exception 'Unexpected family calculation'; end if;
 execute replace(def,'if charge < 1', $patch$
  select coalesce((select ps.amount_minor from academy.player_subscriptions ps
    where ps.academy_id=a and ps.player_id=p and ps.guardian_link_id=l
      and ps.program_quote->>'term'=terms.id::text),charge) into charge;
  if charge < 1$patch$);
 def:=pg_get_functiondef('public.b21_desk_context_v1(uuid)'::regprocedure);
 if strpos(def,'ps.frozen_from, ps.frozen_to')=0 or strpos(def,'session_count, description, active')=0 or strpos(def,'''plans'', plans_json')=0 then raise exception 'Unexpected desk context'; end if;
 def:=replace(def,'ps.ends_on <= current_date + 7','ps.ends_on <= current_date + 7 and ps.program_quote is null');
 def:=replace(def,'session_count, description, active','session_count, program_policy, description, active');
 def:=replace(def,'ps.frozen_from, ps.frozen_to','ps.program_quote, ps.program_close, case when ps.program_quote is not null then academy.program_due(ps) end program_due, ps.frozen_from, ps.frozen_to');
 execute replace(def,'''plans'', plans_json',$patch$'academy_today', (select (now() at time zone coalesce(ac.timezone,'UTC'))::date from academy.academies ac where ac.id=a),
   'programs', (select coalesce(jsonb_agg(jsonb_build_object('id',tp.id,'name',tp.definition->>'name') order by tp.definition->>'name'),'[]')
   from academy.training_programs tp where tp.academy_id=a and exists(select from academy.publication_heads h where h.program_id=tp.id)),
   'plans', plans_json$patch$);
 def:=pg_get_functiondef('academy.verified_subject()'::regprocedure);
 if strpos(def,'|b21_save_plan_v1|')=0 then raise exception 'Missing billing gateway'; end if;
 execute replace(def,'|b21_save_plan_v1|','|b21_save_plan_v1|b21_program_v1|');
end $$;

-- A program month already covers this occurrence. Never consume a second pack.
do $$
declare def text:=pg_get_functiondef('academy.b21_on_attendance_present()'::regprocedure);
begin
 if strpos(def,'and s.sessions_total is not null')=0 then raise exception 'Missing pack lifecycle'; end if;
 execute replace(def,'and s.sessions_total is not null',$patch$
   and not exists(select from academy.player_subscriptions payment
     where payment.academy_id=new.academy_id and payment.player_id=new.player_id
     and payment.program_quote->>'program'=new.program_id::text and new.day between payment.starts_on and payment.ends_on)
   and s.sessions_total is not null$patch$);
end $$;

-- A confirmed proof can settle a single unambiguous program bill. Never guess
-- across multiple outstanding bills or use a pending/rejected transfer.
create function academy.program_proof_allocation() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid; due bigint;
begin
 if new.status='approved' and old.status='pending' and new.posted_entry_id is not null and new.payer_kind='guardian' then
  select case when count(*)=1 then (array_agg(e.id))[1] end into target
   from academy.billing_entries e where e.link=new.guardian_link_id and e.academy_id=new.academy_id
    and e.player=new.player_id and e.kind='bill' and academy.f21_due(e.link,e.id)>0;
  if exists(select from academy.billing_entries e join academy.player_subscriptions ps
    on ps.program_quote->>'term'=e.plan::text and ps.academy_id=e.academy_id and ps.player_id=e.player
    where e.id=target) then
    due:=academy.f21_due(new.guardian_link_id,target);
    insert into academy.billing_entries(academy_id,player,link,kind,amount,posted_on,bill,source)
      values(new.academy_id,new.player_id,new.guardian_link_id,'allocation',least(new.amount_minor,due),
       current_date,target,new.posted_entry_id);
  end if;
 end if;
 return new;
end $$;
revoke all on function academy.program_proof_allocation() from public,anon,authenticated;
create trigger program_proof after update of status on academy.family_payment_proofs
 for each row execute function academy.program_proof_allocation();
