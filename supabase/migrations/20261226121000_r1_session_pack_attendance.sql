-- A pack can be renewed or changed in place. Keep corrections attached to the
-- original cycle so old attendance cannot change a renewed balance.
alter table academy.player_subscriptions
  add column pack_cycle bigint not null default 1 check(pack_cycle>0);

create function academy.b21_advance_pack_cycle() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.pack_cycle := old.pack_cycle+1;
  return new;
end $$;

create trigger b21_advance_pack_cycle
before update of starts_on, plan_id, sessions_total on academy.player_subscriptions
for each row execute function academy.b21_advance_pack_cycle();

create table academy.session_pack_attendance_history (
  academy_id uuid not null,
  program_id uuid not null,
  day date not null,
  event_id uuid not null,
  player_id uuid not null,
  attendance_version bigint not null check(attendance_version>0),
  mark_status text not null check(mark_status in ('present','absent')),
  subscription_id uuid references academy.player_subscriptions(id),
  pack_cycle bigint check(pack_cycle>0),
  outcome text not null check(outcome in ('consumed','reversed','no_pack','prior_untracked','cycle_closed')),
  sessions_used_after integer check(sessions_used_after>=0),
  recorded_at timestamptz not null default clock_timestamp(),
  primary key(event_id,player_id,attendance_version),
  foreign key(event_id,academy_id,program_id,day)
    references academy.publication_events(id,academy_id,program_id,day),
  foreign key(player_id,academy_id) references academy.players(id,academy_id),
  check((subscription_id is null)=(pack_cycle is null))
);
alter table academy.session_pack_attendance_history enable row level security;
revoke all on academy.session_pack_attendance_history from public,anon,authenticated;

create trigger b21_session_pack_history_immutable
before update or delete on academy.session_pack_attendance_history
for each row execute function academy.a10_history_immutable();

create or replace function academy.b21_on_attendance_present() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  prior academy.session_pack_attendance_history;
  pack academy.player_subscriptions;
  event_day date;
  action text;
  original_id uuid;
  original_cycle bigint;
  used_after integer;
begin
  if tg_op='INSERT' and new.status<>'present' then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  select h.* into prior from academy.session_pack_attendance_history h
  where h.event_id=new.event_id and h.player_id=new.player_id
  order by h.attendance_version desc limit 1;

  if prior.attendance_version is not null then
    original_id := prior.subscription_id;
    original_cycle := prior.pack_cycle;
    action := prior.outcome;
    if original_id is not null then
      select s.* into pack from academy.player_subscriptions s
        where s.id=original_id and s.academy_id=new.academy_id and s.player_id=new.player_id for update;
      if pack.pack_cycle is distinct from original_cycle then
        action := 'cycle_closed';
      elsif new.status='absent' then
        if pack.sessions_used<1 then
          raise exception 'Original session pack balance is inconsistent' using errcode='PT409';
        end if;
        update academy.player_subscriptions set sessions_used=pack.sessions_used-1,
          status=case when pack.status='expired' and pack.sessions_used=pack.sessions_total
                      then 'active' else pack.status end,
          updated_at=clock_timestamp()
          where id=pack.id returning sessions_used into used_after;
        action := 'reversed';
      else
        if pack.sessions_used>=pack.sessions_total then
          raise exception 'Original session pack has no uses left' using errcode='PT409';
        end if;
        action := 'consumed';
      end if;
    end if;
  elsif new.status='absent' or exists (
    select 1 from academy.attendance_history h
     where h.event_id=new.event_id and h.player_id=new.player_id and h.status='present'
  ) then
    -- A historical count has no session-level evidence. Record the correction
    -- without guessing which subscription originally funded the attendance.
    action := 'prior_untracked';
  else
    select coalesce((e.projection->>'scheduled_day')::date,e.day) into strict event_day
      from academy.publication_events e where e.id=new.event_id and e.academy_id=new.academy_id
        and e.program_id=new.program_id and e.day=new.day;

    select s.* into pack from academy.player_subscriptions s
    where s.academy_id=new.academy_id and s.player_id=new.player_id and s.status='active'
      and s.sessions_total is not null and s.sessions_used<s.sessions_total
      and s.starts_on<=event_day and (s.ends_on is null or s.ends_on>=event_day)
    order by s.starts_on,s.updated_at,s.id
    limit 1 for update;
    if found then
      action := 'consumed';
      original_id := pack.id;
      original_cycle := pack.pack_cycle;
    else
      action := 'no_pack';
    end if;
  end if;

  if action='consumed' then
    update academy.player_subscriptions set sessions_used=pack.sessions_used+1,
      status=case when pack.status='active' and pack.sessions_used+1=pack.sessions_total and not pack.auto_renew
                  then 'expired' else pack.status end,
      updated_at=clock_timestamp()
      where id=pack.id returning sessions_used into used_after;
  end if;
  insert into academy.session_pack_attendance_history(
    academy_id,program_id,day,event_id,player_id,attendance_version,mark_status,
    subscription_id,pack_cycle,outcome,sessions_used_after
  ) values(new.academy_id,new.program_id,new.day,new.event_id,new.player_id,new.version,new.status,
    original_id,original_cycle,action,used_after);
  return new;
end $$;

revoke all on function academy.b21_advance_pack_cycle(), academy.b21_on_attendance_present()
from public,anon,authenticated;
