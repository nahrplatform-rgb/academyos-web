set academy.operator_subject='synthetic_r0';
insert into academy.academies(id,name) values ('10000000-0000-4000-8000-000000000001','Synthetic R0 Academy');
insert into academy.branches(id,academy_id,name) values ('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Synthetic R0 Branch');
insert into academy.players(id,academy_id,branch_id,display_name,normalized_name) values
('10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Synthetic Family Player','synthetic family player'),
('10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Synthetic Direct Player','synthetic direct player');
insert into academy.identities(id,clerk_subject) values ('10000000-0000-4000-8000-000000000005','user_synthetic_r0_guardian');
insert into academy.memberships(id,academy_id,identity_id,role,status) values ('10000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','guardian','active');
insert into academy.guardian_people(id,academy_id,identity_id,membership_id) values ('10000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000006');
insert into academy.guardian_invitations(id,academy_id,player_id,recipient,approved_by,token_hash,state) values ('10000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','test@example.invalid','synthetic_r0',repeat('a',64),'accepted');
insert into academy.guardian_links(id,invitation_id,academy_id,guardian_id,player_id) values ('10000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000003');
insert into academy.billing_accounts(link,academy_id,player,enabled) values ('10000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',true);
insert into academy.billing_entries(id,academy_id,player,link,kind,amount,posted_on,period,bill,source,method) values
('10000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000009','bill',100000,'2026-11-01','2026-11-01',null,null,null),
('10000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000009','receipt',100000,'2026-11-02',null,null,null,'cash'),
('10000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000009','allocation',100000,'2026-11-02',null,'10000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000011',null);
update academy.academies set setup_complete=true where id='10000000-0000-4000-8000-000000000001';
insert into academy.initial_setup(academy_id,branch_id) values ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
insert into academy.identities(id,clerk_subject) values ('10000000-0000-4000-8000-000000000013','user_synthetic_r0_owner');
insert into academy.memberships(academy_id,identity_id,role,status) values ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000013','owner','active');
insert into academy.m1_secrets(purpose,secret) values ('onboarding',repeat('a',64));
insert into academy.academies(id,name,setup_complete) values ('10000000-0000-4000-8000-000000000021','Isolated synthetic academy',true);
insert into academy.branches(id,academy_id,name) values ('10000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000021','Synthetic isolated branch');
insert into academy.initial_setup(academy_id,branch_id) values ('10000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000022');
insert into academy.memberships(academy_id,identity_id,role,status) values ('10000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000013','owner','active');
