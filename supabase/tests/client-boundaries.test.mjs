import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const sql = file => readFileSync(`supabase/${file}.sql`,'utf8')
const uid=()=>crypto.randomUUID()
test('review proposals: staff matrix, member isolation, trusted events and application submission',async()=>{
  const db=new PGlite()
  const rows=async(query,args=[])=>(await db.query(query,args)).rows
  const [a,b,staff,request]=[uid(),uid(),uid(),uid()]
  const as=async(id,role='authenticated')=>{
    await db.exec('reset role')
    await rows("select set_config('request.jwt.claim.sub',$1,false)",[id])
    await db.exec(`set role ${role}`)
  }
  try {
    await db.exec(sql('tests/fixtures/support_base_schema'))
    await db.exec(sql('migrations/20261124120000_support_staff_reply_permissions'))
    await db.exec(sql('review/support_message_submission'))
    await db.exec(`create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('email','fixture@example.invalid') $$;
      create table profiles(id uuid primary key,email text,username text,phone text);
      create policy fixture_profile on profiles to authenticated using(true) with check(true);
      grant select,insert,update on profiles to authenticated;
      grant select on admin_roles to authenticated;
      create policy admin_roles_select_own on admin_roles for select to authenticated using(user_id=auth.uid());
      create table card_applications(id uuid); create table verification_documents(id uuid);
      create table security_events(user_id uuid,description text);
      create table product_applications(user_id uuid,application_data jsonb,status text default 'pending',notes text,reviewed_at timestamptz,reviewed_by uuid);
      create policy own_event on security_events for select to authenticated using(user_id=auth.uid());
      create policy own_application on product_applications to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
      grant all on card_applications,verification_documents,product_applications,security_events,admin_roles to anon,authenticated;
      grant insert(description),update(description) on security_events to authenticated;
      grant update(status),insert(reviewed_by) on product_applications to authenticated;
      grant insert on security_events to service_role;
      create function public.fixture_delivery() returns trigger language plpgsql as $$begin
        insert into public.support_notification_outbox(event_type,dedupe_key) values('fixture',new.id::text); return new; end $$ security definer set search_path=pg_catalog;
      create trigger fixture_delivery after insert on support_messages for each row when (not new.is_internal) execute function fixture_delivery();`)
    for(const file of ['090000_support_boundaries','091000_client_privileges','092000_product_boundaries','093000_internal_notes','094000_profile_identity'])
      await db.exec(sql('review/20261216'+file))
    await as(a,'service_role');await rows("insert into security_events values($1,'verified')",[a])
    await as(a)
    await assert.rejects(rows("insert into profiles(id,email) values(auth.uid(),'other@example.invalid')"))
    await rows("insert into profiles(id,email) values(auth.uid(),'fixture@example.invalid')")
    await rows("update profiles set phone='fixture'")
    await assert.rejects(rows("update profiles set username='changed'"))
    await assert.rejects(rows("update profiles set email='other@example.invalid'"))
    assert.equal((await rows('select * from security_events')).length,1)
    for(const command of ["insert into security_events(description) values('untrusted')","update security_events set description='changed'",'delete from security_events',"insert into admin_roles values(auth.uid(),'ADMIN')",'delete from admin_roles']) await assert.rejects(rows(command))
    await rows("insert into product_applications(user_id,application_data) values(auth.uid(),'{}')")
    assert.equal((await rows('select status from product_applications'))[0].status,'pending')
    await assert.rejects(rows("insert into product_applications(user_id,reviewed_by) values(auth.uid(),auth.uid())"))
    await assert.rejects(rows("update product_applications set status='approved',reviewed_by=auth.uid()"))
    const send=(key,id=null)=>rows("select submit_member_support_message($1,$2,'Question','Message') as id",[key,id])
    const [{id}]=await send(request)
    assert.equal((await send(request))[0].id,id)
    await send(uid(),id)
    const note=(key,body='staff only')=>rows('select add_internal_support_note($1,$2,$3) as id',[id,key,body])
    await assert.rejects(note(uid()))
    await assert.rejects(rows("insert into support_messages(conversation_id,sender_id,sender_role,body,client_request_id) values($1,auth.uid(),'support','text','x')",[id]))
    await as(b)
    for(const t of ['support_conversations','support_messages','security_events','product_applications','profiles']) assert.deepEqual(await rows(`select * from ${t}`),[])
    await assert.rejects(send(uid(),id))
    for(const role of ['ADMIN','SUPER_ADMIN','SUPPORT','OPERATIONS','COMPLIANCE','READ_ONLY']) {
      await db.exec('reset role;delete from admin_roles')
      await rows('insert into admin_roles values($1,$2)',[staff,role]);await as(staff)
      const writer=['ADMIN','SUPER_ADMIN','SUPPORT'].includes(role)
      const viewer=writer || role==='OPERATIONS'
      assert.equal((await rows('select * from support_conversations')).length,Number(viewer))
      assert.equal((await rows('select * from support_messages where not is_internal')).length,viewer?2:0)
      await assert.rejects(rows("update product_applications set status='approved'"))
      const key=uid()
      if(writer){
        assert.equal((await note(key))[0].id,key);assert.equal((await note(key))[0].id,key)
        await assert.rejects(note(key,'changed'))
      } else {
        await assert.rejects(note(key));await assert.rejects(send(uid()))
        assert.deepEqual(await rows('select * from support_messages where is_internal'),[])
      }
    }
    await as(a);assert.equal((await rows('select * from support_messages')).length,2)
    await db.exec('reset role')
    assert.equal((await rows('select * from support_notification_outbox')).length,2)
    assert.equal((await rows("select * from support_messages where is_internal and sender_id=$1 and sender_role='support'",[staff])).length,3)
    for(const t of ['security_events','product_applications','card_applications','verification_documents','admin_roles'])
      for(const role of ['anon','authenticated'])assert.equal((await rows("select has_table_privilege($1,$2,'TRUNCATE') as allowed",[role,t]))[0].allowed,false)
    await rows("update support_conversations set status='resolved'");await as(a);await assert.rejects(send(uid(),id))
    await as(a,'anon');await assert.rejects(note(uid()))
  } finally {await db.close()}
})
