import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
test('isolated funding review: role, evidence, independent approval, replay and atomic audit', async () => {
  const db = new PGlite(),
    [member, author, reviewer, account] = Array.from({ length: 4 }, () =>
      crypto.randomUUID(),
    )
  const q = async (s, a = []) => (await db.query(s, a)).rows
  const read = (f) => readFileSync('supabase/' + f, 'utf8')
  const who = async (id) => {
    await db.exec('reset role')
    await q("select set_config('test.uid',$1,false)", [id])
    await db.exec('set role authenticated')
  }
  const call = (action, id = null) =>
    q(
      "select balance_decision($1,$2,'fixture review',$3,'abc',15.00,'document-1') id",
      [account, action, id],
    )
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role;create schema auth; create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;",
    )
    await db.exec(
      read('schema.sql').replace(
        'create extension if not exists pgcrypto;',
        '',
      ),
    )
    await db.exec(
      'create table transactions(id uuid,user_id uuid,account_id uuid,created_at timestamptz,amount numeric);create table demo_ledger_entries(id uuid,member_id uuid,account_id uuid,created_at timestamptz,description text,credit numeric,debit numeric);',
    )
    const migration = read('review/20261129120000_balance_management.sql')
    await db.exec(migration)
    await db.exec(migration)
    for (const id of [member, author, reviewer]) {
      await q('insert into auth.users values($1)', [id])
      await q(
        "insert into profiles(id,email) values($1,'synthetic@example.invalid')",
        [id],
      )
    }
    for (const id of [author, reviewer])
      await q(
        "insert into admin_roles(user_id,role) values($1,'SUPER_ADMIN')",
        [id],
      )
    await q(
      "insert into accounts(id,user_id,account_number,account_type) values($1,$2,'fixture','checking')",
      [account, member],
    )
    await q(
      "insert into demo_ledger_entries values(gen_random_uuid(),$1,$2,now(),'fixture',100,null)",
      [member, account],
    )
    await who(member)
    await assert.rejects(call('submit'))
    await assert.rejects(q('select balance_detail($1)', [account]))
    await who(author)
    assert.equal((await q("select * from balance_review('fixture')")).length, 1)
    const request = (await call('submit'))[0].id
    await assert.rejects(call('approve', request))
    await assert.rejects(call('submit'))
    await who(reviewer)
    await assert.rejects(call('approve', request))
    await assert.rejects(
      q("select create_ledger_entry($1,$2,'manual','deposit',20,'test')", [
        account,
        member,
      ]),
    )
    await assert.rejects(
      q("select create_ledger_entry($1,$2,'withdraw','withdrawal',10,'test')", [
        account,
        member,
      ]),
      /Insufficient recorded funds/,
    )
    await assert.rejects(
      q("select create_ledger_entry($1,$2,'transfer','transfer',10,'test')", [
        account,
        member,
      ]),
      /Insufficient recorded funds/,
    )
    let detail = (await q('select balance_detail($1) d', [account]))[0].d
    assert.equal(Number(detail.recorded), 0)
    assert.equal(Number(detail.illustrative), 100)
    assert.equal(detail.requests[0].status, 'pending')
    await assert.rejects(
      q(
        "insert into verified_funding_receipts(reference,account_id,currency,amount,evidence) values('ABC',$1,'USD',15,'document-1')",
        [account],
      ),
    )
    await db.exec('reset role')
    await q(
      "insert into verified_funding_receipts(reference,account_id,currency,amount,evidence) values('ABC',$1,'USD',15,'document-1')",
      [account],
    )
    await db.exec(
      "alter table audit_logs add constraint fixture_approval_failure check(action<>'balance_approve')",
    )
    await who(reviewer)
    await assert.rejects(call('approve', request))
    detail = (await q('select balance_detail($1) d', [account]))[0].d
    assert.equal(Number(detail.recorded), 0)
    assert.equal(detail.ledger, null)
    assert.equal(detail.requests[0].status, 'pending')
    await db.exec(
      'reset role;alter table audit_logs drop constraint fixture_approval_failure',
    )
    await who(reviewer)
    await call('approve', request)
    await assert.rejects(call('approve', request))
    detail = (await q('select balance_detail($1) d', [account]))[0].d
    assert.equal(Number(detail.ledger), 15)
    assert.equal(Number(detail.recorded), 15)
    assert.equal(Number(detail.illustrative), 100)
    assert.equal(detail.requests[0].status, 'approved')
    assert.equal(detail.audit.length, 3)
    assert.deepEqual(
      detail.audit.find((a) => a.action === 'balance_approve').details.before
        .balance,
      0,
    )
    await call('review')
    const pending=(await q("select balance_decision($1,'submit','another fixture',null,'OTHER',10,'doc2') id",[account]))[0].id
    assert.equal((await q("select * from pending_balance_reviews()")).length,1)
    await who(author);await call('reject',pending)
    detail=(await q('select balance_detail($1) d',[account]))[0].d
    assert.equal(Number(detail.recorded),15)
    assert.equal(detail.requests.find(r=>r.id===pending).status,'rejected')
    assert.equal(detail.audit.filter(a=>['balance_reject','balance_review'].includes(a.action)).length,2)
    await db.exec('reset role')
    await q("insert into admin_roles(user_id,role) values($1,'ADMIN')",[member])
    await who(member);await assert.rejects(call('review'));await assert.rejects(q('select * from pending_balance_reviews()'))
  } finally {
    await db.close()
  }
})
