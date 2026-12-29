-- Owner decision 2026-12-23 §4: Explicit per-child Guardian training/attendance and published progress
-- visibility grants, strictly separate from Payer / billing authority (academy.billing_accounts).

create or replace function public.g3_owner_list_v1(a uuid, player uuid, after_id uuid default null, inspect_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare s text;items jsonb;more boolean;r jsonb;begin
 perform academy.g3_lock(a);s:=academy.i2_owner(a);
 select jsonb_build_object('id',p.id,'display_name',p.display_name,'branch_name',b.name) into r from academy.players p join academy.branches b on b.id=p.branch_id where p.id=player and p.academy_id=a;
 if r is null then raise exception 'Access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]') into items from (
  select v.id,v.version,
   case when v.state='pending' and v.expires_at<=now() then 'expired' when l.state='ended' then 'ended' else v.state end state,
   case when inspect_id=v.id then v.recipient else left(v.recipient,1)||'***@'||split_part(v.recipient,'@',2) end recipient,
   v.delivery,v.expires_at,l.id link_id,
   case when l.id is not null and l.state='active' then coalesce(ta.enabled,false) else false end training_enabled,
   case when l.id is not null and l.state='active' then coalesce(da.enabled,false) else false end development_enabled
  from academy.guardian_invitations v
  left join academy.guardian_links l on l.invitation_id=v.id
  left join academy.guardian_training_access ta on ta.link_id=l.id
  left join academy.development_access da on da.link_id=l.id
  where v.academy_id=a and v.player_id=player and (after_id is null or v.id>after_id) and (inspect_id is null or v.id=inspect_id)
  order by v.id limit 26
 ) x;
 more:=jsonb_array_length(items)>25;if more then items:=items-25;end if;
 return jsonb_build_object('player',r,'items',items,'more',more);
end $$;

create function public.g3_set_visibility_v1(a uuid, op uuid, link uuid, training_enabled boolean, development_enabled boolean) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='3s' set lock_timeout='2s' as $$
declare
 s text;
 fp text;
 old academy.guardian_operations;
 l academy.guardian_links;
 r jsonb;
begin
 perform academy.g3_lock(a);
 s := academy.i2_owner(a);
 if op is null or link is null or training_enabled is null or development_enabled is null then
  raise exception 'Invalid visibility command' using errcode='22023';
 end if;
 fp := encode(extensions.digest(jsonb_build_array('set-visibility', a, link, training_enabled, development_enabled)::text, 'sha256'), 'hex');
 perform pg_advisory_xact_lock(hashtextextended('guardian-op:'||s||op::text, 0));
 select * into old from academy.guardian_operations where actor=s and id=op;
 if found then
  if old.academy_id<>a or old.fingerprint is distinct from fp then
   raise exception 'Operation conflict' using errcode='23505';
  end if;
  return old.result;
 end if;
 select * into l from academy.guardian_links where id=link and academy_id=a and state='active' for update;
 if not found then
  raise exception 'Access denied' using errcode='42501';
 end if;
 insert into academy.guardian_training_access(link_id, enabled) values(link, training_enabled)
  on conflict(link_id) do update set enabled=excluded.enabled;
 insert into academy.development_access(link_id, enabled) values(link, development_enabled)
  on conflict(link_id) do update set enabled=excluded.enabled;
 r := jsonb_build_object('link_id', link, 'training_enabled', training_enabled, 'development_enabled', development_enabled);
 insert into academy.guardian_operations(actor, id, academy_id, invitation_id, fingerprint, result)
  values(s, op, a, l.invitation_id, fp, r);
 insert into academy.audit_events(actor, academy_id, action, operation_id, details)
  values(s, a, 'guardian.visibility_update', op, r || jsonb_build_object('player_id', l.player_id));
 return r;
end $$;

revoke all on function public.g3_set_visibility_v1(uuid,uuid,uuid,boolean,boolean) from public,anon,authenticated;
grant execute on function public.g3_set_visibility_v1(uuid,uuid,uuid,boolean,boolean) to authenticated;

-- Register g3_set_visibility_v1 in academy.verified_subject() allowlist.
do $$
declare definition text;
begin
 select pg_get_functiondef('academy.verified_subject()'::regprocedure) into definition;
 if position('|g3_set_visibility_v1' in definition) = 0 then
  if position('|g3_owner_list_v1' in definition) = 0 then
   raise exception 'Expected g3_owner_list_v1 in verified_subject allowlist';
  end if;
  execute replace(definition, '|g3_owner_list_v1', '|g3_owner_list_v1|g3_set_visibility_v1');
 end if;
end $$;
