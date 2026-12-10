import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('baseline denies explicit IDs; proposed RPC commits once, preserves RLS and delivers staff replies', async () => {
  const db = await PGlite.create()
  const owner = crypto.randomUUID(), other = crypto.randomUUID(), staff = crypto.randomUUID(), key = crypto.randomUUID()
  try {
    await db.exec(readFileSync('tests/fixtures/support_base_schema.sql','utf8'))
    for (const file of readdirSync('supabase/migrations').filter(f => f.includes('_support_')).sort())
      await db.exec(readFileSync('supabase/migrations/'+file,'utf8'))
    await db.query("insert into admin_roles values ($1,'SUPPORT')",[staff])
    async function login(id) {
      await db.exec('set role authenticated')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
    }
    await login(owner)
    await assert.rejects(db.query("insert into support_conversations(id,user_id,subject) values ($1,$2,'test')",[key,owner]), e=>e.code==='42501')
    await db.exec('reset role')
    await db.exec(readFileSync('supabase/review/support_message_submission.sql','utf8'))
    await login(owner)
    const submit = async () => (await db.query("select submit_member_support_message($1,null,'subject','question') as id",[key])).rows[0].id
    const id = await submit()
    assert.equal(await submit(),id)
    assert.equal((await db.query('select id from support_conversations where id=$1',[id])).rows[0].id,id)
    assert.equal((await db.query('select read_by_support from support_messages where conversation_id=$1',[id])).rows[0].read_by_support,false)
    await assert.rejects(db.query("select submit_member_support_message($1,null,'subject','different')",[key]))
    await db.exec('reset role')
    await db.exec("alter table support_messages add constraint reject_marker check (body <> 'reject-marker')")
    await login(owner)
    await assert.rejects(db.query("select submit_member_support_message($1,null,'rollback','reject-marker')",[crypto.randomUUID()]))
    assert.equal((await db.query("select count(*)::int as n from support_conversations where subject='rollback'")).rows[0].n,0)
    await login(other)
    assert.deepEqual((await db.query('select id from support_conversations')).rows,[])
    await assert.rejects(db.query("select submit_member_support_message($1,$2,null,'reply')",[crypto.randomUUID(),id]))
    await login(staff)
    assert.deepEqual((await db.query('select body from support_messages where conversation_id=$1',[id])).rows,[{body:'question'}])
    await db.query("insert into support_messages(conversation_id,sender_id,sender_role,body,is_internal) values ($1,$2,'support','response',false)",[id,staff])
    await login(owner)
    assert.equal((await db.query("select body from support_messages where conversation_id=$1 and sender_role='support'",[id])).rows[0].body,'response')
  } finally { await db.close() }
})
