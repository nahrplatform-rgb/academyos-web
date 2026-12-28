from pathlib import Path
import tempfile,subprocess,os,re,hashlib,sys,runpy,json
fixtures=Path(__file__).resolve().parent
root=fixtures.parents[1]

bin=Path('/opt/homebrew/opt/postgresql@17/bin')
with tempfile.TemporaryDirectory(prefix='academy-r0-') as d:
 def cmd(name,*args,sql=None):
  r=subprocess.run([str(bin/name),*map(str,args)],text=True,input=sql,capture_output=True)
  if r.returncode: raise RuntimeError(f'{name} {args}: {r.stderr}')
  return r.stdout
 data=Path(d)/'pg'
 cmd('initdb','-D',data,'-U','postgres','-A','trust','--no-locale','--encoding=UTF8')
 cmd('pg_ctl','-D',data,'-l',Path(d)/'log','-o',f"-c listen_addresses='' -k {d}",'start','-w')
 def p(db,*args,sql=None): return cmd('psql','-XqAt','-v','ON_ERROR_STOP=1','-h',d,'-U','postgres','-d',db,*args,sql=sql)
 def apply(db,migrations):
  for m in migrations:
   p(db,'-f',m)
 def dump(db):
  s=cmd('pg_dump','-s','-h',d,'-U','postgres',db)
  return re.sub(r'^\\(?:un)?restrict .*\n','',s,flags=re.M)
 try:
  print(p('postgres',sql='select version()'),flush=True)
  p('postgres',sql='create role service_role;')
  p('postgres','-f',root/'supabase/tests/harness.sql')
  p('postgres',sql="""create or replace function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid $$;
  create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key,bucket_id text references storage.buckets(id),name text,metadata jsonb);
  alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;
  create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text primary key);""")
  for db in ['fresh','upgrade']: p('postgres',sql=f'create database {db} template postgres;')
  migrations=sorted((root/'supabase/migrations').glob('*.sql'))
  pre=[m for m in migrations if m.name<'20261225144000']
  tail=[m for m in migrations if m not in pre]
  apply('fresh',migrations)
  print('Fresh replay:',len(migrations),flush=True)
  apply('upgrade',pre)
  print('Pre-wave replay:',len(pre),flush=True)
  p('upgrade','-f',fixtures/'prewave.sql')
  ledger_query="select jsonb_agg(to_jsonb(e) order by seq) from academy.billing_entries e"
  prior_ledger=p('upgrade',sql=ledger_query)
  def gateway(db):
   definition=p(db,sql="select pg_get_functiondef('academy.verified_subject()'::regprocedure)")
   return set(re.search(r'/rpc/\(([^)]+)\)',definition)[1].split('|'))
  print('Gateway paths dropped:',sorted(gateway('upgrade')-gateway('fresh')),flush=True)
  print('Gateway paths added:',sorted(gateway('fresh')-gateway('upgrade')),flush=True)
  print('ACL summary:',p('fresh',sql="""select p.oid::regprocedure,has_function_privilege('anon',p.oid,'execute'),p.prosecdef from pg_proc p where p.proname='b21_save_payment_settings_v1';"""),flush=True)
  for m in tail:
   apply('upgrade',[m])
   if m.name.startswith('20261225180500'): p('upgrade','-f',fixtures/'before-wave1c.sql')
  print('Pre-wave upgrade:',len(tail),flush=True)
  assert prior_ledger==p('upgrade',sql=ledger_query)
  print('Family bill/receipt/allocation preserved byte-for-byte',flush=True)
  a,b=map(dump,['fresh','upgrade'])
  assert a==b
  print('Schema + grants identical:',hashlib.sha256(a.encode()).hexdigest(),flush=True)
  assert not p('fresh',sql="select 1 from pg_proc where proname='b21_save_payment_settings_v1' and has_function_privilege('anon',oid,'execute')")
  assert {'g3_set_visibility_v1','f21_generation_preview_v1','f21_generation_start_v1','f21_generation_process_v1','f21_generation_read_v1'} <= gateway('fresh')
  boundary=runpy.run_path(str(root/'scripts/onboarding/test_boundary.py'))['Boundary']
  def rpc(name, args, role='owner'):
   session=boundary.caller('user_synthetic_r0_'+role,path='/rpc/'+name)
   return json.loads(p('upgrade',sql=f'begin;{session}select public.{name}({args});commit;'))
  academy="'10000000-0000-4000-8000-000000000001'"
  player="10000000-0000-4000-8000-000000000004"
  desk=rpc('b21_desk_context_v1',academy)
  direct=next(row for row in desk['players'] if row['id']==player)
  print('Desk direct player aging:',{k:direct[k] for k in ['due_minor','due_on','payment_status']},flush=True)
  args=f"{academy},'10000000-0000-4000-8000-000000000014','{player}','receipt',100000,'cash','R0-RETRY',''"
  def report():
   return rpc('b21_direct_report_v1',f"{academy},'2026-12-01','2026-12-31'")[0]
  assert report()['oldest']=='2026-12-01' and report()['balance']==100000
  records=[rpc('b21_direct_entry_v1',args) for _ in range(2)]
  assert direct['due_minor']==100000 and direct['due_on']=='2026-12-01'
  assert report()['balance']==0 and report()['oldest'] is None
  assert records[0]['id']==records[1]['id']
  assert p('upgrade',sql="select count(*) from academy.player_direct_entries where reference='R0-RETRY'").strip()=='1'
  from privacy_cases import verify
  verify(rpc, academy)
  print('PASS direct aging and same-operation replay')
  print(p('upgrade',sql="select count(*),sum(amount_minor) from academy.player_direct_entries where reference='R0-RETRY';"),flush=True)
  from ledger_cases import verify as verify_ledgers
  verify_ledgers(rpc, lambda sql: p('upgrade',sql=sql))
  from subscription_cases import verify as verify_subscriptions
  verify_subscriptions(rpc, lambda sql: p('upgrade',sql=sql), academy, player)

 finally:
  cmd('pg_ctl','-D',data,'-m','fast','stop','-w')
