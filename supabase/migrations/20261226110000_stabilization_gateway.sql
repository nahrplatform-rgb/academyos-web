-- Keep pre-wave signed entry points when applying the Part A function replacement.
-- Never authorize a path for a function absent from the target database.
do $$
declare
  def text := pg_get_functiondef('academy.verified_subject()'::regprocedure);
  rpc text;
begin
  foreach rpc in array array['f21_generation_preview_v1','f21_generation_process_v1',
    'f21_generation_read_v1','f21_generation_start_v1','g3_set_visibility_v1'] loop
    if not exists (select 1 from pg_proc where pronamespace='public'::regnamespace and proname=rpc) then
      raise exception 'Missing prerequisite RPC %',rpc;
    end if;
    if strpos(def,'|'||rpc||'|')=0 then
      if strpos(def,'|g3_command_v1|')=0 then raise exception 'Unexpected gateway definition'; end if;
      def := replace(def,'|g3_command_v1|','|g3_command_v1|'||rpc||'|');
    end if;
  end loop;
  execute def;
end $$;

revoke all on function public.b21_save_payment_settings_v1(uuid,uuid,text,text,text,text,integer) from public,anon;
grant execute on function public.b21_save_payment_settings_v1(uuid,uuid,text,text,text,text,integer) to authenticated;
