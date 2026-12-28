import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'

test('Auth changes record only subject and event metadata; rolled back and unchanged writes leave no event',async()=>{
 const db=new PGlite()
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create role auth_writer; create schema auth; grant usage on schema auth to auth_writer;
    create table auth.users(id uuid primary key,encrypted_password text);
    grant update(encrypted_password) on auth.users to auth_writer;
    insert into auth.users values(gen_random_uuid(),'before');`)
  await db.exec(readFileSync('supabase/migrations/20261228200000_password_change_events.sql','utf8'))
  await db.exec(`set role auth_writer;
    update auth.users set encrypted_password='before';
    begin; update auth.users set encrypted_password='cancelled'; rollback;
    update auth.users set encrypted_password='after'; reset role;`)
  const {rows}=await db.query('select * from portal_password_events')
  assert.equal(rows.length,1)
  assert.deepEqual(Object.keys(rows[0]).sort(),['event_id','recorded_at','subject_id'])
  assert.equal(rows[0].subject_id,(await db.query('select id from auth.users')).rows[0].id)
  for(const role of ['authenticated','anon','service_role']){
    await db.exec('set role '+role)
    for(const op of ['select * from','delete from','insert into']){
      await assert.rejects(db.query(op+' portal_password_events'+(op==='insert into'?' values(gen_random_uuid(),gen_random_uuid(),now())':'')),{code:'42501'})
    }
    await db.exec('reset role')
  }
 } finally {await db.close()}
})
