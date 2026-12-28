import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createServer } from 'vite'

// Load the same NodeNext .js -> TypeScript module graph as the API contract tests.
const loader = await createServer({configFile:false,envFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false,watch:null}})
const { canManageSupport, canViewSupport } = await loader.ssrLoadModule('/api/_lib/support.ts')
await loader.close()

const migration = readFileSync('supabase/migrations/20261124120000_support_staff_reply_permissions.sql', 'utf8')

test('OPERATIONS can view support but cannot reply', () => {
  const operations = { id: 'operations-user', role: 'OPERATIONS' }
  assert.equal(canViewSupport(operations), true)
  assert.equal(canManageSupport(operations), false)
})

test('only SUPER_ADMIN, ADMIN, and SUPPORT can manage support', () => {
  for (const role of ['SUPER_ADMIN', 'ADMIN', 'SUPPORT']) {
    const staff = { id: `${role.toLowerCase()}-user`, role }
    assert.equal(canViewSupport(staff), true)
    assert.equal(canManageSupport(staff), true)
  }
})

test('COMPLIANCE, READ_ONLY, and non-staff cannot access support', () => {
  for (const role of ['COMPLIANCE', 'READ_ONLY', undefined]) {
    const user = { id: `${role ?? 'member'}-user`, role }
    assert.equal(canViewSupport(user), false)
    assert.equal(canManageSupport(user), false)
  }
})

test('migration replaces broad staff policy with separate read and reply policies', () => {
  assert.match(migration, /drop policy if exists support_messages_staff_all/i)
  assert.match(migration, /create policy support_messages_staff_select[\s\S]*?for select/i)
  assert.match(migration, /create policy support_messages_staff_insert[\s\S]*?for insert/i)
  assert.doesNotMatch(migration, /create policy[\s\S]*?for\s+(?:all|update|delete)\b/i)
  assert.match(migration, /'SUPER_ADMIN', 'ADMIN', 'OPERATIONS', 'SUPPORT'/)
  assert.match(migration, /'SUPER_ADMIN', 'ADMIN', 'SUPPORT'/)
})


test('realtime inserts coalesce into a fresh authorized read and unsubscribe drops pending refreshes',async()=>{
 const {subscribeToInbox}=await import('../src/lib/supportRealtime.ts')
 let onInsert,reads=0,removed=false
 const channel={on(_kind,filter,callback){if(filter.table==='support_messages' && filter.event==='INSERT')onInsert=callback;return this},subscribe(){return this}}
 const stop=subscribeToInbox({channel:()=>channel,removeChannel:c=>{assert.equal(c,channel);removed=true}},'staff',()=>reads++)
 onInsert();onInsert();await new Promise(resolve=>setTimeout(resolve,200));assert.equal(reads,1)
 onInsert();stop();onInsert();await new Promise(resolve=>setTimeout(resolve,200));assert.equal(reads,1);assert.ok(removed)
})

test('member realtime subscriptions scope events and recover persisted changes after reconnect', async () => {
  const {watchSupport} = await import('../src/lib/supportRealtime.ts')
  for (const {ticket,tickets} of [
    {ticket:undefined,tickets:[]},
    {ticket:undefined,tickets:['ticket-a','ticket-b']},
    {ticket:'ticket-a',tickets:[]},
  ]) {
    const filters = []
    let joined, reads = 0
    const channel = {
      on(_, filter) { filters.push(filter); return this },
      subscribe(cb) { joined = cb; return this },
    }
    const stop = watchSupport({ channel: () => channel, removeChannel() {} },
      { owner: 'member-a', ticket, tickets }, () => ++reads)
    assert.equal(filters.length,2 + (ticket ? 2 : tickets.length * 2))
    for (const f of filters) {
      assert.ok(['INSERT','UPDATE'].includes(f.event))
      if(f.table==='support_messages') assert.ok((ticket ? ['ticket-a'] : tickets).includes(f.filter?.slice('conversation_id=eq.'.length)))
      else assert.equal(f.filter,ticket?'id=eq.ticket-a':'user_id=eq.member-a')
    }
    for (let n = 1; n <= 2; n++) {
      joined('SUBSCRIBED')
      await new Promise(r => setTimeout(r, 180))
      assert.equal(reads,n)
    }
    stop()
  }
})

test('member inbox never creates an unfiltered support message subscription',async()=>{
 const {watchSupport}=await import('../src/lib/supportRealtime.ts')
 const filters=[]
 const channel={on(_,filter){filters.push(filter);return this},subscribe(){return this}}
 const stop=watchSupport({channel:()=>channel,removeChannel(){}},{owner:'member-a',tickets:[]},()=>{})
 assert.ok(filters.every(f=>f.table!=='support_messages'))
 stop()
})

test('opening another staff thread while the old channel is leaving keeps the new subscription', async () => {
  const {subscribeToInbox} = await import('../src/lib/supportRealtime.ts')
  const topics = new Map()
  let finishLeaving, oldReads = 0, newReads = 0
  const client = {
    channel(topic) {
      if (!topics.has(topic)) topics.set(topic, {
        topic, on(_,filter,cb) { if (filter.table==='support_messages') this.changed=cb; return this },
        subscribe() {},
      })
      return topics.get(topic)
    },
    removeChannel(channel) { return new Promise(resolve => {
      finishLeaving = () => { topics.delete(channel.topic); resolve('ok') }
    }) },
  }
  const stopOld = subscribeToInbox(client,'staff',()=>oldReads++)
  const [old] = topics.values()
  stopOld()
  const stopNew = subscribeToInbox(client,'staff',()=>newReads++)
  finishLeaving()
  assert.equal(topics.size,1)
  old.changed()
  const [current] = topics.values()
  current.changed(); current.changed()
  await new Promise(r=>setTimeout(r,200))
  assert.deepEqual([oldReads,newReads],[0,1])
  stopNew(); finishLeaving()
  assert.equal(topics.size,0)
})

test('receipt updates and reconnects re-fetch authorized state without counting payloads',async()=>{
 const {subscribeToInbox}=await import('../src/lib/supportRealtime.ts')
 const events={}
 let status, reads=0
 const channel={
   on(_,filter,fn){events[filter.event]=fn;return this},
   subscribe(fn){status=fn;return this},
 }
 const stop=subscribeToInbox({channel:()=>channel,removeChannel(){}},'member',()=>reads++)
 status('SUBSCRIBED')
 await new Promise(resolve=>setTimeout(resolve,200))
 events.UPDATE();events.UPDATE();events.INSERT()
 await new Promise(resolve=>setTimeout(resolve,200))
 assert.equal(reads,2)
 status('CHANNEL_ERROR');status('SUBSCRIBED')
 await new Promise(resolve=>setTimeout(resolve,200))
 assert.equal(reads,3)
 stop()
})

test('unavailable WebSocket transport leaves the inbox usable and schedules a read',async()=>{
 const {watchSupport}=await import('../src/lib/supportRealtime.ts')
 let reads=0
 const stop=watchSupport({channel(){throw Error('offline')}},{owner:'member'},()=>reads++)
 await new Promise(resolve=>setTimeout(resolve,210))
 assert.equal(reads,1)
 stop()
})
