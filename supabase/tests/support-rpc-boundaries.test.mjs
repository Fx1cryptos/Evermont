import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const sql = path => readFileSync('supabase/'+path+'.sql','utf8')
const version='20261217120000_support_rpc_boundaries'
test('Narrow column INSERT baseline: preserve member RPC, restrict six staff roles, contain rollback',async()=>{
  const db=new PGlite()
  const rows=async(query,args=[])=>(await db.query(query,args)).rows
  const [member,other,staff,key]=Array.from({length:4},()=>crypto.randomUUID())
  const act=async id=>{
    await db.exec('reset role')
    await rows("select set_config('request.jwt.claim.sub',$1,false)",[id])
    await db.exec('set role authenticated')
  }
  const checkGrants=async()=>{
    const columns=await rows(`select c.relname,a.attname from pg_class c join pg_attribute a on c.oid=a.attrelid
      where c.oid in ('support_messages'::regclass,'support_conversations'::regclass)
        and a.attnum>0 and not a.attisdropped and has_column_privilege('authenticated',c.oid,a.attnum,'INSERT')
      order by c.relname,a.attname`)
    assert.deepEqual(columns.map(c=>c.relname+'.'+c.attname),[
      'support_conversations.subject','support_conversations.user_id','support_messages.body',
      'support_messages.client_request_id','support_messages.conversation_id','support_messages.is_internal',
      'support_messages.sender_id','support_messages.sender_role'])
    assert.deepEqual(await rows(`select r.rolname,c.relname from pg_roles r cross join pg_class c
    where r.rolname in ('anon','authenticated') and c.oid in ('support_messages'::regclass,'support_conversations'::regclass)
    and (has_any_column_privilege(r.oid,c.oid,'UPDATE') or has_table_privilege(r.oid,c.oid,'INSERT,DELETE,TRUNCATE')
      or (r.rolname='anon' and has_any_column_privilege(r.oid,c.oid,'INSERT')))`),[])
    assert.equal((await rows("select prosecdef from pg_proc where oid='submit_member_support_message(uuid,uuid,text,text)'::regprocedure"))[0].prosecdef,false)
  }
  const send=(request,id=null)=>rows("select submit_member_support_message($1,$2,'Question','Message') id",[request,id])
  try {
    for(const file of ['tests/fixtures/support_base_schema','migrations/20261124120000_support_staff_reply_permissions','review/support_message_submission'])
      await db.exec(sql(file))
    await db.exec(`revoke insert on support_messages,support_conversations from authenticated;
      grant insert(subject,user_id) on support_conversations to authenticated;
      grant insert(body,client_request_id,conversation_id,is_internal,sender_id,sender_role) on support_messages to authenticated;`)
    await db.exec('create table profiles(id uuid primary key)')
    await rows('insert into profiles values($1),($2)',[member,other])
    await checkGrants()
    const rejectDrift=async(change,pattern)=>{
      await db.exec('begin;'+change)
      await assert.rejects(db.exec(sql('review/'+version).replace('begin;','')),pattern)
      await db.exec('rollback')
    }
    await rejectDrift('create policy message_member_fields on support_messages using(true)',/policy collision/)
    await rejectDrift('create function support_member_session() returns boolean language sql as $$select true$$',/helper collision/)
    for(const change of [
      'grant insert on support_messages to authenticated',
      'grant update(status) on support_conversations to authenticated',
      'grant delete on support_messages to authenticated',
      'grant truncate on support_conversations to authenticated',
    ]) await rejectDrift(change,/effective write privileges/)
    for(const change of [
      'grant insert(status) on support_conversations to authenticated',
      'grant insert(body) on support_messages to anon',
      'revoke insert(client_request_id) on support_messages from authenticated',
      'revoke insert(subject) on support_conversations from authenticated',
    ]) await rejectDrift(change,/Unexpected INSERT columns/)
    await rejectDrift('alter function submit_member_support_message(uuid,uuid,text,text) security definer',/SECURITY INVOKER/)
    await rejectDrift('drop index support_member_request_once',/support_member_request_once/)
    // Exercise the repository's original invoker, without replacing its body.
    await act(member)
    const [{id}]=await send(key)
    await db.exec('reset role')
    // Only receipts are synthetic fixtures.
    await db.exec(`
      create function mark_member_support_messages_read(uuid) returns void language sql security definer set search_path='' as $$
        update public.support_messages m set read_by_member=true where conversation_id=$1 and not is_internal
          and sender_role='support' and exists(select from public.support_conversations where id=$1 and user_id=auth.uid())
      $$;
      create function mark_support_messages_read(uuid) returns void language sql security definer set search_path='' as $$
        update public.support_messages set read_by_support=true where conversation_id=$1 and sender_role='member'
          and public.is_support_view_staff()
      $$;
      revoke execute on function mark_member_support_messages_read(uuid),mark_support_messages_read(uuid) from public,anon;
      grant execute on function mark_member_support_messages_read(uuid),mark_support_messages_read(uuid) to authenticated;`)
    await db.exec(`create function public.on_human_support_reply() returns trigger language plpgsql as
      $$begin return new; end$$;
      create trigger old_route after insert on support_messages for each row execute function on_human_support_reply();`)
    await assert.rejects(db.exec(sql('review/'+version)),/legacy routing/)
    await db.exec('rollback;drop trigger old_route on support_messages')
    await assert.rejects(db.exec(sql('review/'+version)),/Partial or unexpected routing/)
    await db.exec('rollback;drop function on_human_support_reply()')
    await checkGrants()
    await db.exec(sql('review/'+version))
    await checkGrants()
    await act(member)
    for(const [request,subject,body] of [[null,'x','ok'],[crypto.randomUUID(),'x'.repeat(121),'ok'],[crypto.randomUUID(),'ok','x'.repeat(4001)]]){
      await assert.rejects(rows('select submit_member_support_message($1,null,$2,$3)',[request,subject,body]),/Invalid support submission/)
    }
    assert.deepEqual(await rows('select status,assigned_to from support_conversations'),[{status:'open',assigned_to:null}])
    await act(crypto.randomUUID())
    await assert.rejects(send(crypto.randomUUID()))
    await db.exec('reset role')
    // Isolate the unversioned limiter from the note proposal, which must reject
    // unreviewed message INSERT triggers. No hosted threshold is assumed.
    const legacy=sql('review/member_support')
    const start=legacy.indexOf('create or replace function public.limit_member_chat_writes()')
    assert.ok(start>=0)
    await db.exec('begin;'+legacy.slice(start,legacy.lastIndexOf('commit;')))
    await act(other)
    const first=crypto.randomUUID()
    const [{id:limited}]=await send(first)
    for(let i=1;i<12;i++) await send(crypto.randomUUID(),limited)
    assert.equal((await send(first))[0].id,limited)
    await assert.rejects(send(crypto.randomUUID(),limited),/Message limit reached/)
    await db.exec('rollback')
    for(const file of ['20261215171000_support_case_stage','20261216093000_internal_notes']){
      await db.exec(sql('review/'+file))
      await checkGrants()
    }
    await act(member)
    assert.equal((await send(key))[0].id,id)
    await send(crypto.randomUUID(),id)
    const direct=(sender,role,internal,request=crypto.randomUUID())=>rows(`insert into support_messages
      (conversation_id,sender_id,sender_role,is_internal,body,client_request_id)
      values($1,$2,$3,$4,'Question',$5)`,[id,sender,role,internal,request])
    await assert.rejects(direct(member,'member',false,null))
    await assert.rejects(direct(member,'member',false,'invalid'))
    await assert.rejects(direct(member,'member',true))
    await assert.rejects(direct(member,'support',false))
    await assert.rejects(direct(other,'member',false))
    await assert.rejects(rows("insert into support_conversations(user_id,subject) values($1,'Other')",[other]))
    await assert.rejects(rows("select submit_member_support_message($1,null,'Question','Different')",[key]),/already used/)
    await act(other)
    await assert.rejects(direct(other,'member',false))
    await assert.rejects(send(crypto.randomUUID(),id))
    assert.deepEqual(await rows('select id from support_messages'),[])
    const assign=()=>rows("select route_support_case($1,'assign')",[id])
    const note=()=>rows("select add_internal_support_note($1,$2,'Private')",[id,crypto.randomUUID()])
    for(const role of ['OPERATIONS','COMPLIANCE','READ_ONLY','SUPPORT','ADMIN','SUPER_ADMIN']){
      await db.exec('reset role;delete from admin_roles')
      await rows('insert into admin_roles values($1,$2)',[staff,role])
      await act(staff)
      const manages=['SUPER_ADMIN','ADMIN','SUPPORT'].includes(role)
      const views=manages||role==='OPERATIONS'
      assert.equal((await rows('select id from support_conversations')).length,Number(views))
      assert.equal((await rows('select id from support_messages where not is_internal')).length,views?2:0)
      await assert.rejects(send(crypto.randomUUID()))
      await assert.rejects(rows("update support_conversations set status='resolved'"),/permission/)
      await assert.rejects(rows('select mark_support_messages_read($1)',[id]),/permission/)
      if(manages){
        await db.exec('begin')
        await direct(staff,'support',false)
        await db.exec('rollback')
      } else await assert.rejects(direct(staff,'support',false))
      if(manages){
        await assign()
        await note()
        assert.ok((await rows('select id from support_messages where is_internal')).length)
      } else {
        await assert.rejects(assign())
        await assert.rejects(note())
        assert.deepEqual(await rows('select id from support_messages where is_internal'),[])
      }
      await db.exec('reset role')
      assert.equal((await rows('select bool_and(read_by_support) seen from support_messages where not is_internal'))[0].seen,false)
    }
    await act(staff)
    for(const status of ['closed','resolved']){
      await rows('select route_support_case($1,$2)',[id,status])
      await act(member)
      await assert.rejects(send(crypto.randomUUID(),id))
      await assert.rejects(direct(member,'member',false))
      await act(staff)
    }
    await rows("select route_support_case($1,'open')",[id])
    await db.exec('reset role')
    await rows("insert into support_messages(conversation_id,sender_id,sender_role,body) values($1,$2,'support','Reply')",[id,staff])
    await act(other)
    await rows('select mark_member_support_messages_read($1)',[id])
    await act(member)
    assert.equal((await rows('select id from support_messages')).length,3)
    const receipt=()=>rows("select read_by_member from support_messages where sender_role='support'")
    assert.deepEqual(await receipt(),[{read_by_member:false}])
    await rows('select mark_member_support_messages_read($1)',[id])
    assert.deepEqual(await receipt(),[{read_by_member:true}])
    await db.exec('reset role')
    await assert.rejects(db.exec(sql('rollback/'+version)),/Pause dependent/)
    await db.exec('rollback')
    for(const drift of [
      'alter table support_conversations disable trigger check_support_transition',
      'alter function check_support_transition() security invoker',
      'drop index support_case_latest',
      'alter table support_case_history disable row level security',
      'drop index support_member_request_once',
      'alter policy message_read_limit on support_messages using(true)',
      'alter function support_member_session() security invoker',
      'grant insert(status) on support_conversations to authenticated'
    ]){
      await db.exec('begin;'+drift)
      await assert.rejects(db.exec(sql('rollback/'+version).replace('begin;','')),/Unexpected support version/)
      await db.exec('rollback')
    }
    for(const file of ['20261216093000_disable_internal_notes','20261215171000_disable_case_stage',version])
      await db.exec(sql('rollback/'+file))
    await checkGrants()
    assert.equal((await rows('select actor from support_case_history')).length,6)
    await act(staff)
    assert.deepEqual(await rows('select id from support_messages'),[])
    await assert.rejects(assign())
    await assert.rejects(note())
    await assert.rejects(direct(staff,'support',false))
    await assert.rejects(rows('select * from support_case_stage($1)',[id]))
    await act(member)
    assert.equal((await send(key))[0].id,id)
    await send(crypto.randomUUID(),id)
    assert.equal((await rows('select id from support_messages')).length,4)
    assert.deepEqual(await rows('select id from support_messages where is_internal'),[])
    await send(crypto.randomUUID())
    await act(other)
    assert.deepEqual(await rows('select id from support_messages'),[])
    assert.deepEqual(await rows('select id from support_conversations'),[])
  } finally { await db.close() }
})

test('reviewed legacy writers journal member, service reply and leased assistant routes once', async()=>{
  const db=new PGlite()
  const q=async(s,args=[])=>(await db.query(s,args)).rows
  const [owner,staff,lease]=Array.from({length:3},()=>crypto.randomUUID())
  try {
    for(const name of ['tests/fixtures/support_base_schema','migrations/20261124120000_support_staff_reply_permissions','review/support_message_submission'])await db.exec(sql(name))
    // Import just the legacy writers, not superseded policies or the old note writer.
    const legacy=sql('review/member_support'), knowledge=sql('review/support_knowledge')
    await db.exec(legacy.slice(legacy.indexOf('alter table'),legacy.indexOf('-- One provider')))
    await db.exec(legacy.slice(legacy.indexOf('create or replace function public.on_human'),legacy.indexOf('-- Reject replies')))
    await db.exec(`alter table support_conversations add assistant_resumed boolean not null default false;
      alter table support_messages add assistant_attempts smallint not null default 0, add assistant_lease uuid;
      create table profiles(id uuid primary key);`)
    await db.exec(knowledge.slice(knowledge.indexOf('-- Number new turns'),knowledge.indexOf(' execute function public.route_support_member_turn();'))+' execute function public.route_support_member_turn();')
    await db.exec(`revoke insert on support_messages,support_conversations from authenticated;
      grant insert(subject,user_id) on support_conversations to authenticated;
      grant insert(body,client_request_id,conversation_id,is_internal,sender_id,sender_role) on support_messages to authenticated;`)
    // Only receipts are synthetic fixtures.
    await db.exec(`
      create function mark_member_support_messages_read(uuid) returns void language sql security definer set search_path='' as $$
        update public.support_messages m set read_by_member=true where conversation_id=$1 and not is_internal
          and sender_role='support' and exists(select from public.support_conversations where id=$1 and user_id=auth.uid())
      $$;
      create function mark_support_messages_read(uuid) returns void language sql security definer set search_path='' as $$
        update public.support_messages set read_by_support=true where conversation_id=$1 and sender_role='member'
          and public.is_support_view_staff()
      $$;
      revoke execute on function mark_member_support_messages_read(uuid),mark_support_messages_read(uuid) from public,anon;
      grant execute on function mark_member_support_messages_read(uuid),mark_support_messages_read(uuid) to authenticated;`)
    await db.exec(legacy.slice(legacy.indexOf('create or replace function public.limit_member_chat_writes()'), legacy.lastIndexOf('commit;')))
    const bridge=sql('review/20261217115500_support_turn_bridge')
    for(const [change,expected] of [
      ['grant execute on function claim_support_assistant(uuid,uuid,uuid,uuid) to authenticated',/routing ACL/],
      ['alter function route_support_member_turn() security invoker',/security or signature/],
      ['alter table support_messages disable trigger route_support_member_turn',/trigger binding/],
      ['alter table support_messages drop column assistant_lease',/assistant_lease/],
      ['drop index support_message_turn',/support_message_turn/],
    ]){
      await db.exec('begin;'+change)
      await assert.rejects(db.exec(bridge.replace('begin;','')),expected)
      await db.exec('rollback')
    }
    await db.exec(bridge)
    await db.exec(sql('review/'+version))
    await db.exec(sql('review/20261215171000_support_case_stage'))
    await db.exec(sql('review/20261216093000_internal_notes'))
    await q("insert into admin_roles values($1,'SUPPORT')",[staff])
    await q("insert into profiles values($1)",[owner])
    await q("select set_config('request.jwt.claim.sub',$1,false)",[owner])
    await db.exec('set role authenticated')
    const send=async subject=>(await q("select submit_member_support_message(gen_random_uuid(),null,$1,'Help') id",[subject]))[0].id
    const ticket=await send('Cards: help')
    const ai=await send('Other')
    const [{id}]=await q('select id from support_messages where conversation_id=$1',[ai])
    await db.exec("reset role;select set_config('request.jwt.claim.sub','',false);set role service_role")
    await q("insert into support_messages(conversation_id,sender_id,sender_role,body) values($1,$2,'support','Hello')",[ticket,staff])
    const args=[ai,owner,id,lease]
    assert.equal((await q('select claim_support_assistant($1,$2,$3,$4) ok',args))[0].ok,true)
    const finish=async()=>(await q('select complete_support_assistant($1,$2,$3,$4,null) ok',args))[0].ok
    assert.equal(await finish(),true)
    assert.equal(await finish(),false)
    await db.exec('reset role')
    assert.deepEqual((await q('select actor,reason from support_case_history order by revision')).map(x=>[x.actor,x.reason]),
      [[owner,'Member turn'],[staff,'Staff reply'],[null,'Assistant handoff']])
    const snapshot=()=>q('select turn_counter,case_revision,last_message_at,(select count(*) from support_notification_outbox) jobs from support_conversations where id=$1',[ticket])
    const before=await snapshot()
    await q("select set_config('request.jwt.claim.sub',$1,false)",[staff])
    await db.exec('set role authenticated')
    const noteId=crypto.randomUUID()
    for(let i=0;i<2;i++) await q("select add_internal_support_note($1,$2,'Private')",[ticket,noteId])
    await db.exec('reset role')
    assert.deepEqual(await snapshot(),before)
    assert.equal((await q('select count(*)::int n from support_messages where is_internal'))[0].n,1)
    await db.exec(sql('rollback/20261216093000_disable_internal_notes'))
    await db.exec(sql('rollback/20261215171000_disable_case_stage'))
    await db.exec(sql('rollback/'+version))
    await q("select set_config('request.jwt.claim.sub',$1,false)",[owner])
    await db.exec('set role authenticated')
    assert.equal((await q(`select count(*)::int n from pg_trigger
      where tgrelid='support_messages'::regclass and tgenabled='D'
      and tgname in ('route_support_member_turn','on_human_support_reply')`))[0].n,2)
    for(const signature of ['record_support_turn(uuid,uuid,text)','claim_support_assistant(uuid,uuid,uuid,uuid)',
        'complete_support_assistant(uuid,uuid,uuid,uuid,text)']){
      assert.equal((await q("select has_function_privilege('service_role',$1::text,'EXECUTE') ok",[signature]))[0].ok,false)
    }
    // Two earlier member messages count against the original limiter.
    for(let i=0;i<10;i++)await q("select submit_member_support_message(gen_random_uuid(),$1,null,'Follow up')",[ticket])
    await assert.rejects(q("select submit_member_support_message(gen_random_uuid(),$1,null,'Over limit')",[ticket]),/Message limit reached/)
  }finally{await db.close()}
})
