import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const read = file => readFileSync('supabase/'+file,'utf8')
const schema = read('schema.sql')
const sql = read('migrations/20261128210000_completed_ledger_postings.sql')
const body = s => s.match(/create or replace function public\.create_ledger_entry\([\s\S]+?\$\$;/)[0]
test('all published posting definitions enforce the same financial contract',()=>{
  for (const file of [schema,read('required-create-ledger-entry-transfer-debit.sql')]) assert.equal(body(file).replace(/^\s*--.*$/gm,'').replace(/\s+/g,' '),body(sql).replace(/^\s*--.*$/gm,'').replace(/\s+/g,' '))
})
test('posting is atomic: only completed posts once, refusals leave the balance, ledger and audit unchanged',async()=>{
 const db=new PGlite(), staff=crypto.randomUUID(),member=crypto.randomUUID(),acct=crypto.randomUUID()
 const snapshot=async()=>(await db.query("select balance::text,(select count(*)::int from ledger_entries) as entries,(select count(*)::int from audit_logs) as audits from accounts")).rows[0]
 const post=(status,ref='ref',owner=member)=>db.query("select create_ledger_entry($1,$2,$3,'transfer',10,'Fixture','test',$4)",[acct,owner,ref,status])
 try {
  await db.exec("create role anon;create role authenticated;create role service_role;create schema auth; create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;")
  await db.exec(schema.replace('create extension if not exists pgcrypto;',''))
  await db.exec('grant execute on function set_admin_role(uuid,text) to public')
  await db.exec(read('migrations/20261128205500_staff_role_function_acl.sql'))
  assert.equal((await db.query("select has_function_privilege('authenticated','set_admin_role(uuid,text)','execute') as allowed")).rows[0].allowed,false)
  await db.exec(sql)
  await db.exec(read('migrations/20261128212000_compensating_ledger_reversal.sql'))
  for(const id of [staff,member]){await db.query('insert into auth.users values ($1)',[id]);await db.query("insert into profiles(id,email) values($1,'fixture@example.invalid')",[id])}
  await db.query("insert into admin_roles(user_id,role) values($1,'ADMIN')",[staff])
  await db.query("insert into accounts(id,user_id,account_type,account_number,balance) values($1,$2,'checking','fixture',100)",[acct,member])
  await db.query("select set_config('test.uid',$1,false)",[staff])
  const initial={balance:'100.00',entries:0,audits:0}
  for(const status of ['pending','failed','reversed',null,'invalid']){
   await assert.rejects(post(status),e=>e.code==='22023');assert.deepEqual(await snapshot(),initial)
  }
  await assert.rejects(post('completed','wrong-owner',staff)); assert.deepEqual(await snapshot(),initial)
  await post('completed')
  const settled={balance:'90.00',entries:1,audits:1}
  assert.deepEqual(await snapshot(),settled)
  assert.deepEqual((await db.query('select debit::text,credit,balance_after::text,status from ledger_entries')).rows[0],{debit:'10.00',credit:null,balance_after:'90.00',status:'completed'})
  assert.equal((await db.query('select resource_id from audit_logs')).rows[0].resource_id,'ref')
  await assert.rejects(post('completed'),e=>e.code==='23505');assert.deepEqual(await snapshot(),settled)
  await db.exec("alter table audit_logs add constraint simulate_failure check(resource_id <> 'uncommitted')")
  await assert.rejects(post('completed','uncommitted'));assert.deepEqual(await snapshot(),settled)
  const original=(await db.query('select id from ledger_entries')).rows[0].id
  const reverse=()=>db.query("select reverse_completed_ledger_entry($1,'Fixture adjustment')",[original])
  await db.query("select set_config('test.uid',$1,false)",[member]);await assert.rejects(reverse)
  await db.query("select set_config('test.uid',$1,false)",[staff]);await reverse()
  assert.deepEqual(await snapshot(),{balance:'100.00',entries:2,audits:2})
  await assert.rejects(reverse(),e=>e.code==='23505')
  assert.deepEqual(await snapshot(),{balance:'100.00',entries:2,audits:2})
  assert.equal((await db.query('select status from ledger_entries where id=$1',[original])).rows[0].status,'completed')
 }finally{await db.close()}
})
