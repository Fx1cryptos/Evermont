import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const read = name => readFileSync('supabase/'+name,'utf8')
const proposal = read('tests/fixtures/account-identifiers-rehearsal.sql')
  .replace('-- REPORT_CONTRACTS',()=>read('tests/fixtures/account-report-contracts.sql'))
const financial = read('migrations/20261227160000_financial_authorization.sql')
const [admin,member,other] = Array.from({length:3},()=>crypto.randomUUID())
const [session,knownAccount,approval]=Array.from({length:3},()=>crypto.randomUUID())
const funding=read('migrations/20261213110000_verified_funding_review.sql')
const pending=read('migrations/20261213120000_pending_funding_intents_admin_coordination.sql')
const setup = `
  create temporary table fixture_approval(contracts_verified boolean,history_verified boolean,retired_count int);
  create temporary table retired_numbers(number_text text primary key,account_id uuid);
  insert into retired_numbers values('100000000099',gen_random_uuid());
  insert into retired_numbers values('100000000097','${knownAccount}'),('100000000098','${knownAccount}');
  insert into fixture_approval values(true,true,3);
  set test.uid='${admin}';
  set request.jwt.claims='{"aal":"aal2","session_id":"${session}"}';
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema fixture_authority;
  revoke all on schema fixture_authority from public,authenticated,anon,service_role;
  create table fixture_authority.operator_sessions(actor_id uuid not null,session_id uuid primary key,
    expires_at timestamptz not null,revoked_at timestamptz);
  insert into fixture_authority.operator_sessions values('${admin}','${session}',now()+interval '5 minutes',null);
  create table fixture_authority.approvals(actor_id uuid, session_id uuid primary key,
    database_login name, evidence_id uuid not null,expires_at timestamptz);
  insert into fixture_authority.approvals values('${admin}','${session}',session_user,'${approval}',now()+interval '5 minutes');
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
  update accounts set id='${knownAccount}' where account_number='100000000001';
  insert into ledger_entries(account_id,member_id,reference_id,amount,entry_type,description,balance_after)
    select id,user_id,id::text,balance,'opening_balance','fixture',balance from accounts;
  create table transactions(id uuid default gen_random_uuid(),account_id uuid references accounts(id));
  insert into transactions(account_id) select id from accounts;
  alter table transactions add column user_id uuid,add column created_at timestamptz,add column amount numeric,add column reference text;
  create table demo_ledger_entries(id uuid,created_at timestamptz,description text,debit numeric,credit numeric,account_id uuid,member_id uuid);
  ${funding.slice(funding.indexOf('create table if not exists public.funding_reconciliations'),funding.indexOf('-- Upgrade installations'))}
  alter table funding_reconciliations add column pending_intent_id uuid;
  alter table verified_funding_receipts add column request_id uuid;
  ${pending.slice(pending.indexOf('create table if not exists public.pending_funding_intents'),pending.indexOf('create index'))}
  create table service_requests(service_type text,status text default 'pending',admin_note text);
  insert into service_requests values('ach'),('wire'),('check_deposit');
  grant select,insert,update on service_requests to service_role;
  grant insert on service_requests to authenticated;
  create policy fixture_insert on service_requests for insert to authenticated with check(true);
  ${read('migrations/20261213100000_super_admin_account_opening.sql')}
  ${financial.slice(financial.indexOf('create or replace function public.require_financial_operator'),financial.indexOf('create or replace function public.search_account_opening_members'))}
  ${financial.slice(financial.indexOf('create or replace function public.balance_review('),financial.indexOf('-- The verifier must'))}
  ${financial.slice(financial.indexOf('create or replace function public.admin_pending_funding_intents('),financial.indexOf('-- An intent is linked'))}
`
const asUser=(id,aal='aal2')=>`reset role; set test.uid='${id}'; set request.jwt.claims='{"aal":"${aal}","session_id":"${session}"}'; set role authenticated;`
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
    const history=await rows("select kind,actor_id,auth_session_id,approval_id from evermont_identifiers.reservations where account_id='"+knownAccount+"'")
    assert.equal(history.filter(r=>r.kind==='legacy').length,3)
    assert.equal(history.length,4)
    assert.ok(history.every(r=>r.actor_id===admin && r.auth_session_id===session && r.approval_id===approval))
    await db.exec('set role service_role')
    for(const rail of ['ach','wire']){
      const changed=await rows("update service_requests set status='closed',admin_note='archived',service_type=service_type where service_type='"+rail+"' returning service_type")
      assert.deepEqual(changed,[{service_type:rail}])
      await assert.rejects(db.exec("update service_requests set service_type='"+rail+"' where service_type='check_deposit'"),/immutable/)
    }
    await assert.rejects(db.exec("update service_requests set service_type='ach' where service_type='wire'"),/immutable/)
    await assert.rejects(db.exec('insert into service_requests values(null)'),/disabled/)
    await db.exec("insert into service_requests values('mobile_deposit')")
    for(const rail of ['ach','wire']) await assert.rejects(db.exec("insert into service_requests values('"+rail+"')"),/External requests disabled/)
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
    assert.deepEqual(await rows("select distinct actor_id,auth_session_id,approval_id from evermont_identifiers.reservations where kind='opening'"),
      [{actor_id:admin,auth_session_id:session,approval_id:null}])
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

test('conversion needs independent operator evidence; opening needs an attributed AAL2 session',async()=>{
  const db=new PGlite()
  try {
    await db.exec(setup)
    await db.exec("set test.uid=''")
    await assert.rejects(db.exec(proposal),e=>e.code==='42501')
    await db.exec(`rollback; set test.uid='${admin}'; set request.jwt.claims='{"aal":"aal2"}'`)
    await assert.rejects(db.exec(proposal),/Missing authenticated/)
    await db.exec(`rollback; set request.jwt.claims='{"aal":"aal2","session_id":"${crypto.randomUUID()}"}'`)
    await assert.rejects(db.exec(proposal),/session not attested/)
    await db.exec(`rollback; set request.jwt.claims='{"aal":"aal2","session_id":"${session}"}';
      update fixture_authority.approvals set expires_at=now()-interval '1 minute'`)
    await assert.rejects(db.exec(proposal),/independent conversion/)
    await db.exec("rollback; update fixture_authority.approvals set expires_at=now()+interval '5 minutes'")
    await db.exec(proposal.replace(/rollback;\s*$/,'commit;'))
    await db.exec(asUser(admin))
    await assert.rejects(db.exec('select * from fixture_authority.approvals'),/permission denied/)
    await db.exec(`set request.jwt.claims='{"aal":"aal2"}'`)
    await assert.rejects(db.exec(open),/Missing authenticated/)
    await db.exec('reset role; update fixture_authority.operator_sessions set revoked_at=now()')
    await db.exec(asUser(admin))
    await assert.rejects(db.exec(open),/session not attested/)
    await assert.rejects(db.exec("update fixture_authority.operator_sessions set revoked_at=null"),/permission denied/)
  } finally {await db.close()}
})

test('direct financial reports restrict execution, mask nested fields and preserve member scope',async()=>{
  const db=new PGlite()
  const rows=async sql=>(await db.query(sql)).rows
  try {
    await db.exec(setup)
    await db.exec("create role reader; grant execute on function balance_detail(uuid,integer) to reader; grant reader to service_role")
    await assert.rejects(db.exec(proposal),/Unexpected report/)
    await db.exec('rollback; revoke execute on function balance_detail(uuid,integer) from reader')
    await db.exec(proposal.replace(/rollback;\s*$/,'commit;'))
    const [{account_number:n}]=await rows("select account_number from accounts where id='"+knownAccount+"'")
    const masked='••••'+n.slice(-4)
    await db.exec(`
      insert into admin_roles(user_id,role) values('${other}','ADMIN');
      update profiles set email='alice@example.invalid',first_name='Alice',last_name='label ${n}' where id='${member}';
      update ledger_entries set description='label ${n}',reference_id='label ${n}' where account_id='${knownAccount}';
      insert into funding_reconciliations(account_id,reference,amount,currency,evidence,reason,created_by)
        values('${knownAccount}','REF ${n}',10,'USD','label ${n}','label ${n}','${admin}');
      insert into pending_funding_intents(account_id,member_id,amount,currency,reason,created_by)
        values('${knownAccount}','${member}',10,'USD','label ${n}','${admin}');
      update pending_funding_intents set submitted_reference='ref ${n}',submitted_evidence='note ${n}';
      insert into audit_logs(staff_id,action,resource_type,resource_id,details)
        values('${admin}','label ${n}','accounts','${knownAccount}','{"private":"${n}"}');
    `)
    const calls=["select * from balance_review('Alice')",'select * from pending_balance_reviews()',
      "select balance_detail('"+knownAccount+"') detail","select * from admin_pending_funding_intents('"+knownAccount+"')"]
    const summary='select * from member_pending_funding_summary()'
    for(const role of ['anon','service_role']){
      await db.exec('reset role; set role '+role)
      for(const sql of [...calls,summary]) await assert.rejects(rows(sql),e=>e.code==='42501')
    }
    for(const actor of [member,other,admin]){
      await db.exec(asUser(actor,actor===admin?'aal1':'aal2'))
      for(const sql of calls) await assert.rejects(rows(sql),e=>e.code==='42501')
      const data=await rows(summary)
      assert.equal(data.length,actor===member?2:actor===other?1:0)
      assert.ok(!JSON.stringify(data).includes(n))
      const own=data.find(r=>r.account_id===knownAccount)
      if(actor===member){
        assert.equal(own.account_number,masked)
        assert.equal(own.intent_reason,'[redacted]')
        assert.equal(own.pending_balance,'10.00')
      }else assert.equal(own,undefined)
    }
    await db.exec(asUser(admin))
    const [search,queue,details,intents]=await Promise.all(calls.map(rows))
    for(const data of [search,queue,details]){
      assert.ok(!JSON.stringify(data).includes(n))
      assert.ok(JSON.stringify(data).includes(masked))
    }
    for(const k of ['reason','submitted_reference','submitted_evidence']) assert.equal(intents[0][k],'[redacted]')
    assert.equal(search[0].member_name,'[redacted]')
    assert.equal(queue[0].reference,'[redacted]')
    const {requests,audit,rows:activity}=details[0].detail
    for(const k of ['reference','reason','evidence']) assert.equal(requests[0][k],'[redacted]')
    for(const k of ['description','ref']) assert.equal(activity[0][k],'[redacted]')
    assert.equal(audit[0].action,'[redacted]')
    assert.ok(!('details' in audit[0]))
    assert.deepEqual(await rows("select * from balance_review('"+n+"')"),[])
  } finally {await db.close()}
})
