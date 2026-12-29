import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('internal credits are owner-visible, append-only, idempotent and isolated from funded banking',async()=>{
 const db=new PGlite()
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; grant usage on schema auth to authenticated;
   create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('fixture.uid',true),'')::uuid $$;
   create table profiles(id uuid primary key);
   create table admin_roles(user_id uuid primary key,role text not null);
   create table audit_logs(staff_id uuid,action text,resource_type text,resource_id text,details jsonb,status text);`)
  await db.exec(readFileSync('supabase/migrations/20261225132000_internal_evermont_credits.sql','utf8'))
  const [actor,member,other,request]=Array.from({length:4},()=>crypto.randomUUID())
  for(const id of [actor,member,other]) await db.query('insert into profiles values($1)',[id])
  await db.query("insert into admin_roles values($1,'SUPER_ADMIN')",[actor])
  const post=(a,id,op,units)=>db.query('select post_evermont_credits($1,$2,$3,$4,$5,$6) as posted',[a,member,id,op,units,'fixture'])
  const counts=async()=> (await db.query(`select
    (select count(*)::int from evermont_credit_entries) as entries,
    (select count(*)::int from audit_logs where status='success') as audits`)).rows[0]
  await db.exec(`set request.jwt.claims='{"role":"service_role"}'; set role service_role`)
  await assert.rejects(post(member,request,'issue',5),{code:'42501'})
  await db.exec('reset role')
  assert.deepEqual(await counts(),{entries:0,audits:0})
  await db.exec('set role service_role')
  assert.deepEqual((await post(actor,request,'issue',5)).rows,[{posted:true}])
  assert.deepEqual((await post(actor,request,'issue',5)).rows,[{posted:false}])
  await assert.rejects(post(actor,request,'issue',6),{code:'23505'})
  await assert.rejects(post(actor,crypto.randomUUID(),'revoke',-6),{code:'23514'})
  assert.deepEqual((await post(actor,crypto.randomUUID(),'revoke',-2)).rows,[{posted:true}])
  await assert.rejects(db.exec('delete from evermont_credit_entries'),{code:'42501'})
  await db.exec('reset role; set role authenticated')
  for(const [id,expected] of [[member,'3'],[other,'0']]){
   await db.query("select set_config('fixture.uid',$1,false)",[id])
   assert.equal((await db.query('select evermont_credit_total() as total')).rows[0].total,expected)
   assert.equal((await db.query('select request_id from evermont_credit_entries')).rows.length,id===member?2:0)
  }
  await assert.rejects(post(actor,crypto.randomUUID(),'issue',5),{code:'42501'})
  await assert.rejects(db.exec('select reason from evermont_credit_entries'),{code:'42501'})
  await db.exec('reset role')
  assert.equal((await db.query('select count(*)::int as n from audit_logs')).rows[0].n,2)
  assert.deepEqual(await counts(),{entries:2,audits:2})
  assert.deepEqual((await db.query('select staff_id,action,status from audit_logs where resource_id=$1',[request])).rows,
    [{staff_id:actor,action:'evermont_credits_issue',status:'success'}])
  await db.query("update admin_roles set role='ADMIN' where user_id=$1",[actor])
  await db.exec('set role service_role')
  await assert.rejects(post(actor,crypto.randomUUID(),'adjust',1),{code:'42501'})
  await db.exec('reset role')
  assert.deepEqual(await counts(),{entries:2,audits:2})
 } finally {await db.close()}
})
