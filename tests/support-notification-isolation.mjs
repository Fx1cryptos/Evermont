import assert from 'node:assert/strict'
import test, {after} from 'node:test'
import React from 'react'
import {act,create} from 'react-test-renderer'
import {createClient} from '@supabase/supabase-js'
import {createServer} from 'vite'
import {resolve} from 'node:path'

const origin='http://127.0.0.1:1'
const originalFetch=global.fetch
let transport
global.fetch=(input,options={})=>transport(new URL(input.url||input),options)
const client=createClient(origin,'notification-isolation-fixture',{auth:{persistSession:false,autoRefreshToken:false}})
global.__notificationIsolationClient=client

const server=await createServer({
 configFile:false,envFile:false,appType:'custom',
 server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]},
 resolve:{alias:[
  {find:'@/lib/supabase',replacement:'virtual:notification-client'},
  {find:'@',replacement:resolve('src')},
 ]},
 plugins:[{
  name:'notification-isolation-fixture',
  resolveId:id=>id==='virtual:notification-client'?'\0notification-client':null,
  load:id=>id==='\0notification-client'?'export const supabase=globalThis.__notificationIsolationClient;export const isSupabaseConfigured=true;':null,
 }],
})
const {useSupportNotifications}=await server.ssrLoadModule('/src/hooks/useSupportNotifications.ts')
const {useSupportTyping}=await server.ssrLoadModule('/src/hooks/useSupportTyping.ts')
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}})
const memberA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const memberB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ticketA='11111111-1111-4111-8111-111111111111'
const ticketB='22222222-2222-4222-8222-222222222222'
const msgA1='33333333-3333-4333-8333-333333333331'
const msgA2='33333333-3333-4333-8333-333333333332'
const msgB='44444444-4444-4444-8444-444444444444'
const deferred=()=>{
 let resolvePromise,rejectPromise
 const promise=new Promise((resolve,reject)=>{resolvePromise=resolve;rejectPromise=reject})
 return {promise,resolve:resolvePromise,reject:rejectPromise}
}
const delay=ms=>new Promise(resolvePromise=>setTimeout(resolvePromise,ms))
async function until(predicate,message='condition not reached') {
  for(let i=0;i<100;i++) {if(predicate())return;await delay(10)}
 assert.fail(message)
}

after(async()=>{
 global.fetch=originalFetch
 delete global.__notificationIsolationClient
 await server.close()
})

test('notification snapshots isolate logout, member switches, pending and failed requests, stale responses and realtime channels',async()=>{
 const gates=new Map()
 const held=new Set()
 const forcedFailures=new Set()
 const conversations=new Map([
  [memberA,[{id:ticketA,subject:'A private support case'}]],
  [memberB,[{id:ticketB,subject:'B private support case'}]],
 ])
 const notices=new Map([
  [memberA,[
   {id:msgA1,conversation_id:ticketA,sender_role:'support',body:'A private reply one',created_at:'2026-12-01T00:00:00Z',read_by_member:false},
   {id:msgA2,conversation_id:ticketA,sender_role:'support',body:'A private reply two',created_at:'2026-12-02T00:00:00Z',read_by_member:false},
  ]],
  [memberB,[{id:msgB,conversation_id:ticketB,sender_role:'support',body:'B private reply',created_at:'2026-12-03T00:00:00Z',read_by_member:false}]],
 ])
 const counts=new Map([[memberA,2],[memberB,1]])
 const ticketOwner=new Map([[ticketA,memberA],[ticketB,memberB]])
 transport=async(url,options={})=>{
  if(url.pathname.endsWith('/support_conversations')) {
   const owner=url.searchParams.get('user_id')?.slice(3)
   const gate=gates.get(owner)
   if(gate && !held.has(owner)){held.add(owner);return gate.promise}
   if(forcedFailures.has(owner))return json({message:'fixture denied'},403)
   return json(conversations.get(owner)??[])
  }
  assert.ok(url.pathname.endsWith('/support_messages'))
  const requested=url.searchParams.get('conversation_id')||''
  const ticket=[ticketA,ticketB].find(id=>requested.includes(id))
  const owner=ticketOwner.get(ticket)
  assert.ok(owner,'message query must be limited to an owned conversation id')
  assert.equal(url.searchParams.get('is_internal'),'eq.false')
  assert.equal(url.searchParams.get('sender_role'),'in.(support,system)')
  if(options.method==='HEAD')return new Response(null,{status:200,headers:{'content-range':'*/'+counts.get(owner)}})
  return json(notices.get(owner)??[])
 }

 const channels=[]
 const originalChannel=client.channel.bind(client)
 const originalRemoveChannel=client.removeChannel.bind(client)
 client.channel=(topic,config)=>{
  const channel={topic,config,handlers:[],sent:[],closed:false,on(_type,filter,callback){this.handlers.push({filter,callback});return this},send(event){this.sent.push(event);return Promise.resolve('ok')},subscribe(callback){this.onStatus=callback;return this}}
  channels.push(channel)
  return channel
 }
 client.removeChannel=async channel=>{channel.closed=true;return 'ok'}
 let rendered
 const Probe=({userId})=>{
  const state=useSupportNotifications(userId)
  rendered=state
  return React.createElement('main',null,
   React.createElement('span',null,state.unreadCount===null?'unavailable':String(state.unreadCount)),
   ...state.messages.map(message=>React.createElement('p',{key:message.id},message.body)),
   React.createElement('span',null,state.loading?'loading':state.error?'error':'ready'))
 }
 let tree
 const activeChannels=owner=>channels.filter(channel=>!channel.closed && channel.topic.includes(owner))
 const output=()=>JSON.stringify(tree.toJSON())

 try {
  await act(async()=>{
   tree=create(React.createElement(Probe,{userId:memberA}))
   await until(()=>rendered?.messages.length===2 && !rendered.loading,'member A notifications did not load')
  })
  assert.equal(rendered.unreadCount,2)
  assert.match(output(),/A private reply one/)
  assert.match(output(),/A private reply two/)
  const memberAChannel=activeChannels(memberA).at(-1)
  assert.ok(memberAChannel.handlers.some(h=>h.filter.filter==='conversation_id=eq.'+ticketA))
  assert.ok(memberAChannel.handlers.every(h=>h.filter.table!=='support_messages'||h.filter.filter==='conversation_id=eq.'+ticketA))

  // Hold a request for A, then logout and immediately switch to B.
  const delayedA=deferred();gates.set(memberA,delayedA)
  const aMessageHandler=memberAChannel.handlers.find(h=>h.filter.table==='support_messages')
  await act(async()=>{aMessageHandler.callback({});await delay(180);await until(()=>held.has(memberA),'member A delayed refresh did not start')})
  await act(async()=>{tree.update(React.createElement(Probe,{userId:undefined}))})
  assert.deepEqual(rendered.messages,[])
  assert.equal(rendered.unreadCount,0)
  assert.doesNotMatch(output(),/A private reply/)
  assert.ok(memberAChannel.closed,'logout must remove the old member subscription')

  const delayedB=deferred();gates.set(memberB,delayedB);held.delete(memberB)
  await act(async()=>{tree.update(React.createElement(Probe,{userId:memberB}))})
  assert.deepEqual(rendered.messages,[])
  assert.equal(rendered.unreadCount,null)
  assert.equal(rendered.loading,true)
  assert.doesNotMatch(output(),/A private reply/)
  assert.ok(channels.some(channel=>!channel.closed&&channel.topic.includes(memberB)),
   'member B must get a separate conversation-scoped realtime channel')

  // A completes after B is authenticated. Its response must remain invisible.
  delayedA.resolve(json(conversations.get(memberA)))
  await act(async()=>{await delay(40)})
  assert.deepEqual(rendered.messages,[])
  assert.doesNotMatch(output(),/A private reply/)

  // B fails: state must be B's error snapshot, never A's retained content.
  forcedFailures.add(memberB)
  delayedB.resolve(json({message:'fixture denied'},403))
  await act(async()=>{await until(()=>rendered.error,'member B error state did not render')})
  assert.deepEqual(rendered.messages,[])
  assert.equal(rendered.unreadCount,null)
  assert.doesNotMatch(output(),/A private reply/)

  // A's removed realtime callback cannot refresh or replace B's snapshot.
  const beforeOldEvent=channels.length
  aMessageHandler.callback({new:{conversation_id:ticketA}})
  await act(async()=>{await delay(180)})
  assert.equal(channels.length,beforeOldEvent)
  assert.deepEqual(rendered.messages,[])

  // A new B owner event recovers the authoritative B count and scoped messages.
  forcedFailures.delete(memberB)
  const bChannel=activeChannels(memberB).at(-1)
  const bConversationHandler=bChannel.handlers.find(h=>h.filter.table==='support_conversations')
  await act(async()=>{bConversationHandler.callback({});await delay(180);await until(()=>rendered.messages.some(message=>message.id===msgB)&&!rendered.loading,'member B realtime refresh did not complete')})
  assert.equal(rendered.unreadCount,1)
  assert.match(output(),/B private reply/)
  assert.doesNotMatch(output(),/A private reply/)

  // B's scoped UPDATE refreshes receipts; the authoritative count falls to zero.
  counts.set(memberB,0)
  notices.set(memberB,notices.get(memberB).map(message=>({...message,read_by_member:true})))
  const bMessageHandler=activeChannels(memberB).at(-1).handlers.find(h=>h.filter.table==='support_messages')
  assert.equal(bMessageHandler.filter.filter,'conversation_id=eq.'+ticketB)
  await act(async()=>{bMessageHandler.callback({});await delay(180);await until(()=>rendered.unreadCount===0,'member B read receipt count did not refresh')})

  // Logout hides B's content synchronously, then unmount removes every channel.
  await act(async()=>{tree.update(React.createElement(Probe,{userId:undefined}))})
  assert.deepEqual(rendered.messages,[])
  assert.equal(rendered.unreadCount,0)
  assert.doesNotMatch(output(),/B private reply/)
  await act(async()=>tree.unmount())
  assert.ok(channels.every(channel=>channel.closed),'all notification realtime channels must be removed on unmount')
 } finally {
  client.channel=originalChannel
  client.removeChannel=originalRemoveChannel
 }
})

test('typing broadcasts are private, content-free, debounced, expiring and cleaned up on leave',async()=>{
 const channels=[]
 const originalChannel=client.channel.bind(client)
 const originalRemoveChannel=client.removeChannel.bind(client)
 client.channel=(topic,config)=>{
  const channel={topic,config,handlers:[],sent:[],closed:false,on(_type,filter,callback){this.handlers.push({filter,callback});return this},send(event){this.sent.push(event);return Promise.resolve('ok')},subscribe(callback){this.onStatus=callback;callback?.('SUBSCRIBED');return this}}
  channels.push(channel);return channel
 }
 client.removeChannel=async channel=>{channel.closed=true;return 'ok'}
 let state
 const Probe=({id,enabled})=>{
  state=useSupportTyping(id,enabled)
  return React.createElement('span',null,state.otherTyping?'typing':'idle')
 }
 let tree
 try {
  await act(async()=>{tree=create(React.createElement(Probe,{id:ticketB,enabled:true}))})
  const channel=channels[0]
  assert.equal(channel.topic,'support-typing:'+ticketB)
  assert.equal(channel.config.config.private,true)
  const handler=channel.handlers[0]
  assert.equal(handler.filter.event,'typing')
  await act(async()=>{handler.callback({payload:{typing:true}})})
  assert.equal(state.otherTyping,true)
  await act(async()=>{await delay(5100)})
  assert.equal(state.otherTyping,false,'remote typing state expires after disconnect')

  act(()=>state.typing())
  assert.equal(channel.sent[0].payload.typing,true)
  assert.equal(Object.keys(channel.sent[0].payload).join(','),'typing','payload contains no sender identity or message content')
  await act(async()=>{await delay(1000)})
  assert.equal(channel.sent.at(-1).payload.typing,false,'local typing stops after the debounce window')

  act(()=>state.typing())
  const beforeUnmount=channel.sent.length
  await act(async()=>tree.unmount())
  assert.ok(channel.closed,'leaving the conversation removes its private subscription')
  assert.equal(channel.sent.length,beforeUnmount+1,'unmount clears the local typing state')
  assert.equal(channel.sent.at(-1).payload.typing,false)
 } finally {
  client.channel=originalChannel
  client.removeChannel=originalRemoveChannel
 }
})
