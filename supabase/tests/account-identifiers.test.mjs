import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const read = name => readFileSync('supabase/'+name,'utf8')
const proposal = read('tests/fixtures/account-identifiers-rehearsal.sql')
const financial = read('migrations/20261227160000_financial_authorization.sql')
const [admin,member,other] = Array.from({length:3},()=>crypto.randomUUID())
const setup = `
  create temporary table fixture_approval(contracts_verified boolean,history_verified boolean,retired_count int);
  create temporary table retired_numbers(number_text text primary key,account_id uuid);
  insert into retired_numbers values('100000000099',gen_random_uuid());
  insert into fixture_approval values(true,true,1);
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
  grant usage on schema auth to authenticated;
  ${read('schema.sql').replace('create extension if not exists pgcrypto;', '')}
  insert into auth.users values('${admin}'),('${member}'),('${other}');
  insert into profiles(id,email) select id,id||'@example.invalid' from auth.users;
  insert into admin_roles(user_id,role) values('${admin}','SUPER_ADMIN');
  insert into accounts(user_id,account_number,account_type,status,balance) values
    ('${member}','100000000001','checking','active',123.45),
    ('${member}','100000000002','savings','inactive',0),
    ('${other}','100000000003','money_market','frozen',77);
  insert into ledger_entries(account_id,member_id,reference_id,amount,entry_type,description,balance_after)
    select id,user_id,id::text,balance,'opening_balance','fixture',balance from accounts;
  create table transactions(id uuid default gen_random_uuid(),account_id uuid references accounts(id));
  insert into transactions(account_id) select id from accounts;
  create table service_requests(service_type text);
  insert into service_requests values('ach');
  grant select,insert,update on service_requests to service_role;
  grant insert on service_requests to authenticated;
  create policy fixture_insert on service_requests for insert to authenticated with check(true);
  ${read('migrations/20261213100000_super_admin_account_opening.sql')}
  ${financial.slice(financial.indexOf('create or replace function public.require_financial_operator'),financial.indexOf('create or replace function public.search_account_opening_members'))}
`
const asUser=(id,aal='aal2')=>`reset role; set test.uid='${id}'; set request.jwt.claims='{"aal":"${aal}"}'; set role authenticated;`
const open=`select * from create_member_checking_account('${member}','USD')`

test('number conversion rolls back, preserves history and permanently reserves old and future identifiers', async()=>{
  const db=new PGlite()
  const rows=async sql=>(await db.query(sql)).rows
  const snapshot=()=>rows("select to_jsonb(a)-'account_number'-'account_suffix' as account,to_jsonb(l) as ledger,to_jsonb(t) as activity from accounts a join ledger_entries l on l.account_id=a.id join transactions t on t.account_id=a.id order by a.id")
  try {
    await db.exec(setup)
    const before=await snapshot()
    const old=await rows('select id,account_number from accounts order by id')
    await db.exec(read('review/verify_account_contract.sql'))
    // Simulate a stricter deployed guard without removing any of its authorization.
    const guard=financial.slice(financial.indexOf('create or replace function public.guard_account_opening'),financial.indexOf('revoke all on function public.guard_account_opening'))
    await db.exec(guard.replace('  perform public.require_financial_operator();',
      "  perform public.require_financial_operator(); if new.account_number is null then raise exception 'Missing number'; end if;"))
    await db.exec('create view legacy_report as select account_number from accounts')
    await assert.rejects(db.exec(proposal),/dependency/)
    await db.exec('rollback; drop view legacy_report')
    await db.exec("update fixture_approval set history_verified=false")
    await assert.rejects(db.exec(proposal),/Incomplete inventory/)
    await db.exec("rollback; update fixture_approval set history_verified=true")
    // A late failure after the backfill must roll back every row and all DDL.
    await db.exec('create role inherited_reader; grant select(account_number) on accounts to inherited_reader; grant inherited_reader to authenticated')
    await assert.rejects(db.exec(proposal),/Inherited account/)
    await db.exec('rollback; revoke inherited_reader from authenticated')
    assert.deepEqual(await rows('select id,account_number from accounts order by id'),old)
    assert.deepEqual(await snapshot(),before)
    await db.exec(proposal)
    assert.deepEqual(await rows('select id,account_number from accounts order by id'),old)
    assert.deepEqual(await snapshot(),before)
    await db.exec('create table dependent(n text references accounts(account_number))')
    await assert.rejects(db.exec(proposal),/dependency/)
    await db.exec('rollback; alter table dependent drop constraint dependent_n_fkey')
    await db.exec(proposal.replace(/rollback;\s*$/,'commit;'))
    assert.deepEqual(await snapshot(),before)
    assert.deepEqual(await rows("select a.id,r.previous_number account_number from accounts a join evermont_identifiers.reservations r on r.number_text=a.account_number and r.account_id=a.id order by a.id"),old)
    assert.deepEqual((await rows("select tgname from pg_trigger where tgrelid='accounts'::regclass and not tgisinternal and tgtype & 4 = 4 order by tgname")).map(x=>x.tgname),['aa_assign_account_number','accounts_super_admin_opening_guard'])
    await assert.rejects(db.exec("delete from evermont_identifiers.reservations"),/append-only/)
    assert.equal((await rows("select * from evermont_identifiers.reservations where number_text='100000000099'")).length,1)
    await db.exec('set role service_role')
    for(const rail of ['ach','wire']) await assert.rejects(db.exec("insert into service_requests values('"+rail+"')"),/deposit_requests_only/)
    await assert.rejects(db.exec("update service_requests set service_type='check_deposit'"),/immutable/)
    await assert.rejects(rows('select * from evermont_identifiers.reservations'))
    await db.exec('reset role')
    const numbers=await rows('select account_number from accounts')
    assert.equal((await rows('select id from accounts where account_suffix is distinct from right(account_number,4)')).length,0)
    for(const {account_number:n} of numbers){
      assert.match(n,/^[1-9][0-9]{11}$/)
      assert.ok(!old.some(a=>a.account_number===n))
    }
    await assert.rejects(db.exec("update accounts set account_number='100000000001'"),/immutable/)
    await assert.rejects(db.exec("update accounts set id=gen_random_uuid()"),/immutable/)
    await assert.rejects(db.exec("insert into evermont_identifiers.reservations(number_text,account_id,kind) values ('100000000001',gen_random_uuid(),'legacy')"),/duplicate key/)
    assert.deepEqual(await rows('select official_aba,verification,ach_enabled,wire_enabled from evermont_identifiers.institution_routing'),[{official_aba:null,verification:'pending',ach_enabled:false,wire_enabled:false}])
    for(const rail of ['ach','wire']) await assert.rejects(db.exec('update evermont_identifiers.institution_routing set '+rail+'_enabled=true'),/constraint/)
    await db.exec(asUser(member))
    assert.equal((await rows('select id,account_suffix from accounts')).length,2)
    await assert.rejects(rows('select account_number from accounts'),/permission denied/)
    await assert.rejects(rows(open))
    await assert.rejects(rows('select * from evermont_identifiers.reservations'))
    for(const rail of ['ach','wire']) await assert.rejects(db.exec("insert into service_requests values('"+rail+"')"),/row-level security/)
    await db.exec("insert into service_requests values('check_deposit')")
    await db.exec(asUser(admin,'aal1'))
    await assert.rejects(rows(open))
    await db.exec(asUser(admin))
    await assert.rejects(rows('select account_number from accounts'),/permission denied/)
    await db.exec("reset role; alter table audit_logs add constraint reject_audit check(false) not valid")
    await db.exec(asUser(admin))
    await assert.rejects(rows(open),/reject_audit/)
    await db.exec('reset role; alter table audit_logs drop constraint reject_audit')
    assert.equal((await rows('select id from accounts')).length,3)
    assert.equal((await rows("select number_text from evermont_identifiers.reservations where kind='opening'")).length,0)
    await db.exec(asUser(admin))
    const results=await Promise.all(Array.from({length:8},()=>rows(open)))
    await db.exec('reset role')
    const issued=await rows("select id,account_number,user_id from accounts where id not in (select account_id from ledger_entries)")
    assert.equal(new Set(issued.map(a=>a.account_number)).size,8)
    for(const [a] of results){
      const actual=issued.find(row=>row.id===a.account_id)
      assert.equal(actual.user_id,member)
      assert.match(actual.account_number,/^[1-9][0-9]{11}$/)
      assert.equal(a.account_number,'••••'+actual.account_number.slice(-4))
    }
    assert.equal((await rows("select * from audit_logs where details ? 'account_last4' and not details ? 'account_number'")).length,8)
    const deleted=issued[0]
    await db.query('delete from accounts where id=$1',[deleted.id])
    assert.equal((await db.query('select account_id from evermont_identifiers.reservations where number_text=$1',[deleted.account_number])).rows[0].account_id,deleted.id)
    await assert.rejects(db.query("insert into evermont_identifiers.reservations(number_text,account_id,kind) values ($1,gen_random_uuid(),'legacy')",[deleted.account_number]),/duplicate key/)
    await db.exec("set app.account_opening_actor='"+admin+"'")
    for(const type of ['checking','savings','money_market']){
      const [a]=await rows("insert into accounts(user_id,account_type) values('"+member+"','"+type+"') returning account_number")
      assert.match(a.account_number,/^[1-9][0-9]{11}$/)
    }
    await assert.rejects(db.exec("insert into accounts(user_id,account_type,account_number) values('"+member+"','checking','100000000001')"),/Explicit/)
  } finally {await db.close()}
})
