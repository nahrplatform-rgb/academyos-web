-- Owner Scheduling Studio only. Reuses existing authority, cursor, and byte bounds.
-- The independently revisioned prepared Calendar fields are unchanged.
create or replace function academy.x15_calendar(a uuid,actor text,link uuid,first_date date,last_date date,after_at timestamptz,after_id uuid,after_day date)returns jsonb
language plpgsql security invoker set search_path=''as $$
declare ctx jsonb;items jsonb:='[]';item jsonb;q record;total bigint;more boolean:=false;cursor jsonb:=null;candidates jsonb;valid_cursor boolean;begin
 ctx:=academy.x15_context(a,actor,link);
 if coalesce((ctx->>'setup_required')::boolean,false)then raise exception 'Setup required'using errcode='PT428';end if;
 if actor='guardian'then perform academy.b11_player(a,link);end if;
 if first_date is null or last_date is null or not isfinite(first_date)or not isfinite(last_date)or first_date<'0001-01-01'::date or last_date>'9999-12-31'::date or last_date<first_date or last_date-first_date>41
 or (after_at is null)<>(after_id is null)or(after_id is null)<>(after_day is null)or(after_at is not null and not isfinite(after_at))then raise exception 'Invalid period/cursor'using errcode='22023';end if;
 -- One materialized read snapshot supplies the total, cursor validation and page.
 -- Concurrent program completion cannot make an independently counted page look complete.
 with scoped as materialized(select *from academy.x15_rows(a,actor,ctx,first_date,last_date)),
 page as(select *from scoped r where after_at is null or(r.starts_at,r.program,r.day)>(after_at,after_id,after_day)order by r.starts_at,r.program,r.day limit 51),
 -- Same authorized page snapshot. Published occurrences use the current
 -- publication; drafts use the exact day plan. No player rows leave this read.
 decorated as (
  select r.*,
   case when actor='owner' and first_date<>last_date then (select jsonb_build_object('id',t.id,'name',t.display_name)
    from academy.trainer_people t where t.academy_id=a and t.id=case when e.id is not null then e.trainer_id else dp.trainer_id end) end as trainer,
   case when actor='owner' and e.id is not null and r.state<>'cancelled' then (
    select jsonb_build_object('count',count(*),'marked',count(m.player_id),
      'needs_marks',count(m.player_id)<count(*) and r.starts_at<=statement_timestamp()
        and r.ends_at+interval '24 hours'>=statement_timestamp())
    from academy.publication_rosters ro
    left join academy.attendance_marks m on m.academy_id=a and m.program_id=r.program and m.day=r.day and m.player_id=ro.player_id
    where ro.event_id=e.id
   ) end as register
  from page r
  left join academy.date_plans dp on actor='owner' and first_date<>last_date and dp.academy_id=a and dp.program_id=r.program and dp.local_date=r.day
  left join academy.publication_events e on actor='owner' and first_date<>last_date and e.academy_id=a and e.id=r.id
    and e.program_id=r.program and e.day=r.day and e.published and e.starts_at=r.starts_at and e.ends_at=r.ends_at
 )
 select(select count(*)from scoped),coalesce((select jsonb_agg(to_jsonb(r)order by r.starts_at,r.program,r.day)from decorated r),'[]'),
 after_at is null or exists(select 1 from scoped r where(r.starts_at,r.program,r.day)=(after_at,after_id,after_day))
 into total,candidates,valid_cursor;
 if not valid_cursor then raise exception 'Invalid current cursor'using errcode='22023';end if;
 for q in select *from jsonb_to_recordset(candidates)as r(id uuid,program uuid,day date,scheduled date,starts_at timestamptz,ends_at timestamptz,title text,branch text,sport text,sport_ar text,timezone text,state text,published boolean,capacity integer,roster_count integer,trainer jsonb,register jsonb)order by r.starts_at,r.program,r.day loop
  item:=jsonb_build_object('id',q.id,'program',q.program,'day',q.day,'date',q.scheduled,'starts_at',q.starts_at,'ends_at',q.ends_at,'title',q.title,'branch',q.branch,'sport',q.sport,'sport_ar',q.sport_ar,'timezone',q.timezone,'state',q.state,'published',q.published,
   'capacity',case when actor='guardian'then null else q.capacity end,'roster_count',case when actor='guardian'then null else q.roster_count end,
   'cursor',jsonb_build_object('at',q.starts_at,'id',q.program,'day',q.day,'from',first_date,'to',last_date));
  if actor='owner' and first_date<>last_date then item:=item||jsonb_build_object('trainer',q.trainer,'register',q.register);end if;
  if jsonb_array_length(items)>=50 or octet_length((items||jsonb_build_array(item))::text)>26000 then more:=true;exit;end if;
  items:=items||jsonb_build_array(item);cursor:=item->'cursor';
 end loop;
 if more and jsonb_array_length(items)=0 then raise exception 'Projection too large'using errcode='54000';end if;
 return jsonb_build_object('context',ctx,'as_of',clock_timestamp(),'from',first_date,'to',last_date,'total',total,'items',items,'more',more,'next',case when more then cursor else null end);
end$$;
