import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const sql = path => readFileSync(new URL(path,import.meta.url),'utf8')
const history = sql('../migrations/20261203120000_member_activity_page.sql')
const operations = sql('../migrations/20261203121000_support_operations.sql')
const fixture = sql('./fixtures/support_base_schema.sql')
async function session(db,id,role='authenticated') {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
  await db.exec('set role '+role)
}

test('bounded history preserves both sources, ledger precedence before filters, decimal precision and member ownership',async()=>{
  const db=new PGlite(),owner=crypto.randomUUID(),other=crypto.randomUUID(),a=crypto.randomUUID(),b=crypto.randomUUID()
  try {
    await db.exec(fixture)
    await db.exec('create table accounts(id uuid primary key,user_id uuid); create table ledger_entries(id uuid primary key,account_id uuid,member_id uuid,created_at timestamptz,amount numeric,credit numeric,description text,is_demo boolean); grant select on accounts,ledger_entries to authenticated')
    await db.query('insert into accounts values ($1,$2),($3,$4)',[a,owner,b,other])
    await db.query("insert into ledger_entries select gen_random_uuid(),$1,$2,'2026-01-01',i,i,'deposit',false from generate_series(1,15)i",[a,owner])
    await db.query("insert into ledger_entries values(gen_random_uuid(),$1,$2,now(),10,10,'foreign',false),(gen_random_uuid(),$3,$2,now(),21,21,'demo',true)",[b,owner,a])
    await db.exec(history)
    const page=async(n,search='',sort='newest',side=null)=>(await db.query('select * from member_activity_page($1,null,$2,null,$3,null,null,$4)',[n,search,side,sort])).rows
    await session(db,owner)
    const first=await page(0), second=await page(1)
    assert.equal(first.length,11);assert.equal(second.length,5)
    assert.equal(first[10].id,second[0].id);assert.equal(new Set([...first,...second].map(x=>x.id)).size,15)
    await session(db,other);assert.deepEqual(await page(0),[])
    await session(db,owner,'anon');await assert.rejects(page(0),/permission denied/)
    await db.exec('reset role;create table transactions(id uuid primary key,account_id uuid,user_id uuid,created_at timestamptz,amount numeric,direction text,description text);grant select on transactions to authenticated')
    await db.query("insert into transactions values($1,$2,$3,now(),1,'in','shadow'),(gen_random_uuid(),$2,$3,now(),9007199254740993.25,'out','outgoing')",[first[0].id,a,owner])
    await session(db,owner)
    assert.deepEqual(await page(0,'shadow'),[])
    const rows=await page(0,'','highest','debit')
    assert.deepEqual(rows.map(r=>[r.source,r.amount,r.description]),[['transactions','9007199254740993.25','outgoing']])
    assert.equal((await page(0,'deposit','lowest','credit'))[0].amount,'1')
    await assert.rejects(page(-1),/Invalid history filter/)
    await db.exec('reset role;alter table ledger_entries add column is_sample boolean;alter table transactions add column "isSample" boolean')
    await db.exec(sql('../migrations/20261225134000_filter_sample_activity.sql'))
    await db.query('update ledger_entries set is_sample=true where id=$1',[first[0].id])
    await db.exec(`update transactions set "isSample"=true where description='outgoing'`)
    await session(db,owner)
    assert.equal((await page(0,'shadow')).length,1)
    assert.deepEqual(await page(0,'outgoing'),[])
    assert.equal((await page(1,'deposit')).length,4)
    await db.exec('reset role')
    await db.query("insert into ledger_entries(id,account_id,member_id,created_at,description) values(gen_random_uuid(),$1,$2,now(),'  [DeMo] deposit')",[a,owner])
    await db.query("insert into transactions(id,account_id,user_id,created_at,description) values(gen_random_uuid(),$1,$2,now(),'[DEMO] deposit')",[a,owner])
    await db.exec(sql('../migrations/20261230103000_exclude_legacy_activity.sql'))
    await session(db,owner)
    assert.deepEqual(await page(0,'demo'),[])
    assert.equal((await page(1,'deposit')).length,4)
    await session(db,other)
    assert.deepEqual(await page(0),[])
  } finally {await db.close()}
})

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
    const runtime=sql('../migrations/20261207120000_support_runtime.sql')
    await db.exec(runtime.slice(runtime.indexOf('create or replace function public.can_edit_support_knowledge'),runtime.indexOf('grant execute on function public.can_edit_support_knowledge')))
    const staff=sql('../migrations/20261207122000_staff_support_alerts.sql')
    await db.exec(staff.slice(staff.indexOf('create function public.reassign_support_case'),staff.indexOf('grant execute on function public.reassign_support_case')))
    await db.exec(sql('../migrations/20261230104000_version_support_actions.sql'))
    const version=(await db.query('select updated_at::text as stamp from support_conversations')).rows[0].stamp
    const route=async(action='reassign')=>(await db.query('select route_support_case($1,$2,$3,null) ok',[ticket,version,action])).rows[0].ok
    for(const id of [member,ops,agent]) {
      await session(db,id)
      await assert.rejects(route(),/insufficient_privilege|permission denied/)
    }
    await session(db,admin)
    await assert.rejects(escalate(),/permission denied/)
    assert.equal(await route(),true)
    assert.equal(await route(),false)
    assert.equal(await route('escalate'),false)
    await db.exec('reset role')
    assert.equal((await db.query('select assigned_to from support_conversations')).rows[0].assigned_to,null)
    assert.equal((await db.query('select * from audit_logs')).rows.length,3)
  } finally {await db.close()}
})
