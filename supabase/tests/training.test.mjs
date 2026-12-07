import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('versioned support schema preserves legacy history and restricts configuration, notifications and receipts',async()=>{
 const db=new PGlite()
 const file=f=>readFileSync('supabase/'+f,'utf8')
 const [member,staff,other,old]=Array.from({length:4},()=>crypto.randomUUID())
 const session=async(id,aal='aal1')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id,JSON.stringify({sub:id,aal})]);await db.exec('set role authenticated')}
 try{
  await db.exec(file('tests/fixtures/support_base_schema.sql'))
  await db.query('insert into support_conversations(id,user_id,subject) values ($1,$2,$3)',[old,member,'Existing'])
  await db.query("insert into support_messages(conversation_id,sender_id,sender_role,body) values ($1,$2,'member','Original')",[old,member])
  await db.exec("create publication supabase_realtime;create table audit_logs(staff_id uuid,action text,resource_type text,resource_id text,details jsonb)")
  for(const f of ['20261121120000_support_outbox_worker','20261121123000_support_notification_scoped_claim','20261121130000_support_gmail_inbox','20261124120000_support_staff_reply_permissions','20261203121000_support_operations','20261207120000_support_runtime','20261207121000_support_training','20261207122000_staff_support_alerts'])await db.exec(file('migrations/'+f+'.sql'))
  await db.query("insert into admin_roles values($1,'ADMIN')",[staff])
  await session(member)
  assert.deepEqual((await db.query('select body,turn_number from support_messages')).rows,[{body:'Original',turn_number:null}])
  const ticket=(await db.query('select submit_member_support_message($1,null,$2,$3) as id',[crypto.randomUUID(),'Member test','Question'])).rows[0].id
  assert.equal((await db.query('select * from support_staff_events')).rows.length,0)
  assert.equal((await db.query('select * from support_ai_settings')).rows.length,0)
  await session(staff)
  assert.equal((await db.query("update support_ai_settings set primary_provider='off' returning singleton")).rows.length,0)
  await assert.rejects(db.query("update support_knowledge_articles set answer='Unverified edit' where topic='statements'"),/privilege/)
  await session(staff,'aal2')
  await db.query("update support_knowledge_articles set answer='Reviewed revision' where topic='statements'")
  assert.equal((await db.query("select value->>'answer' as answer from support_ai_revisions where item='statements' order by id desc limit 1")).rows[0].answer,'Reviewed revision')
  assert.equal((await db.query("update support_ai_settings set primary_provider='off' returning singleton")).rows.length,1)
  assert.ok((await db.query("select id from support_ai_revisions where editor=$1",[staff])).rows.length)
  const events=(await db.query('select id,kind from support_staff_events where ticket=$1',[ticket])).rows
  assert.deepEqual(events.map(x=>x.kind).sort(),['Member message','New conversation'])
  await db.query('insert into support_staff_receipts(event_id) values($1)',[events[0].id])
  await assert.rejects(db.query('select reassign_support_case($1,$2)',[ticket,other]))
  await db.query('select reassign_support_case($1,$2)',[ticket,staff])
  // Three threads, five visible unread member messages; internal notes and staff
  // messages cannot inflate the metric. Start from a read baseline.
  await db.exec('reset role;update support_messages set read_by_support=true')
  await session(member)
  for(let i=0;i<5;i++)await db.query('select submit_member_support_message($1,$2,$3,$4)',[crypto.randomUUID(),i<3?ticket:null,i<3?null:'Additional case', 'Another question'])
  await session(staff)
  const rows=(await db.query("select c.id,count(*)::int as n from support_conversations c join support_messages m on m.conversation_id=c.id where not m.is_internal and m.sender_role='member' and not m.read_by_support group by c.id")).rows
  assert.deepEqual(rows.map(r=>r.n).sort(),[1,1,3])
  await session(other)
  assert.equal((await db.query('select * from support_staff_receipts')).rows.length,0)
  assert.equal((await db.query('select * from support_messages')).rows.length,0)
 } finally{await db.close()}
})

test('role changes only run through the service boundary and audit a verified owner change once',async()=>{
 const db=new PGlite(),owner=crypto.randomUUID(),target=crypto.randomUUID()
 try{
  await db.exec(readFileSync('supabase/tests/fixtures/support_base_schema.sql','utf8'))
  await db.exec('create table profiles(id uuid primary key);create table audit_logs(staff_id uuid,action text,resource_type text,resource_id text,details jsonb);grant select,update on profiles to service_role;grant insert on audit_logs to service_role')
  const schema=readFileSync('supabase/schema.sql','utf8')
  await db.exec(schema.slice(schema.indexOf('create or replace function public.set_admin_role'),schema.indexOf('create or replace function public.create_ledger_entry')))
  await db.exec('create unique index on admin_roles(user_id)')
  await db.exec(readFileSync('supabase/migrations/20261128205500_staff_role_function_acl.sql','utf8'))
  await db.exec(readFileSync('supabase/migrations/20261207123000_audited_staff_roles.sql','utf8'))
  await db.query('insert into profiles values($1),($2)',[owner,target])
  await db.query("insert into admin_roles values($1,'SUPER_ADMIN')",[owner])
  const change=(actor,who,prev,next)=>db.query("select change_managed_staff_role($1,$2,$3,$4,'Approved staffing change') as saved",[actor,who,prev,next])
  await db.exec('set role authenticated');await assert.rejects(change(owner,target,'NONE','ADMIN'))
  await db.exec('reset role;set role service_role')
  await assert.rejects(change(target,owner,'SUPER_ADMIN','ADMIN'))
  await assert.rejects(change(owner,owner,'SUPER_ADMIN','ADMIN'))
  await assert.rejects(change(owner,target,'NONE','SUPER_ADMIN'))
  assert.equal((await change(owner,target,'NONE','SUPPORT')).rows[0].saved,true)
  assert.equal((await change(owner,target,'NONE','SUPPORT')).rows[0].saved,false)
  await db.exec('reset role')
  assert.equal((await db.query('select staff_id from audit_logs')).rows[0].staff_id,owner)
  assert.equal((await db.query('select * from audit_logs')).rows.length,1)
 }finally{await db.close()}
})

test('forward repair restores column grants and atomic outbox retries; only verified reply staff can receipt displayed member rows',async()=>{
 const db=new PGlite(), [member,staff,other,operator,key]=Array.from({length:5},()=>crypto.randomUUID())
 const as=async(role,id='')=>{
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
  await db.exec('set role '+role)
 }
 const scalar=async(query,args=[])=>Object.values((await db.query(query,args)).rows[0])[0]
 const submit=(k=key,t=null)=>scalar('select submit_member_support_message($1,$2,$3,$4)',[k,t,t?null:'Support','Question'])
 const read=(actor,t,ids)=>scalar('select mark_staff_support_read($1,$2,$3::uuid[])',[actor,t,ids])
 try{
  await db.exec(readFileSync('supabase/tests/fixtures/support_base_schema.sql','utf8'))
  await db.exec('create publication supabase_realtime')
  for(const f of ['20261121120000_support_outbox_worker','20261121123000_support_notification_scoped_claim','20261121130000_support_gmail_inbox','20261124120000_support_staff_reply_permissions','20261207120000_support_runtime'])
   await db.exec(readFileSync('supabase/migrations/'+f+'.sql','utf8'))
  await db.query("insert into admin_roles values($1,'SUPPORT'),($2,'OPERATIONS')",[staff,operator])
  await db.exec('revoke insert(user_id,subject) on support_conversations from authenticated; revoke insert(conversation_id,sender_id,sender_role,body,is_internal,client_request_id) on support_messages from authenticated')
  await as('authenticated',member);await assert.rejects(submit(),{code:'42501'})
  await as('postgres')
  await db.exec(readFileSync('supabase/migrations/20261207124000_support_write_reconciliation.sql','utf8'))
  assert.equal(await scalar("select has_table_privilege('authenticated','support_messages','INSERT')"),false)
  assert.equal(await scalar("select has_column_privilege('authenticated','support_messages','read_by_support','UPDATE')"),false)
  await db.exec("alter table support_notification_outbox add constraint reject_test_job check(event_type<>'support_message')")
  await as('authenticated',member);await assert.rejects(submit(),{code:'23514'})
  assert.equal(await scalar('select count(*)::int from support_conversations'),0)
  await as('postgres');await db.exec('alter table support_notification_outbox drop constraint reject_test_job')
  await as('authenticated',member);const ticket=await submit()
  assert.equal(await submit(),ticket)
  const message=await scalar('select id from support_messages')
  await assert.rejects(read(staff,ticket,[message]),{code:'42501'})
  await as('authenticated',other)
  assert.equal(await scalar('select count(*)::int from support_messages'),0)
  const second=await submit(crypto.randomUUID())
  const foreign=await scalar('select id from support_messages')
  await as('service_role')
  assert.equal(await scalar('select count(*)::int from support_notification_outbox where message_id=$1',[message]),1)
  const reply=await scalar("insert into support_messages(conversation_id,sender_role,body,is_internal) values ($1,'support','internal',true) returning id",[ticket])
  for(const denied of [member,operator])await assert.rejects(read(denied,ticket,[message]),{code:'42501'})
  assert.equal(await read(staff,ticket,[message,foreign,reply]),1)
  assert.equal(await read(staff,ticket,[message]),0)
  assert.equal(await scalar('select read_by_support from support_messages where id=$1 and conversation_id=$2',[foreign,second]),false)
  assert.equal(await scalar('select read_by_support from support_messages where id=$1',[reply]),false)
  await as('authenticated',member)
  assert.deepEqual((await db.query('select id from support_messages')).rows,[{id:message}])
 }finally{await db.close()}
})
