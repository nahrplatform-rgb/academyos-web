-- A demo has one fixed fictional dataset. None of these records are inserted
-- into player, scheduling, family billing, identity or commercial ledgers.
create table academy.platform_demo_preview_snapshots (
  academy_id uuid primary key references academy.platform_demo_lifecycle(academy_id),
  dataset jsonb not null
);
alter table academy.platform_demo_preview_snapshots enable row level security;
revoke all on academy.platform_demo_preview_snapshots from public,anon,authenticated;

create function academy.x30_fictional_demo_dataset(seed_day date) returns jsonb
language sql immutable security invoker set search_path='' as $$
  with classes(id,en,ar,start_time) as (
    values (1,'Foundation group','مجموعة التأسيس','16:00'),
      (2,'Development group','مجموعة التطوير','17:00'),(3,'Youth group','مجموعة الناشئين','18:00')
  ), roster as (
    select i,6+(i-1)%11 as age, i%2=0 as female,
      (array['Omar','Mariam','Adam','Nour','Youssef','Salma','Ali','Hana','Karim','Lina'])[1+(i-1)%10] as en,
      (array['عمر','مريم','آدم','نور','يوسف','سلمى','علي','هنا','كريم','لينا'])[1+(i-1)%10] as ar
    from generate_series(1,20) i
  ), players as (
    select i as id, en||' · Demo '||i as en, ar||' · تجريبي '||i as ar, age,
      case when age<=9 then 1 when age<=12 then 2 else 3 end as group_id,
      case when i in (8,19) then 'inactive' else 'active' end as status,
      case when female then 'female' else 'male' end as gender from roster
  ), sessions as (
    select w*3+c.id as id,c.id as group_id,c.start_time,
      date_trunc('week',seed_day::timestamp)::date-14+w*7+(c.id-1)*2 as day
    from classes c cross join generate_series(0,1) as w
  ), attendance as (
    select p.id as player,s.id as session,
      case when (p.id+s.id)%7=0 then 'absent' when (p.id+s.id)%5=0 then 'late' else 'present' end as status
    from players p join sessions s on s.group_id=p.group_id
  ), staff(id,en,ar,role) as (
    values (1,'Mona · Demo','منى · تجريبي','owner'),(2,'Tarek · Demo','طارق · تجريبي','manager'),
      (3,'Dina · Demo','دينا · تجريبي','coach')
  )
  select jsonb_build_object(
    'branch',jsonb_build_object('en','Main branch','ar','الفرع الرئيسي'),
    'players',(select jsonb_agg(jsonb_build_object('id',id,'en',en,'ar',ar,'age',age,
      'group',group_id,'status',status,'gender',gender) order by id) from players),
    'classes',(select jsonb_agg(jsonb_build_object('id',id,'en',en,'ar',ar,'startTime',start_time)
      order by id) from classes),
    'sessions',(select jsonb_agg(jsonb_build_object('id',id,'group',group_id,'date',day,'startTime',start_time)
      order by id) from sessions),
    'attendance',(select jsonb_agg(to_jsonb(r) order by session,player) from attendance r),
    'staff',(select jsonb_agg(to_jsonb(r) order by id) from staff r),
    'invoices',(select jsonb_agg(jsonb_build_object('id',i,'date',seed_day-18+i*3,'amount',30000+i*5000,
      'state',case when i<=3 then 'paid' else 'due' end) order by i) from generate_series(1,5) i),
    'reports',(select jsonb_build_object('roster',(select count(*) from players),
      'present',count(*) filter(where status='present'),'absent',count(*) filter(where status='absent'),
      'late',count(*) filter(where status='late')) from attendance)
  );
$$;

insert into academy.platform_demo_preview_snapshots(academy_id,dataset)
select l.academy_id,academy.x30_fictional_demo_dataset((l.seeded_at at time zone a.timezone)::date)
from academy.platform_demo_lifecycle l join academy.academies a on a.id=l.academy_id
where a.account_type='demo' and l.deleted_at is null and l.converted_at is null;

insert into academy.platform_demo_seed_items(academy_id,data_type,quantity,label_en,label_ar)
select academy_id,'sessions',jsonb_array_length(dataset->'sessions'),'Scheduled sessions','جلسات مجدولة'
from academy.platform_demo_preview_snapshots on conflict(academy_id,data_type) do nothing;

create function academy.x30_manage_demo_preview() returns trigger
language plpgsql security invoker set search_path='' as $$
declare preview jsonb;
begin
  if tg_op='UPDATE' then
    delete from academy.platform_demo_preview_snapshots where academy_id=new.academy_id;
    return new;
  end if;
  select academy.x30_fictional_demo_dataset((new.seeded_at at time zone a.timezone)::date) into strict preview
  from academy.academies a where a.id=new.academy_id and a.account_type='demo';
  insert into academy.platform_demo_preview_snapshots(academy_id,dataset) values(new.academy_id,preview);
  insert into academy.platform_demo_seed_items(academy_id,data_type,quantity,label_en,label_ar)
  values(new.academy_id,'sessions',jsonb_array_length(preview->'sessions'),'Scheduled sessions','جلسات مجدولة');
  return new;
end $$;
create trigger platform_demo_seed_preview after insert on academy.platform_demo_lifecycle
  for each row execute function academy.x30_manage_demo_preview();
create trigger platform_demo_purge_preview after update of deleted_at on academy.platform_demo_lifecycle
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function academy.x30_manage_demo_preview();

create function academy.x30_demo_preview(a uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare preview jsonb;
begin
  perform academy.m1_platform();
  select s.dataset||jsonb_build_object('academyName',ac.name) into preview
  from academy.platform_demo_preview_snapshots s
  join academy.platform_demo_lifecycle l on l.academy_id=s.academy_id
  join academy.academies ac on ac.id=l.academy_id
  where l.academy_id=a and ac.account_type='demo' and l.held_at is null
    and l.deleted_at is null and l.converted_at is null;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  return preview;
end $$;

alter function public.x23_context_v1(uuid,text) set schema academy;
alter function academy.x23_context_v1(uuid,text) rename to x23_context_before_demo_preview;

create function public.x23_context_v1(a uuid,v text) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='8s' set lock_timeout='3s' as $$
begin
  if v='demo_preview' then return academy.x30_demo_preview(a); end if;
  return academy.x23_context_before_demo_preview(a,v);
end $$;

revoke all on function academy.x30_fictional_demo_dataset(date),academy.x30_manage_demo_preview(),
  academy.x30_demo_preview(uuid),academy.x23_context_before_demo_preview(uuid,text),
  public.x23_context_v1(uuid,text) from public,anon,authenticated;
grant execute on function public.x23_context_v1(uuid,text) to authenticated;
