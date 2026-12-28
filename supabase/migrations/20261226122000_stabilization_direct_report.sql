-- Aggregate before limiting so an account is never split at a page boundary.
create function public.b21_direct_report_v1(a uuid, p_from date, p_to date)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='3s' as $$
declare result jsonb;
begin
  perform academy.g3_lock(a);
  perform academy.i2_owner(a);
  if p_from is null or p_to is null or p_from>p_to then raise exception 'Invalid dates' using errcode='22023'; end if;
  with ledger as (
    select player_id,kind,amount_minor,posted_on,coalesce(due_on,posted_on) due,
      sum(case when kind='charge' then amount_minor else 0 end)
        over(partition by player_id order by coalesce(due_on,posted_on),created_at,id) cumulative,
      sum(case kind when 'receipt' then amount_minor when 'credit' then amount_minor
        when 'refund' then -amount_minor else 0 end) over(partition by player_id) paid
    from academy.player_direct_entries where academy_id=a
  ), totals as (
    select player_id,
      sum(case when kind='charge' then amount_minor else 0 end)-max(paid) balance,
      min(due) filter(where kind='charge' and cumulative>paid) oldest,
      coalesce(sum(amount_minor) filter(where kind='charge' and posted_on between p_from and p_to),0) billed,
      coalesce(sum(amount_minor) filter(where kind='receipt' and posted_on between p_from and p_to),0) received,
      coalesce(sum(amount_minor) filter(where kind='refund' and posted_on between p_from and p_to),0) refunded,
      coalesce(sum(amount_minor) filter(where kind='credit' and posted_on between p_from and p_to),0) credited,
      coalesce(sum(amount_minor) filter(where kind='receipt'),0) lifetime
    from ledger group by player_id order by player_id limit 121
  )
  select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('name',p.display_name) order by player_id),'[]'::jsonb)
  into result from totals t join academy.players p on p.id=t.player_id and p.academy_id=a;
  return result;
end $$;
revoke all on function public.b21_direct_report_v1(uuid,date,date) from public,anon;
grant execute on function public.b21_direct_report_v1(uuid,date,date) to authenticated;
do $$
declare def text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
begin
  if strpos(def,'|b21_direct_entry_v1|')=0 then raise exception 'Missing billing gateway'; end if;
  execute replace(def,'|b21_direct_entry_v1|','|b21_direct_entry_v1|b21_direct_report_v1|');
end $$;
