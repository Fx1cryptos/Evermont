import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const sql = path => readFileSync(new URL(path,import.meta.url),'utf8')
const operations = sql('../migrations/20261203121000_support_operations.sql')
const fixture = sql('./fixtures/support_base_schema.sql')
async function session(db,id,role='authenticated') {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
  await db.exec('set role '+role)
}

test('case escalation and single-job scheduling require verified roles, preserve evidence and audit once',async()=>{
  const db=new PGlite(),member=crypto.randomUUID(),admin=crypto.randomUUID(),ops=crypto.randomUUID(),agent=crypto.randomUUID()
  const job=crypto.randomUUID(),ticket=crypto.randomUUID()
  try {
    await db.exec(fixture)
    await db.exec(sql('../migrations/20261124120000_support_staff_reply_permissions.sql'))
    await db.exec("alter table support_conversations add human_requested boolean default false,add assistant_resumed boolean default false;alter table support_notification_outbox add sent_at timestamptz;create table audit_logs(staff_id uuid,action text,resource_type text,resource_id text,details jsonb)")
    await db.exec(operations)
    await db.query("insert into admin_roles values($1,'SUPER_ADMIN'),($2,'OPERATIONS'),($3,'SUPPORT')",[admin,ops,agent])
    await db.query("insert into support_conversations(id,user_id,subject) values($1,$2,'Cards: question')",[ticket,member])
    await db.query("insert into support_notification_outbox(id,conversation_id,event_type,dedupe_key,status,attempt_count,last_error,available_at) values($1,$2,'support_message','unique','failed',2,'known error',now()+interval '1 hour')",[job,ticket])
    const retry=async(attempt=2)=>(await db.query('select request_support_job_retry($1,$2) ok',[job,attempt])).rows[0].ok
    const escalate=async()=>(await db.query('select escalate_support_case($1) ok',[ticket])).rows[0].ok
    for(const id of [member,ops]) {await session(db,id);await assert.rejects(retry());await assert.rejects(escalate())}
    await session(db,agent);await assert.rejects(retry());assert.equal(await escalate(),true)
    await session(db,admin);assert.equal(await escalate(),false);assert.equal(await retry(1),false)
    assert.equal(await retry(),true);assert.equal(await retry(),false)
    await db.exec('reset role')
    assert.deepEqual((await db.query('select status,attempt_count,last_error from support_notification_outbox')).rows,[{status:'failed',attempt_count:2,last_error:'known error'}])
    assert.deepEqual((await db.query('select priority,human_requested,assigned_to from support_conversations')).rows,[{priority:'urgent',human_requested:true,assigned_to:agent}])
    assert.equal((await db.query('select * from audit_logs')).rows.length,2)
    assert.equal((await db.query('select * from support_messages')).rows.length,0)
  } finally {await db.close()}
})
