insert into academy.billing_catalog_plans(id,academy_id,name,kind,amount,created_by)
values ('a0000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Synthetic Monthly','monthly_plan',100000,'synthetic_r0');
insert into academy.player_subscriptions(id,academy_id,player_id,plan_id,payer_kind,starts_on,amount_minor,created_by) values
('a0000001-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000001','self','2026-11-01',100000,'synthetic_r0'),
('a0000002-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000001','self','2026-12-01',100000,'synthetic_r0');
insert into academy.player_direct_entries(academy_id,player_id,kind,amount_minor,reference,posted_on,created_by) values
('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','charge',100000,'SUB-a0000001','2026-11-01','synthetic_r0'),
('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','receipt',100000,'SYNTHETIC-RECEIPT','2026-11-02','synthetic_r0');
