-- Owner decision 2026-12-23 §3: S23 read-only derived Calendar operational exception indicators
-- Adds an additive, read-only `missing_register` boolean to Owner calendar items when a published
-- non-cancelled session has started and at least one rostered player has no attendance mark yet.
-- Draft/unpublished status is already derived directly from `state <> 'cancelled' and not published`.
-- Strictly read-only: never mutates attendance or trainer compensation.

create or replace function academy.x15_calendar(a uuid,actor text,link uuid,first_date date,last_date date,after_at timestamptz,after_id uuid,after_day date)returns jsonb
language plpgsql security invoker set search_path=''as $$
declare ctx jsonb;items jsonb:='[]';item jsonb;q record;total bigint;more boolean:=false;cursor jsonb:=null;candidates jsonb;valid_cursor boolean;miss_reg boolean;begin
 ctx:=academy.x15_context(a,actor,link);
 if coalesce((ctx->>'setup_required')::boolean,false)then raise exception 'Setup required'using errcode='PT428';end if;
 if actor='guardian'then perform academy.b11_player(a,link);end if;
 if first_date is null or last_date is null or not isfinite(first_date)or not isfinite(last_date)or first_date<'0001-01-01'::date or last_date>'9999-12-31'::date or last_date<first_date or last_date-first_date>41
 or (after_at is null)<>(after_id is null)or(after_id is null)<>(after_day is null)or(after_at is not null and not isfinite(after_at))then raise exception 'Invalid period/cursor'using errcode='22023';end if;
 with scoped as materialized(select *from academy.x15_rows(a,actor,ctx,first_date,last_date)),
 page as(select *from scoped r where after_at is null or(r.starts_at,r.program,r.day)>(after_at,after_id,after_day)order by r.starts_at,r.program,r.day limit 51)
 select(select count(*)from scoped),coalesce((select jsonb_agg(to_jsonb(r)order by r.starts_at,r.program,r.day)from page r),'[]'),
 after_at is null or exists(select 1 from scoped r where(r.starts_at,r.program,r.day)=(after_at,after_id,after_day))
 into total,candidates,valid_cursor;
 if not valid_cursor then raise exception 'Invalid current cursor'using errcode='22023';end if;
 for q in select *from jsonb_to_recordset(candidates)as r(id uuid,program uuid,day date,scheduled date,starts_at timestamptz,ends_at timestamptz,title text,branch text,sport text,sport_ar text,timezone text,state text,published boolean,capacity integer,roster_count integer)order by r.starts_at,r.program,r.day loop
  miss_reg := false;
  if actor='owner' and q.published and q.state<>'cancelled' and q.starts_at<=clock_timestamp() then
   select exists(
    select 1 from academy.publication_rosters ro
    where ro.event_id=q.id
    and not exists(
     select 1 from academy.attendance_marks m
     where m.academy_id=a and m.program_id=q.program and m.day=q.day and m.player_id=ro.player_id
    )
   ) into miss_reg;
  end if;
  item:=jsonb_build_object('id',q.id,'program',q.program,'day',q.day,'date',q.scheduled,'starts_at',q.starts_at,'ends_at',q.ends_at,'title',q.title,'branch',q.branch,'sport',q.sport,'sport_ar',q.sport_ar,'timezone',q.timezone,'state',q.state,'published',q.published,
   'capacity',case when actor='guardian'then null else q.capacity end,'roster_count',case when actor='guardian'then null else q.roster_count end,
   'cursor',jsonb_build_object('at',q.starts_at,'id',q.program,'day',q.day,'from',first_date,'to',last_date))
   || case when actor='owner' then jsonb_build_object('missing_register', miss_reg) else '{}'::jsonb end;
  if jsonb_array_length(items)>=50 or octet_length((items||jsonb_build_array(item))::text)>26000 then more:=true;exit;end if;
  items:=items||jsonb_build_array(item);cursor:=item->'cursor';
 end loop;
 if more and jsonb_array_length(items)=0 then raise exception 'Projection too large'using errcode='54000';end if;
 return jsonb_build_object('context',ctx,'as_of',clock_timestamp(),'from',first_date,'to',last_date,'total',total,'items',items,'more',more,'next',case when more then cursor else null end);
end$$;
