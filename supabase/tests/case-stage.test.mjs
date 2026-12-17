import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('case stages: roles, owner projection, stale updates and staff history',async()=>{
  const db=new PGlite()
  const rows=async(sql,args=[]) => (await db.query(sql,args)).rows
  const [owner,other,staff,id]=Array.from({length:4},()=>crypto.randomUUID())
  const act=async user=>{
    await rows("select set_config('request.jwt.claim.sub',$1,false)",[user])
    await db.exec('set role authenticated')
  }
  const read=()=>rows('select * from support_case_stage($1)',[id])
  const write=(stage,rev='0',status='open')=>rows('select set_support_case_stage($1,$2,$3,$4)',[id,rev,status,stage])
  try {
    for(const path of ['tests/fixtures/support_base_schema.sql','review/20261216090000_support_boundaries.sql','review/20261215171000_support_case_stage.sql'])
      await db.exec(readFileSync('supabase/'+path,'utf8'))
    await db.exec('alter table support_conversations add human_requested boolean, add assistant_resumed boolean')
    const route=async action=>(await rows('select route_support_case($1,$2) as result',[id,action]))[0].result
    await rows("insert into support_conversations(id,user_id,subject) values($1,$2,'Fixture')",[id,owner])
    await act(other);assert.deepEqual(await read(),[])
    await act(owner);await assert.rejects(write('resolved'),/permission/)
    for(const role of ['READ_ONLY','COMPLIANCE','OPERATIONS','SUPPORT','ADMIN','SUPER_ADMIN']) {
      await db.exec('reset role;delete from admin_roles')
      await rows('insert into admin_roles values($1,$2)',[staff,role]);await act(staff)
      if(['READ_ONLY','COMPLIANCE','OPERATIONS'].includes(role)) {
        assert.equal((await read()).length,role==='OPERATIONS'?1:0)
        await assert.rejects(write('resolved'),/permission/);await assert.rejects(route('human'),/permission/);continue
      }
      const [{revision}]=await read()
      const stage={SUPPORT:'reviewing',ADMIN:'undergoing_verification',SUPER_ADMIN:'resolved_successfully'}[role]
      await write(stage,revision,role==='SUPPORT'?'open':'pending_support')
      await assert.rejects(write('pending',revision,'pending_support'),/Case changed/)
      await act(owner);assert.equal((await read())[0].stage,stage)
      await assert.rejects(rows('select * from support_case_history'),/permission/)
    }
    await db.exec('reset role')
    assert.equal((await rows('select * from support_case_history where actor=$1 and changed_at is not null',[staff])).length,3)
    await act(staff)
    await rows("select route_support_case($1,'open')",[id])
    const [{revision:rev}]=await read()
    await rows("select set_support_case_stage($1,$2,'open','reviewing','checked')",[id,rev])
    await act(other);await assert.rejects(rows("select route_support_case($1,'handoff')",[id]))
    await act(owner);await rows("select route_support_case($1,'handoff')",[id])
    assert.equal((await read())[0].stage,'reviewing')
    await assert.rejects(rows("select route_support_case($1,'resolved')",[id]))
    await act(staff)
    const beforeAI=(await read())[0].revision
    assert.deepEqual(await route('ai'),{id,status:'open'})
    assert.deepEqual(await route('human'),{id,status:'pending_support'})
    await assert.rejects(write('resolved',beforeAI,'pending_support'),/Case changed/)
    await db.exec('reset role')
    assert.deepEqual(await rows('select assigned_to,human_requested,assistant_resumed from support_conversations'),
      [{assigned_to:staff,human_requested:true,assistant_resumed:false}])
    const history=await rows('select actor,previous_stage,stage,previous_status,resulting_status,reason from support_case_history order by revision desc limit 3')
    assert.deepEqual(history,[
      [staff,'open','pending_support','Staff takeover'],
      [staff,'pending_support','open','Staff returned case to assistant'],
      [owner,'pending_support','pending_support','Member requested human support']
    ].map(([actor,previous_status,resulting_status,reason])=>({actor,previous_stage:'reviewing',stage:'reviewing',previous_status,resulting_status,reason})))
    await act(staff)
    for (const action of ['pending_member','pending_support','closed']) assert.deepEqual(await route(action),{id,status:action})
    const closed=(await read())[0]
    assert.equal(await route('ai'),null)
    assert.equal(await route('human'),null)
    await act(owner);assert.equal(await route('handoff'),null)
    assert.deepEqual((await read())[0],closed)
    await act(staff)
    await write('pending',closed.revision,'closed')
    await write('resolved',(await read())[0].revision,'pending_support')
    assert.equal((await read())[0].stage,'resolved')
    await act(owner);assert.equal((await rows("select route_support_case($1,'handoff') as result",[id]))[0].result,null)
    await db.exec('reset role')
    assert.equal((await rows("select actor from support_case_history where reason='checked'"))[0].actor,staff)
    await rows("insert into admin_roles values($1,'OPERATIONS')",[staff]);await act(staff)
    assert.deepEqual(await read(),[]);await assert.rejects(write('pending'),/permission/)
  } finally {await db.close()}
})
