import assert from 'node:assert/strict'
import test from 'node:test'
import {PGlite} from '@electric-sql/pglite'
import {admin,member,other,account,caller,open,setup,cutover,login,tickets} from './fixtures/forensic.mjs'

test('reported schema: timestamp-safe conversion, collisions, scoped openings and payment denial',async()=>{
  const db=new PGlite()
  const query=async sql=>(await db.query(sql)).rows
  const snapshot=()=>query("select to_jsonb(a)-'account_number'-'account_suffix' a,to_jsonb(l) l from accounts a join ledger l on l.account_id=a.id order by a.id")
  try {
    await db.exec(setup)
    const before=await snapshot()
    await assert.rejects(db.exec(cutover))
    await db.exec('rollback;'+login)
    await db.exec(cutover)
    assert.deepEqual(await snapshot(),before)
    await db.exec("create role inherited_reader; grant select(account_number) on accounts to inherited_reader; grant inherited_reader to authenticated")
    await assert.rejects(db.exec(cutover),/Inherited/)
    await db.exec('rollback; revoke inherited_reader from authenticated')
    assert.deepEqual(await snapshot(),before)
    // Force a reserved first candidate and then exhaust retries in isolation.
    const forced=cutover.replace('sample := (','sample := 0; -- (')
    assert.notEqual(forced,cutover)
    await assert.rejects(db.exec(forced),/allocation unavailable/)
    await db.exec('rollback')
    const retry=cutover.replace('sample := (','if attempt=1 then sample:=0; else sample := (')
      .replace('if sample >=','end if; if sample >=')
    await db.exec(retry.replace(/rollback;\s*$/,'commit;'))
    assert.deepEqual(await snapshot(),before)
    assert.equal((await query("select * from evermont_identifiers.reservations where account_id='"+account+"' and kind='legacy'")).length,3)
    await assert.rejects(db.exec("update evermont_identifiers.operator_events set actor_id=null"),/append-only/)
    await db.exec(caller(member))
    assert.equal((await query('select id,account_suffix from accounts')).length,1)
    await assert.rejects(query('select account_number from accounts'),/permission denied/)
    await assert.rejects(query(open(0)))
    for(const role of ['authenticated','service_role','reviewer']){
      await db.exec('reset role;set role '+role)
      for(const rail of ['ach','wire']){
        await assert.rejects(db.exec("insert into service_requests(service_type) values('"+rail+"')"))
        if(role!=='authenticated'){
          await assert.rejects(db.exec("update service_requests set service_type='"+rail+"' where service_type='check_deposit'"),/immutable/)
          assert.equal((await query("update service_requests set note='reviewed' where service_type='"+rail+"' returning status")).length,1)
        }
      }
      if(role==='service_role'){
        await assert.rejects(query(open(0)))
        await assert.rejects(query('select account_number from accounts'))
        await assert.rejects(db.exec("insert into accounts default values"))
      }
    }
    await db.exec(caller(admin,'aal1'))
    await assert.rejects(query(open(0)))
    await db.exec(caller())
    await assert.rejects(query(open(0).replace(member,other)))
    await assert.rejects(query(open(0,'savings')))
    for(const [i,type] of ['checking','savings','money_market'].entries()){
      await db.exec("reset role;update evermont_identifiers.authorizations set account_type='"+type+"' where evidence_id='"+tickets[i]+"';"+caller())
      const [a]=await query(open(i,type))
      assert.match(a.account_number,/^••••[0-9]{4}$/)
      await assert.rejects(query(open(i,type)))
      await db.exec("reset role;delete from accounts where id='"+a.account_id+"'")
      assert.equal((await query("select number_text from evermont_identifiers.reservations where account_id='"+a.account_id+"'")).length,1)
    }
    assert.equal((await query('select * from evermont_identifiers.operator_events')).length,4)
  }finally{await db.close()}
})
