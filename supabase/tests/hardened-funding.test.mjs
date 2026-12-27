import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

for (const upgrade of [false,true]) test((upgrade?'Upgrade: ':'Fresh: ')+'funding requires an independent settlement verifier and separate approval; posting is atomic', async () => {
  const db = new PGlite()
  const member = crypto.randomUUID(), maker = crypto.randomUUID(), checker = crypto.randomUUID()
  const q = async (sql, args = []) => (await db.query(sql, args)).rows
  const read = (path) => readFileSync(path, 'utf8')
  const asUser = async (id) => {
    await db.exec('reset role')
    await q("select set_config('test.uid',$1,false)", [id])
    await db.exec(`set request.jwt.claims='{"aal":"aal2"}'; set role authenticated`)
  }
  try {
    await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;")
    await db.exec(read('supabase/schema.sql').replace('create extension if not exists pgcrypto;', ''))
    await db.exec("create table transactions(id uuid,user_id uuid,account_id uuid,created_at timestamptz,amount numeric); create table demo_ledger_entries(id uuid,member_id uuid,account_id uuid,created_at timestamptz,description text,credit numeric,debit numeric);")
    await db.exec(read('supabase/migrations/20261213100000_super_admin_account_opening.sql'))
    await db.exec(read('supabase/migrations/20261213110000_verified_funding_review.sql'))
    await db.exec(read('supabase/migrations/20261213120000_pending_funding_intents_admin_coordination.sql'))
    const migration=read('supabase/migrations/20261227160000_financial_authorization.sql')
    if (!upgrade) await db.exec(migration)
    const approver=crypto.randomUUID()
    for (const id of [member,maker,checker,approver]) {
      await q('insert into auth.users values($1)',[id])
      await q("insert into profiles(id,email,first_name,last_name) values($1,$2,'Test','User')",[id,id+'@example.invalid'])
    }
    for (const id of [maker,checker,approver]) await q("insert into admin_roles(user_id,role) values($1,'SUPER_ADMIN')",[id])
    if (upgrade) {
      await asUser(maker)
      const old=(await q("select * from create_member_checking_account($1,'USD')",[checker]))[0]
      await db.exec('reset role')
      await db.exec(migration)
      assert.equal((await q('select currency from accounts where id=$1',[old.account_id]))[0].currency,'USD')
    }
    await asUser(maker)
    const account = (await q("select * from create_member_checking_account($1,'USD')",[member]))[0]
    await db.exec(`set request.jwt.claims='{"aal":"aal1"}'`)
    await assert.rejects(q("select balance_decision($1,'submit','Reason',null,'A',1,'proof')",[account.account_id]),{code:'42501'})
    await asUser(member)
    assert.equal((await q('select id from accounts')).length,1)
    await asUser(maker)
    const other=(await q("select * from create_member_checking_account($1,'EUR')",[checker]))[0]
    await asUser(member)
    assert.equal((await q("select id from accounts where id=$1",[other.account_id])).length,0)
    await asUser(maker)
    const request = (await q("select balance_decision($1,'submit','Opening funding request',null,'SETTLEMENT-001',1000,'bank-statement-001') id",[account.account_id]))[0].id
    await assert.rejects(q("select balance_decision($1,'approve','Try self approval',$2)",[account.account_id,request]))
    await assert.rejects(q("select verify_funding_receipt($1,$2,'I checked the bank statement')",[account.account_id,request]))
    await asUser(checker)
    await assert.rejects(q("select balance_decision($1,'approve','No receipt yet',$2)",[account.account_id,request]))
    await q("select verify_funding_receipt($1,$2,'Matched the receiving bank statement and settlement reference')",[account.account_id,request])
    await assert.rejects(q("select verify_funding_receipt($1,$2,'Duplicate verification attempt')",[account.account_id,request]))
    await assert.rejects(q("select balance_decision($1,'approve','Verifier cannot approve',$2)",[account.account_id,request]))
    await db.exec("reset role; alter table audit_logs add constraint fixture_approval_failure check(action<>'balance_approve')")
    await asUser(approver)
    await assert.rejects(q("select balance_decision($1,'approve','Independent approval',$2)",[account.account_id,request]))
    await db.exec('reset role')
    let state=(await q('select balance::text from accounts where id=$1',[account.account_id]))[0]
    assert.equal(Number(state.balance),0)
    assert.equal((await q('select * from ledger_entries where account_id=$1',[account.account_id])).length,0)
    await db.exec('alter table audit_logs drop constraint fixture_approval_failure')
    await asUser(approver)
    await q("select balance_decision($1,'approve','Independent approval',$2)",[account.account_id,request])
    await assert.rejects(q("select balance_decision($1,'approve','Replay approval',$2)",[account.account_id,request]))
    await db.exec('reset role')
    state=(await q('select balance::text from accounts where id=$1',[account.account_id]))[0]
    assert.equal(Number(state.balance),1000)
    assert.equal((await q('select * from ledger_entries where account_id=$1',[account.account_id])).length,1)
    const requestRow=(await q('select status,created_by,decided_by from funding_reconciliations where id=$1',[request]))[0]
    assert.equal(requestRow.status,'approved')
    assert.notEqual(requestRow.created_by,requestRow.decided_by)
    await q("insert into admin_roles(user_id,role) values($1,'ADMIN')",[member])
    await asUser(member)
    const post=(kind,amount)=>q("select create_ledger_entry($1,$2,'TEST',$3,$4,'fixture')",[account.account_id,member,kind,amount])
    for(const kind of ['fee','withdrawal','transfer','interest','deposit','opening_balance'])
      await assert.rejects(post(kind,1),{code:'42501'})
    await assert.rejects(q("select balance_decision($1,'submit','Reason',null,'B',1,'proof')",[account.account_id]),{code:'42501'})
    await assert.rejects(q("update accounts set balance=1"),{code:'42501'})
    await assert.rejects(q("delete from ledger_entries"),{code:'42501'})
    const record=()=>q("select record_pending_funding_intent($1,20,'Review') as id",[account.account_id])
    await assert.rejects(record(),{code:'42501'})
    await assert.rejects(q("select * from create_member_checking_account($1,'USD')",[member]),{code:'42501'})
    await asUser(maker)
    const intent=(await record())[0].id
    await assert.rejects(post('interest',1),{code:'42501'})
    await assert.rejects(q("select balance_decision($1,'submit','Replay',null,' settlement-001 ',1,'proof')",[other.account_id]),{code:'23505'})
    const summary=()=>q('select * from member_pending_funding_summary()')
    assert.equal((await summary()).length,0)
    const pending=(await q("select submit_pending_funding_for_verification($1,'SETTLEMENT-002','statement-002','Review') as id",[intent]))[0].id
    await asUser(member)
    assert.equal(Number((await summary())[0].pending_balance),20)
    assert.equal(Number((await summary())[0].available_balance),1000)
    await asUser(checker)
    await q("select verify_funding_receipt($1,$2,'Matched statement and reference')",[account.account_id,pending])
    await asUser(approver)
    await q("select balance_decision($1,'approve','Independent approval',$2)",[account.account_id,pending])
    await asUser(member)
    assert.equal(Number((await summary())[0].pending_balance),0)
    assert.equal(Number((await summary())[0].available_balance),1020)
    const original=(await q("select id from ledger_entries where reference_id='SETTLEMENT-001'"))[0].id
    const reverse=()=>q("select reverse_completed_ledger_entry($1,'Correct original')",[original])
    await assert.rejects(reverse(),{code:'42501'})
    await asUser(approver)
    await db.exec('reset role')
    // Exercise the private helper as its owner, independently of client ACL denial.
    for(const kind of ['withdrawal','fee','transfer'])
      await assert.rejects(post(kind,1021),/Insufficient recorded funds/)
    await assert.rejects(post('interest',10),/supported posting type/)
    await asUser(approver)
    await reverse()
    await assert.rejects(reverse())
    await db.exec('reset role')
    assert.equal(Number((await q('select balance from accounts where id=$1',[account.account_id]))[0].balance),20)
    assert.equal((await q("select id from ledger_entries where id=$1 and status='completed'",[original])).length,1)
    assert.equal((await q("select id from ledger_entries where category='reversal' and debit=1000")).length,1)
    await assert.rejects(q('delete from ledger_entries where id=$1',[original]),/immutable/)
    await assert.rejects(q("update accounts set currency='EUR' where id=$1",[account.account_id]),/immutable/)
    await asUser(maker)
    const again=(await record())[0].id
    const submit=()=>q("select submit_pending_funding_for_verification($1,'REJECTED','statement','Evidence') as id",[again])
    await asUser(checker)
    await assert.rejects(submit(),/original maker/)
    await asUser(maker)
    const rejected=(await submit())[0].id
    await asUser(checker)
    await q("select verify_funding_receipt($1,$2,'Checked the original statement')",[account.account_id,rejected])
    await asUser(approver)
    await q("select balance_decision($1,'reject','Reconcile mismatch',$2)",[account.account_id,rejected])
    await asUser(maker)
    await assert.rejects(submit(),{code:'23505'})
    await db.exec('reset role')
    for(const role of ['service_role','authenticated','anon']){
      const [acl]=await q("select has_function_privilege($1::name,'public.create_ledger_entry(uuid,uuid,text,text,numeric,text,text,text)','execute') allowed",[role])
      assert.equal(acl.allowed,false)
    }
  } finally {
    await db.close()
  }
})
