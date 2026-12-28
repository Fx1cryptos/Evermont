import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('narrow support RPC works without direct insert grants and keeps ownership and atomic outbox',async()=>{
 const db=new PGlite()
 const a=crypto.randomUUID(),b=crypto.randomUUID(),request=crypto.randomUUID()
 const file=name=>readFileSync(name,'utf8')
 const session=async(id,role='authenticated')=>{
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
  await db.exec('set role '+role)
 }
 const submit=async(key,ticket,subject,body)=>(await db.query(
  'select public.submit_member_support_message($1,$2,$3,$4) as id',[key,ticket,subject,body])).rows[0].id
 try{
  await db.exec(file('supabase/tests/fixtures/support_base_schema.sql'))
  await db.exec(file('supabase/review/support_message_submission.sql'))
  await db.exec(`revoke insert on public.support_conversations,public.support_messages from authenticated;
   revoke insert(client_request_id) on public.support_messages from authenticated;
   create function public.fixture_enqueue() returns trigger language plpgsql security definer set search_path='' as $$
   begin
     insert into public.support_notification_outbox(conversation_id,message_id,event_type,dedupe_key)
     values(new.conversation_id,new.id,'support_message','support-message:'||new.id::text);
     return new;
   end $$;
   create trigger fixture_outbox after insert on public.support_messages for each row execute function public.fixture_enqueue();`)
  await db.exec(file('supabase/migrations/20261230100000_member_support_submission.sql'))
  assert.equal((await db.query("select has_any_column_privilege('authenticated','public.support_messages','INSERT') ok")).rows[0].ok,false)
  await session(a)
  await assert.rejects(db.query("insert into support_conversations(user_id,subject) values($1,'x')",[a]))
  const ticket=await submit(request,null,'Case','Help please')
  assert.equal(await submit(request,null,'Case','Help please'),ticket)
  await assert.rejects(submit(request,null,'Case','Changed'))
  await assert.rejects(submit(crypto.randomUUID(),null,'',''))
  assert.equal((await db.query('select count(*)::int n from support_messages')).rows[0].n,1)
  await session(b)
  assert.equal((await db.query('select * from support_messages')).rows.length,0)
  await assert.rejects(submit(crypto.randomUUID(),ticket,null,'Intrusion'))
  const second=await submit(crypto.randomUUID(),null,'Other case','Other message')
  assert.notEqual(ticket,second)
  await session('','anon')
  await assert.rejects(submit(crypto.randomUUID(),null,'Anonymous','Denied'))
  await db.exec('reset role')
  assert.equal((await db.query('select count(*)::int n from support_notification_outbox')).rows[0].n,2)
  await db.exec(`create function public.fixture_fail() returns trigger language plpgsql as $$begin raise exception 'outbox unavailable'; end $$;
   create trigger fixture_fail before insert on public.support_notification_outbox for each row execute function public.fixture_fail();`)
  await session(a)
  await assert.rejects(submit(crypto.randomUUID(),ticket,null,'Atomic failure'))
  await db.exec('reset role')
  assert.equal((await db.query("select count(*)::int n from support_messages where body='Atomic failure'")).rows[0].n,0)
  await db.query("update support_conversations set status='closed' where id=$1",[ticket])
  await session(a)
  await assert.rejects(submit(crypto.randomUUID(),ticket,null,'Closed'))
 }finally{await db.close()}
})
