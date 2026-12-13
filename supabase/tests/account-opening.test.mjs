import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('account opening is Super Admin-only, audited, unique and zero-balance', async () => {
  const db = new PGlite()
  const member = crypto.randomUUID()
  const admin = crypto.randomUUID()
  const ordinary = crypto.randomUUID()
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
    await db.exec(read('supabase/migrations/20261213100000_super_admin_account_opening.sql'))
    for (const id of [member, admin, ordinary]) {
      await q('insert into auth.users values($1)', [id])
      await q("insert into profiles(id,email,first_name,last_name) values($1,$2,'Jerry','Logsdon')", [id, id + '@example.invalid'])
    }
    await q("insert into admin_roles(user_id,role) values($1,'SUPER_ADMIN')", [admin])
    await asUser(ordinary)
    await assert.rejects(q("select * from search_account_opening_members('Jerry')"))
    await assert.rejects(q("select * from create_member_checking_account($1,'USD')", [member]))
    await asUser(admin)
    assert.equal((await q("select * from search_account_opening_members('Jerry')")).length, 3)
    const created = (await q("select * from create_member_checking_account($1,'USD')", [member]))[0]
    assert.match(created.account_number, /^\d{12}$/)
    assert.equal(created.account_type, 'checking')
    assert.equal(created.currency, 'USD')
    assert.equal(Number(created.balance), 0)
    const second = (await q("select * from create_member_checking_account($1,'USD')", [member]))[0]
    assert.notEqual(second.account_number, created.account_number)
    await db.exec('reset role')
    const account = (await q('select * from accounts where id=$1', [created.account_id]))[0]
    assert.equal(Number(account.balance), 0)
    assert.equal((await q("select * from audit_logs where action='member_checking_account_opened'")).length, 2)
    await db.exec('grant insert on public.accounts to service_role')
    await asUser(admin)
    await db.exec('set role service_role')
    await assert.rejects(q("insert into accounts(user_id,account_number,account_type,balance,currency,status) values($1,'999999999999','checking',0,'USD','active')", [member]))
    await db.exec('reset role')
  } finally {
    await db.close()
  }
})
