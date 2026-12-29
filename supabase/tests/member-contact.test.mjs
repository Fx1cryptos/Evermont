import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('contact challenges verify only the owner; verified primary can switch and removal never changes login',async()=>{
 const db=new PGlite()
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,email_change text);
   create table profiles(id uuid primary key);`)
  await db.exec(readFileSync('supabase/migrations/20261225133000_verified_secondary_contacts.sql','utf8'))
  const owner=crypto.randomUUID(),other=crypto.randomUUID()
  for(const [id,email] of [[owner,'a@example.invalid'],[other,'b@example.invalid']]){
   await db.query('insert into profiles values($1)',[id])
   await db.query('insert into auth.users values($1,$2,now(),null)',[id,email])
  }
  await db.exec('set role service_role')
  const op=(member,action,email=null,id=null,digest=null)=>db.query('select manage_member_contact($1,$2,$3,$4,$5)',[member,action,email,id,digest])
  const token='a'.repeat(64),second='b'.repeat(64)
  await assert.rejects(op(owner,'request','invalid',null,token),{code:'22023'})
  await op(owner,'request','first@example.invalid',null,token)
  await assert.rejects(op(owner,'request','second@example.invalid',null,second),{code:'PT429'})
  const rows=async()=> (await db.query('select id,verified_at,primary_contact from member_contact_emails where member_id=$1 order by email',[owner])).rows
  const first=(await rows())[0].id
  await assert.rejects(op(owner,'primary',null,first),{code:'P0002'})
  await assert.rejects(op(other,'verify',null,null,token),{code:'P0002'})
  await op(owner,'sent',null,null,token)
  await op(owner,'verify',null,null,token)
  await assert.rejects(op(owner,'verify',null,null,token),{code:'P0002'})
  await op(owner,'primary',null,first)
  await db.exec("reset role; update member_contact_mail_limits set last_sent_at=now()-interval '2 minutes'; set role service_role")
  await op(owner,'request','second@example.invalid',null,second)
  const two=(await rows())[1].id
  await db.exec("reset role; update member_contact_emails set expires_at=now()-interval '2 minutes' where verified_at is null; set role service_role")
  await assert.rejects(op(owner,'verify',null,null,second),{code:'P0002'})
  await db.exec("reset role; update member_contact_emails set expires_at=now()+interval '2 minutes' where verified_at is null; set role service_role")
  await op(owner,'verify',null,null,second)
  await op(owner,'primary',null,two)
  assert.deepEqual((await rows()).map(row=>row.primary_contact),[false,true])
  await assert.rejects(op(other,'remove',null,two),{code:'P0002'})
  await op(owner,'default')
  assert.equal((await rows()).some(row=>row.primary_contact),false)
  await op(owner,'remove',null,two)
  await op(owner,'remove',null,first)
  assert.equal((await rows()).length,0)
  const age=()=>db.exec("reset role; update member_contact_mail_limits set last_sent_at=now()-interval '2 minutes'; update member_contact_emails set attempted_at=now()-interval '2 minutes'; set role service_role")
  await age()
  const addr='retry@example.invalid'
  await op(owner,'request',addr,null,token)
  const attempt=(await db.query('select attempt_id from member_contact_emails')).rows[0].attempt_id
  await op(owner,'failed',null,null,token)
  await assert.rejects(op(owner,'verify',null,null,token),{code:'P0002'})
  await age()
  await op(owner,'retry',addr,attempt,second)
  await age()
  await assert.rejects(op(owner,'retry',addr,attempt,token),{code:'23505'})
  await assert.rejects(op(owner,'failed',null,null,token),{code:'P0002'})
  await op(owner,'sent',null,null,second)
  await op(owner,'verify',null,null,second)
  await assert.rejects(db.exec('select verification_digest from member_contact_emails'),{code:'42501'})
  await db.exec('reset role; set role authenticated')
  await assert.rejects(op(owner,'request','another@example.invalid',null,token),{code:'42501'})
  await db.exec('reset role')
  await db.query("update auth.users set email_change='next@example.invalid' where id=$1",[other])
  await db.query("update auth.users set email=email_change,email_change='' where id=$1",[other])
  const actions=(await db.query('select action from member_email_events')).rows.map(row=>row.action)
  for(const action of ['login_change_requested','login_change_confirmed','contact_request','contact_verify','contact_primary','contact_remove'])assert.ok(actions.includes(action))
  assert.equal((await db.query('select email from auth.users where id=$1',[owner])).rows[0].email,'a@example.invalid')
 } finally {await db.close()}
})
