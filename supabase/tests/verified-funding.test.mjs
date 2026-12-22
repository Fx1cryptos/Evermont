import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('funding requires an independent settlement verifier and separate approval; posting is atomic', async () => {
  const db = new PGlite()
  const member = crypto.randomUUID(), maker = crypto.randomUUID(), checker = crypto.randomUUID()
  const q = async (sql, args = []) => (await db.query(sql, args)).rows
  const read = (path) => readFileSync(path, 'utf8')
  const asUser = async (id) => {
    await db.exec('reset role')
    await q("select set_config('test.uid',$1,false)", [id])
    await db.exec('set role authenticated')
  }
  try {
    await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;")
    await db.exec(read('supabase/schema.sql').replace('create extension if not exists pgcrypto;', ''))
    await db.exec("create table transactions(id uuid,user_id uuid,account_id uuid,created_at timestamptz,amount numeric); create table demo_ledger_entries(id uuid,member_id uuid,account_id uuid,created_at timestamptz,description text,credit numeric,debit numeric);")
    await db.exec(read('supabase/migrations/20261213100000_super_admin_account_opening.sql'))
    await db.exec(read('supabase/migrations/20261213110000_verified_funding_review.sql'))
    for (const id of [member,maker,checker]) {
      await q('insert into auth.users values($1)',[id])
      await q("insert into profiles(id,email,first_name,last_name) values($1,$2,'Test','User')",[id,id+'@example.invalid'])
    }
    for (const id of [maker,checker]) await q("insert into admin_roles(user_id,role) values($1,'SUPER_ADMIN')",[id])
    await asUser(maker)
    const account = (await q("select * from create_member_checking_account($1,'USD')",[member]))[0]
    const request = (await q("select balance_decision($1,'submit','Opening funding request',null,'SETTLEMENT-001',1000,'bank-statement-001') id",[account.account_id]))[0].id
    await assert.rejects(q("select balance_decision($1,'approve','Try self approval',$2)",[account.account_id,request]))
    await assert.rejects(q("select verify_funding_receipt($1,$2,'I checked the bank statement')",[account.account_id,request]))
    await asUser(checker)
    await assert.rejects(q("select balance_decision($1,'approve','No receipt yet',$2)",[account.account_id,request]))
    await q("select verify_funding_receipt($1,$2,'Matched the receiving bank statement and settlement reference')",[account.account_id,request])
    await assert.rejects(q("select verify_funding_receipt($1,$2,'Duplicate verification attempt')",[account.account_id,request]))
    await db.exec("reset role; alter table audit_logs add constraint fixture_approval_failure check(action<>'balance_approve')")
    await asUser(checker)
    await assert.rejects(q("select balance_decision($1,'approve','Independent approval',$2)",[account.account_id,request]))
    await db.exec('reset role')
    let state=(await q('select balance::text from accounts where id=$1',[account.account_id]))[0]
    assert.equal(Number(state.balance),0)
    assert.equal((await q('select * from ledger_entries where account_id=$1',[account.account_id])).length,0)
    await db.exec('alter table audit_logs drop constraint fixture_approval_failure')
    await asUser(checker)
    await q("select balance_decision($1,'approve','Independent approval',$2)",[account.account_id,request])
    await assert.rejects(q("select balance_decision($1,'approve','Replay approval',$2)",[account.account_id,request]))
    await db.exec('reset role')
    state=(await q('select balance::text from accounts where id=$1',[account.account_id]))[0]
    assert.equal(Number(state.balance),1000)
    assert.equal((await q('select * from ledger_entries where account_id=$1',[account.account_id])).length,1)
    const requestRow=(await q('select status,created_by,decided_by from funding_reconciliations where id=$1',[request]))[0]
    assert.equal(requestRow.status,'approved')
    assert.notEqual(requestRow.created_by,requestRow.decided_by)

    // Exercise the later coordination upgrade against a populated ledger.
    await db.exec(read('supabase/migrations/20261213120000_pending_funding_intents_admin_coordination.sql'))
    await q("update admin_roles set role='ADMIN' where user_id=$1",[maker])
    await asUser(maker)
    assert.equal((await q('select * from search_account_opening_members($1)',[member+'@example.invalid']))[0].member_id,member)
    assert.equal((await q('select * from balance_review($1)',[member]))[0].account_id,account.account_id)
    assert.deepEqual(await q('select * from pending_balance_reviews(0)'),[])
    await q("select record_pending_funding_intent($1,50,'Unsettled fixture')",[account.account_id])
    assert.deepEqual(await q('select * from member_pending_funding_summary()'),[])
    await asUser(member)
    const [summary] = await q('select * from member_pending_funding_summary()')
    assert.equal(Number(summary.pending_balance),50)
    assert.equal(Number(summary.available_balance),1000)
    await assert.rejects(q('select * from pending_balance_reviews(0)'))
    await db.exec('reset role')
    assert.equal((await q('select * from ledger_entries where account_id=$1',[account.account_id])).length,1)
  } finally {
    await db.close()
  }
})
