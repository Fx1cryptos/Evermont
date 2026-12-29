import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('alert upgrade contains legacy permissions and synchronizes only confirmed email changes',async()=>{
 const db=new PGlite()
 const sql=readFileSync('supabase/migrations/20261228160000_member_alerts_email_sync.sql','utf8')
 const a=crypto.randomUUID(), b=crypto.randomUUID()
 try {
  await db.exec(`create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql as $$ select current_setting('fixture.uid')::uuid $$;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,email_change text);
    create table profiles(id uuid primary key,email text);
    create table notifications(id serial primary key,user_id uuid,message text,created_at timestamptz,read boolean default false,read_at timestamptz);
    create table notification_preferences(user_id uuid primary key);
    grant select,update on profiles,notifications,notification_preferences to authenticated;
    grant update(message) on notifications to authenticated;
    create policy legacy on notifications using(true);
    create policy legacy on notification_preferences using(true);
    create publication supabase_realtime;`)
  await db.exec(sql)
  for(const id of [a,b]) {
    await db.query("insert into auth.users values($1,'original@example.test',now())",[id])
    await db.query("insert into profiles values($1,'original@example.test')",[id])
    await db.query("insert into notifications(user_id,message) values($1,'alert')",[id])
    await db.query("insert into notification_preferences values($1)",[id])
  }
  await db.exec(sql)
  const rows=async q=>(await db.query(q)).rows
  assert.equal((await rows("select * from pg_publication_tables where pubname='supabase_realtime' and tablename='notifications'")).length,1)
  for(const id of [a,b]){
    await db.exec(`set fixture.uid='${id}'; set role authenticated`)
    for(const table of ['notifications','notification_preferences'])
      assert.deepEqual(await rows('select user_id from '+table),[{user_id:id}])
    assert.deepEqual(await rows('update notifications set read=true,read_at=now() returning user_id'),[{user_id:id}])
    await assert.rejects(rows("update notifications set message='other'"),{code:'42501'})
    await assert.rejects(rows("update profiles set email='other@example.test'"),{code:'42501'})
    await db.exec('reset role')
  }
  await db.query("update auth.users set email_change='next@example.test' where id=$1",[a])
  assert.equal((await rows("select * from profiles where email='original@example.test'")).length,2)
  await db.query("update auth.users set email=email_change,email_change=null where id=$1",[a])
  assert.deepEqual(await rows("select id from profiles where email='next@example.test'"),[{id:a}])
 } finally {await db.close()}
})

test('scoped login changes, cancellation, profile consistency and staff recovery review',async()=>{
 const db=new PGlite()
 const [a,b,ticket,evidence]=Array.from({length:4},()=>crypto.randomUUID())
 const run=async sql=>(await db.query(sql)).rows
 const denied=sql=>assert.rejects(run(sql),{code:'42501'})
 const as=async (id,aal='aal1',age=0)=>db.exec(`reset role; set fixture.uid='${id}';
 set fixture.claims='{"aal":"${aal}","amr":[{"method":"password","timestamp":${Math.floor(Date.now()/1000)-age}}]}';
 set role authenticated`)
 try{
  await db.exec(`create role authenticated; create role service_role; create role anon;
   create schema auth;
   create function auth.uid() returns uuid language sql as $$select current_setting('fixture.uid')::uuid$$;
   create function auth.jwt() returns jsonb language sql as $$select current_setting('fixture.claims')::jsonb$$;
   create table auth.users(id uuid primary key,email text unique,email_confirmed_at timestamptz,email_change text,email_change_sent_at timestamptz);
   create table auth.mfa_factors(user_id uuid,status text);
   create table profiles(id uuid primary key,email text);
   create table admin_roles(user_id uuid,role text);
   create table support_conversations(id uuid primary key,user_id uuid);
   create table notifications(id serial primary key,user_id uuid,type text,title text,message text,created_at timestamptz,read boolean,read_at timestamptz);
   create table notification_preferences(user_id uuid primary key);
   create publication supabase_realtime;
   insert into profiles values ('${a}','first@example.test'),('${b}','second@example.test');
   insert into auth.users select id,email,now() from profiles;
   insert into auth.mfa_factors values ('${a}','verified'),('${b}','verified');
   insert into support_conversations values ('${ticket}','${a}');`)
  for(const name of ['20261225133000_verified_secondary_contacts','20261228160000_member_alerts_email_sync','20261229100000_login_email_review','20261230101000_login_email_digest_qualification'])
   await db.exec(readFileSync('supabase/migrations/'+name+'.sql','utf8'))
  assert.deepEqual(await run("select n.nspname as schema from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.oid=to_regprocedure('pg_catalog.sha256(bytea)')"),[{schema:'pg_catalog'}])
  assert.equal((await run("select encode(pg_catalog.sha256(convert_to('abc','UTF8')),'hex') digest"))[0].digest,'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  const prepare="select prepare_login_email('new@example.test') id"
  const send=`update auth.users set email_change='new@example.test',email_change_sent_at=clock_timestamp() where id='${a}'`
  const accept=`update auth.users set email=email_change,email_change='' where id='${a}'`
  const review=`select review_login_recovery('${a}','${ticket}','${evidence}',true)`
  await denied(send)
  await as(a)
  await denied(prepare)
  await as(a,'aal2',600)
  await denied(prepare)
  await as(a,'aal2')
  await denied(`select login_email_status('${b}')`)
  await denied('select * from login_email_requests')
  const [{id}]=await run(prepare)
  await assert.rejects(run(prepare),{code:'PT429'})
  await db.exec('reset role')
  await run(send)
  const cancel=`select cancel_login_email('${id}') ok`
  await as(b,'aal2')
  assert.equal((await run(cancel))[0].ok,false)
  await denied(review)
  await as(a,'aal2')
  assert.equal((await run(cancel))[0].ok,true)
  await db.exec('reset role')
  await denied(accept)
  await db.exec(`update login_email_requests set started_at=now()-interval '3 minutes';
   insert into admin_roles values ('${b}','SUPER_ADMIN')`)
  await as(b)
  await denied(review)
  await as(b,'aal2')
  await run(review)
  await assert.rejects(run(review),{code:'23505'})
  await as(a,'aal2')
  await run(prepare)
  await db.exec('reset role')
  assert.deepEqual(await run('select actor from login_recovery_reviews'),[{actor:b}])
  assert.deepEqual(await run(`select email from auth.users where id='${a}'`),[{email:'first@example.test'}])
  await run(send)
  await run(accept)
  assert.deepEqual(await run("select id from profiles where email='new@example.test'"),[{id:a}])
  assert.equal((await run("select * from notifications where type='security'")).length,2)
  await as(a)
  await denied('select * from claim_login_notice()')
  await db.exec('reset role; set role service_role')
  const [notice]=await run('select * from claim_login_notice()')
  assert.equal(notice.recipient,'new@example.test')
  assert.deepEqual(await run('select * from claim_login_notice()'),[])
  assert.equal((await run(`select finish_login_notice('${notice.request_id}','${id}') ok`))[0].ok,false)
  assert.equal((await run(`select finish_login_notice('${notice.request_id}','${notice.claim}') ok`))[0].ok,true)
  await db.exec('reset role')
  await db.exec(`update profiles set email='drift@example.test' where id='${a}'`)
  await as(a,'aal2')
  await denied(`select login_email_status('${a}')`)
 }finally{await db.close()}
})

test('email digest upgrade fails closed when prerequisite functions are missing',async()=>{
 const db=new PGlite()
 try{
  await assert.rejects(db.exec(readFileSync('supabase/migrations/20261230101000_login_email_digest_qualification.sql','utf8')),/Required existing email functions/)
  await db.exec('rollback')
  assert.equal((await db.query("select to_regprocedure('public.claim_login_notice()') as fn")).rows[0].fn,null)
 }finally{await db.close()}
})

test('contact edits preserve protected profile fields and audit only successful changes',async()=>{
  const db=new PGlite(), owner=crypto.randomUUID(), other=crypto.randomUUID()
  const rows=async q=>(await db.query(q)).rows
  try {
    await db.exec(`create role authenticated; create role anon; create role service_role;
      create schema auth; grant usage on schema auth to authenticated;
      create function auth.uid() returns uuid language sql as $$ select current_setting('fixture.uid')::uuid $$;
      create table profiles(id uuid primary key,first_name text,status text,phone text,street text,city text,state text,zip_code text,country text,updated_at timestamptz);
      grant select,update on profiles to authenticated;
      create policy legacy on profiles using(true);
      insert into profiles(id) values ('${owner}'), ('${other}');
      set fixture.uid='${owner}'`)
    await db.exec(readFileSync('supabase/migrations/20261230105000_profile_contact_boundary.sql','utf8'))
    await db.exec('set role authenticated')
    assert.deepEqual(await rows("update profiles set city='City' returning id"),[{id:owner}])
    for(const field of ['first_name','status']){
      await assert.rejects(rows("update profiles set "+field+"='changed'"),{code:'42501'})
    }
    await assert.rejects(rows('select * from portal_contact_events'),{code:'42501'})
    await db.exec('reset role')
    assert.deepEqual(await rows('select subject_id,actor_id from portal_contact_events'),[{subject_id:owner,actor_id:owner}])
    assert.deepEqual(await rows(`select city from profiles where id='${other}'`),[{city:null}])
  } finally { await db.close() }
})
