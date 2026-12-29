import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

// Only signatures are reported for the live receipt functions. These fixtures
// model conversation-level read semantics; they are NOT the hosted definitions.
const receipts=`
create function public.mark_support_messages_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_support_reply_staff() then raise insufficient_privilege; end if;
 update public.support_messages set read_by_support=true
 where conversation_id=p_conversation_id and not is_internal and sender_role='member';
end $$;
create function public.mark_member_support_messages_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.support_conversations where user_id=auth.uid() and id=p_conversation_id)
 then raise insufficient_privilege; end if;
 update public.support_messages set read_by_member=true
 where conversation_id=p_conversation_id and not is_internal and sender_role in ('support','system');
end $$;`

test('private message cycle survives PostgreSQL restart, receipts and role changes',async()=>{
 let db=new PGlite()
 const [owner,other,staff,key]=Array.from({length:4},()=>crypto.randomUUID())
 const file=name=>readFileSync('supabase/'+name,'utf8')
 const role=(id,dbRole='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${dbRole}`)
 const rows=async(sql,args=[])=>(await db.query(sql,args)).rows
 try{
  for(const name of ['tests/fixtures/support_base_schema.sql','review/support_message_submission.sql',
    'migrations/20261124120000_support_staff_reply_permissions.sql','migrations/20261225131000_support_private_client_boundary.sql',
    'migrations/20261230100000_member_support_submission.sql']) await db.exec(file(name))
  await db.exec(receipts)
  await db.exec(file('review/support_reply_guard.sql').replace(/rollback;\s*$/,'commit;'))
  await db.exec(`insert into admin_roles(user_id,role) values('${staff}','SUPER_ADMIN')`)
  await role(owner)
  const submit=()=>rows("select submit_member_support_message($1,null,'Help','Question') id",[key])
  const [{id}]=await submit()
  assert.deepEqual(await submit(),[{id}])
  const history=()=>rows('select body,read_by_support,read_by_member from support_messages where conversation_id=$1 order by created_at,id',[id])
  const memberRead=()=>rows('select mark_member_support_messages_read($1)',[id])
  const staffRead=()=>rows('select mark_support_messages_read($1)',[id])
  await assert.rejects(staffRead())
  await role(staff)
  assert.equal((await history()).filter(r=>!r.read_by_support).length,1)
  await staffRead()
  await role(staff,'service_role')
  const reply=()=>rows("insert into support_messages(conversation_id,sender_id,sender_role,body,read_by_support) values($1,$2,'support','Answer',true)",[id,staff])
  await reply()
  await rows("insert into support_messages(conversation_id,sender_id,sender_role,body,is_internal) values($1,$2,'support','Staff only',true)",[id,staff])
  const persisted=await db.dumpDataDir()
  await db.close()
  db=new PGlite({loadDataDir:persisted})
  await role(other)
  assert.deepEqual(await history(),[])
  await assert.rejects(memberRead())
  await role(owner)
  const messages=await history()
  assert.deepEqual(messages.map(r=>r.body),['Question','Answer'])
  assert.ok(messages[0].read_by_support)
  assert.equal(messages[1].read_by_member,false)
  await memberRead()
  await memberRead()
  await role(staff)
  assert.equal((await history())[1].read_by_member,true)
  await role(staff,'service_role')
  await rows("update support_conversations set status='closed' where id=$1",[id])
  await assert.rejects(reply(),/no longer accepts/)
  await rows("update support_conversations set status='open' where id=$1",[id])
  await rows("delete from admin_roles where user_id=$1",[staff])
  await assert.rejects(reply(),e=>e.code==='42501')
  await role(staff)
  assert.deepEqual(await history(),[])
 }finally{await db.close()}
})
