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
