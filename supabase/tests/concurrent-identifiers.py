import subprocess as sp,os,tempfile,pathlib,json,concurrent.futures
# Run from repository root with the extracted PostgreSQL 18 binaries directory tree.
# No inherited PGHOST or connection string; temporary local Unix socket only.
import sys
base=pathlib.Path(sys.argv[1]).resolve()
bin=base/'usr/lib/postgresql/18/bin'
with tempfile.TemporaryDirectory(dir=base) as tmp:
 env=dict(PATH=str(bin)+':/usr/bin:/bin',LD_LIBRARY_PATH=str(base/'usr/lib/x86_64-linux-gnu'),PGHOST=tmp,PGDATA=tmp+'/data',PGDATABASE='postgres',LC_ALL='C')
 def run(*args,sql=None):
  return sp.run(args,input=sql,env=env,check=True,text=True,stdout=sp.PIPE).stdout
 def q(sql):
  return run('psql','-XqAt','-v','ON_ERROR_STOP=1',sql=sql).strip()
 forensic='--forensic' in sys.argv
 if forensic:
  script='''import {setup,login,cutover,caller,open} from './supabase/tests/fixtures/forensic.mjs'
console.log(JSON.stringify({setup,login,cutover,caller:caller(),calls:Array.from({length:200},(_,i)=>open(i))}))'''
  data=json.loads(sp.check_output(['node','--input-type=module','-e',script]))
 else:
  fixture=pathlib.Path('supabase/tests/account-identifiers.test.mjs').read_text()
  snippet=fixture[fixture.index('const read'):fixture.index("test('number conversion")]
  data=json.loads(sp.check_output(['node','--input-type=module','-e',"import {readFileSync} from 'node:fs';"+snippet+"console.log(JSON.stringify({setup,proposal,caller:asUser(admin),open}))"]))
 run('initdb','-A','trust','--no-locale','-E','UTF8','-D',env['PGDATA'])
 run('pg_ctl','-l',tmp+'/server.log','-o',"-c listen_addresses='' -k "+tmp,'-w','start')
 try:
  if forensic:
   q(data['setup'])
   q(data['login']+data['cutover'])
   q(data['login']+data['cutover'].rsplit('rollback;',1)[0]+'commit;')
   def client(i):
    calls=''.join(data['calls'][i*25:(i+1)*25])
    return q(data['caller']+"begin;select pg_backend_pid();"+calls+"select pg_sleep(0.2);commit;")
  else:
   evidence, fixture = data['setup'].split('create role anon;',1)
   q('create role anon;'+fixture)
   q(pathlib.Path('supabase/review/verify_account_contract.sql').read_text())
   print('Inventory parsed and executed on synthetic PG18')
   q(evidence+data['proposal'])
   assert q("select count(*) from accounts where account_number like '10000000000%'")=='3'
   q(evidence+data['proposal'].rsplit('rollback;',1)[0]+'commit;')
   def client(_):
    return q(data['caller']+"begin; select pg_backend_pid(); select count(*) from generate_series(1,25) g cross join lateral create_member_checking_account('"+data['open'].split("'")[1]+"'::uuid,case when g>0 then 'USD' end);select pg_sleep(0.2); commit;")
  with concurrent.futures.ThreadPoolExecutor(8) as pool:results=list(pool.map(client,range(8)))
  assert len({x.splitlines()[0] for x in results})==8
  assert q('select count(*),count(distinct account_number) from accounts')=='203|203'
  audits='evermont_identifiers.operator_events where account_id is not null' if forensic else 'audit_logs'
  assert q('select count(*) from '+audits)=='200'
  assert q("select count(*) from evermont_identifiers.reservations where kind='opening'")=='200'
  print('8 distinct PostgreSQL sessions x 25 inserts: 203 unique incl 3 converted, 200 opening audits and reservations')
 finally:
  run('pg_ctl','-m','fast','-w','stop')
