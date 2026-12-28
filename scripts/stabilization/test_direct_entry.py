"""Run the direct ledger against a fresh, isolated PostgreSQL 17 socket."""
from pathlib import Path
import concurrent.futures, json, runpy, tempfile, subprocess, sys, uuid
root=Path(__file__).resolve().parents[2]
Caller=runpy.run_path(str(root/'scripts/onboarding/test_boundary.py'))['Boundary']
bin=Path('/opt/homebrew/opt/postgresql@17/bin')
with tempfile.TemporaryDirectory(prefix='academy-r1-direct-') as d:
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
 try:

  p('postgres',sql='create role service_role;')
  p('postgres','-f',root/'supabase/tests/harness.sql')
  p('postgres',sql="""create or replace function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid $$;
  create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key,bucket_id text references storage.buckets(id),name text,metadata jsonb);
  alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;
  create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text primary key);""")
  migrations=sorted((root/'supabase/migrations').glob('*.sql'))
  migration=next(m for m in migrations if m.name.endswith('_r1_direct_entry_recovery.sql'))
  apply('postgres',[m for m in migrations if m < migration])
  p('postgres','-f',root/'scripts/stabilization/direct_entry_fixture.sql')
  academy='10000000-0000-4000-8000-000000000001'
  foreign='10000000-0000-4000-8000-000000000021'
  player='10000000-0000-4000-8000-000000000004'
  owner='user_synthetic_r0_owner'

  def rpc(name, args, subject=owner, failure=None):
   request=Caller.caller(subject,f'/rpc/{name}')
   try:
    result=json.loads(p('postgres',sql=f'begin;{request}select public.{name}({args});commit;'))
    if failure:
     raise AssertionError(f'{name} unexpectedly succeeded, expected {failure}')
    return result
   except RuntimeError as error:
    if failure and failure in str(error):
     return
    raise

  def direct(op, amount=100000, version=2, target=player, a=academy, **kwargs):
   return rpc(f'b21_direct_entry_v{version}',f"'{a}','{op}','{target}','receipt',{amount},'cash','R1-TEST','Synthetic payment'",**kwargs)

  # Baseline exposes the defect before applying the correction. Preserve both
  # committed historical rows and explicitly decline ambiguous reconciliation.
  ambiguous=uuid.uuid4()
  assert direct(ambiguous,version=1)['id'] != direct(ambiguous,version=1)['id']
  historic=uuid.uuid4()
  original=direct(historic,version=1)
  p('postgres','-f',migration)
  assert direct(historic)==original
  direct(ambiguous,failure='Direct entry operation conflict')

  def recover(op,cancel=False,**kwargs):
   return rpc('b21_direct_operation_v1',f"'{academy}','{op}',{str(cancel).lower()}",**kwargs)

  before=int(p('postgres',sql=f"select count(*) from academy.player_direct_entries where academy_id='{academy}' and player_id='{player}'"))
  operation=uuid.uuid4()
  assert recover(operation)=={'state':'unconfirmed'}
  with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
   first=pool.submit(direct,operation)
   second=pool.submit(direct,operation)
   receipt=second.result()
   assert first.result()==receipt
  # Each invocation opens a separate socket/client. Reconciliation recovers
  # the committed receipt even if the initial response never reaches the UI.
  assert recover(operation)=={'state':'committed','receipt':receipt}
  assert direct(operation)==receipt
  assert recover(operation,True)=={'state':'committed','receipt':receipt}
  direct(operation,amount=99999,failure='Direct entry operation conflict')
  direct(operation,a=foreign,failure='Direct entry operation conflict')
  direct(uuid.uuid4(),a=foreign,target=player,failure='Access denied')
  recover(operation,subject='user_synthetic_r0_guardian',failure='Access denied')
  cancelled=uuid.uuid4()
  assert recover(cancelled,True)=={'state':'cancelled'}
  assert recover(cancelled)=={'state':'cancelled'}
  direct(cancelled,failure='Direct entry operation conflict')

  assert int(p('postgres',sql=f"select count(*) from academy.player_direct_entries where academy_id='{academy}' and player_id='{player}'"))==before+1
  durable=p('postgres',sql=f"""select count(*)||':'||sum(d.amount_minor) from academy.player_direct_entries d
    join academy.audit_events e on e.details->>'entry_id'=d.id::text
    where e.operation_id='{operation}' and d.academy_id='{academy}' and e.action='billing.direct_receipt'""")
  assert durable.strip()=='1:100000',repr(durable)
  assert p('postgres',sql="select has_table_privilege('authenticated','academy.direct_entry_operations','select')").strip()=='f'
  if '--session-pack' in sys.argv:
   from session_pack_cases import verify
   verify(root, lambda sql: p('postgres',sql=sql), rpc, academy, player)
  print('Direct receipt expected/actual: 1 row / 100000 EGP minor. Historical replay, concurrent exact replay, current authorization, conflict, lookup and cancellation fence passed.')
 finally:
  cmd('pg_ctl','-D',data,'-m','fast','stop','-w')
