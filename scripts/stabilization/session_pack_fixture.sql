-- Stable civil dates with live test-only attendance windows.
insert into academy.sports(id,academy_id,label_en,label_ar)
values ('10000000-0000-4000-8000-000000000025','10000000-0000-4000-8000-000000000001','Synthetic sport','رياضة');
insert into academy.training_programs(
  id,academy_id,branch_id,sport_id,context_version,timezone,definition,starts_on,ends_on,
  expected_count,window_count,review_root,prepared_root,created_by
) values(
  '10000000-0000-4000-8000-000000000026','10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000025',
  1,'Africa/Cairo','{"name":"Synthetic pack program"}','2026-11-01','2026-12-31',
  5,1,repeat('a',64),repeat('a',64),'synthetic_r1'
);
insert into academy.training_dates(program_id,academy_id,local_date,scheduled_date,starts_local,ends_local,starts_at,ends_at)
select '10000000-0000-4000-8000-000000000026','10000000-0000-4000-8000-000000000001',d,d,
  '09:00','10:00',now()-interval '10 minutes',now()+interval '30 minutes'
from unnest(array['2026-11-01','2026-12-26','2026-12-27','2026-12-28','2026-12-29']::date[]) d;

insert into academy.date_plans(academy_id,program_id,local_date,branch_id,capacity,roster_count,starts_at,ends_at)
select academy_id,program_id,local_date,'10000000-0000-4000-8000-000000000002',10,2,starts_at,ends_at
from academy.training_dates where program_id='10000000-0000-4000-8000-000000000026';

insert into academy.publication_jobs(id,academy_id,program_id,actor,kind,first_date,last_date,weekdays,state)
values('10000000-0000-4000-8000-000000000027','10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000026','synthetic_r1','publish','2026-11-01','2026-12-31','{0,1,2,3,4,5,6}','committed');

insert into academy.publication_events(academy_id,program_id,day,job_id,published,plan_version,branch_id,capacity,roster_count,starts_at,ends_at,projection)
select academy_id,program_id,local_date,'10000000-0000-4000-8000-000000000027',true,version,branch_id,
  capacity,roster_count,starts_at,ends_at,jsonb_build_object('timezone','Africa/Cairo','scheduled_day',local_date)
from academy.date_plans where program_id='10000000-0000-4000-8000-000000000026';

insert into academy.publication_rosters(event_id,player_id,name)
select e.id,p.id,p.display_name from academy.publication_events e join academy.players p on p.academy_id=e.academy_id
where e.program_id='10000000-0000-4000-8000-000000000026';

insert into academy.publication_heads(academy_id,program_id,day,event_id)
select academy_id,program_id,day,id from academy.publication_events
where program_id='10000000-0000-4000-8000-000000000026';

-- Different program, same academy and roster.
insert into academy.training_programs(
  id,academy_id,branch_id,sport_id,context_version,timezone,definition,starts_on,ends_on,
  expected_count,window_count,review_root,prepared_root,created_by
) values(
  '10000000-0000-4000-8000-000000000036','10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000025',
  1,'Africa/Cairo','{"name":"Second pack program"}','2026-11-01','2026-12-31',
  1,1,repeat('a',64),repeat('a',64),'synthetic_r1'
);
insert into academy.training_dates(program_id,academy_id,local_date,scheduled_date,starts_local,ends_local,starts_at,ends_at)
select '10000000-0000-4000-8000-000000000036','10000000-0000-4000-8000-000000000001',d,d,
  '09:00','10:00',now()-interval '10 minutes',now()+interval '30 minutes'
from unnest(array['2026-12-30']::date[]) d;

insert into academy.date_plans(academy_id,program_id,local_date,branch_id,capacity,roster_count,starts_at,ends_at)
select academy_id,program_id,local_date,'10000000-0000-4000-8000-000000000002',10,2,starts_at,ends_at
from academy.training_dates where program_id='10000000-0000-4000-8000-000000000036';

insert into academy.publication_jobs(id,academy_id,program_id,actor,kind,first_date,last_date,weekdays,state)
values('10000000-0000-4000-8000-000000000037','10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000036','synthetic_r1','publish','2026-11-01','2026-12-31','{0,1,2,3,4,5,6}','committed');

insert into academy.publication_events(academy_id,program_id,day,job_id,published,plan_version,branch_id,capacity,roster_count,starts_at,ends_at,projection)
select academy_id,program_id,local_date,'10000000-0000-4000-8000-000000000037',true,version,branch_id,
  capacity,roster_count,starts_at,ends_at,jsonb_build_object('timezone','Africa/Cairo','scheduled_day',local_date)
from academy.date_plans where program_id='10000000-0000-4000-8000-000000000036';

insert into academy.publication_rosters(event_id,player_id,name)
select e.id,p.id,p.display_name from academy.publication_events e join academy.players p on p.academy_id=e.academy_id
where e.program_id='10000000-0000-4000-8000-000000000036';

insert into academy.publication_heads(academy_id,program_id,day,event_id)
select academy_id,program_id,day,id from academy.publication_events
where program_id='10000000-0000-4000-8000-000000000036';

insert into academy.player_subscriptions(id,academy_id,player_id,payer_kind,status,starts_on,ends_on,sessions_total,sessions_used,amount_minor,created_by,auto_renew)
values
-- Earlier frozen, expired by date, and future packs must not preempt an eligible pack.
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','self','frozen','2026-10-01','2026-12-31',10,0,100000,'synthetic_r1',false),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','self','active','2026-11-02','2026-11-30',10,0,100000,'synthetic_r1',false),
('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','self','active','2026-12-01',null,10,0,100000,'synthetic_r1',false),
('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','self','active','2026-12-20',null,10,0,100000,'synthetic_r1',false),
('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','self','active','2027-01-01',null,10,0,100000,'synthetic_r1',false),
('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','guardian','active','2026-12-01',null,10,0,100000,'synthetic_r1',false);
