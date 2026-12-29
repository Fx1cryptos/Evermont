import assert from 'node:assert/strict'
import test, {after} from 'node:test'
import React from 'react'
import {act, create} from 'react-test-renderer'
import {MemoryRouter, Link, useNavigate, useSearchParams} from 'react-router-dom'
import {createServer} from 'vite'
import {resolve} from 'node:path'

const fixture = globalThis.memberReleaseFixture = {
  Link, useNavigate, useSearchParams, React, alerts:{notifications:[],unreadCount:0}, supabase:{}, notificationService:{}, user:{id:'a'}, profileService:{}, transactionService:{}, accountService:{},
  gate:{check: async()=>({label:'Active'})}, pending:{},
}
const mocks = {
  './AdminLayout':'export const AdminLayout=({children})=>children',
  '@/contexts/AdminAuthContext':'export const useAdminAuth=()=>({role:f.role})',
  './supabase':'export const supabase=f.supabase',
  'react-router-dom':'export const {Link,useNavigate,useSearchParams}=f',
  '@/services/supportService':'export const supportService={submit:(...args)=>f.submit(...args)}; export const submissionFailure=()=>"Request not confirmed"',
  '@/lib/supportRealtime':'export const watchSupport=()=>()=>{}',
  '@/components/site/ContactChannels':'export const CONTACT_EMAIL="support@example.invalid"',
  '@/lib/supabase':'export const supabase=f.supabase',
  '@/services/notificationService':'export const notificationService=f.notificationService',
  '@/contexts/AuthContext':'export const useAuth=()=>({user:f.user})',
  '@/components/member/PortalShell':`
    import {NotificationContext} from '@/hooks/useNotifications'
    export const PortalShell=({children})=>f.React.createElement(NotificationContext.Provider,{value:f.alerts},children)
  `,
  '@/components/member/SupportMessagePanel':'export const SupportMessagePanel=()=>null',
  '@/components/member/MemberDesk':'export const DashboardSkeleton=()=>"Loading dashboard"',
  '@/services/profileService':'export const profileService=f.profileService',
  '@/services/transactionService':'export const transactionService=f.transactionService',
  '@/services/accountService':'export const accountService=f.accountService',
  '@/services/pendingFundingService':'export const pendingFundingService={}',
  '@/hooks/useActivationGate':'export const useActivationGate=()=>f.gate',
  swr:'export default ()=>f.pending',
}
const server=await createServer({
  configFile:false,envFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]},
  resolve:{alias:[...Object.keys(mocks).map(find=>({find,replacement:'virtual:'+find})),{find:'@',replacement:resolve('src')}]},
  plugins:[{
    name:'member-release',
    resolveId:id=>id.startsWith('virtual:')?'\0'+id:null,
    load:id=>id.startsWith('\0virtual:')?'const f=globalThis.memberReleaseFixture;'+mocks[id.slice(9)]:null,
  }],
})
after(async()=>{delete globalThis.memberReleaseFixture; await server.close()})

test('alert feed reconciles duplicates, receipts, fallback, reconnect and member changes',async()=>{
  const {useNotifications}=await server.ssrLoadModule('/src/hooks/useNotifications.ts')
  const events={}, removed=[]
  let state, tick, connection, reads=0, unread=0, root
  Object.assign(fixture.notificationService,{
    getNotifications:async owner=>{reads++;return [{userId:owner,id:'one',read:!unread}]},
    getUnreadCount:async()=>unread,
    markAsRead:async(id,owner)=>{assert.deepEqual([id,owner],['one','a']); unread--},
    markAllAsRead:async owner=>{assert.equal(owner,'a');unread=0},
  })
  fixture.supabase.channel=name=>({
    name,on(kind,config,listener) {
      assert.equal(kind,'postgres_changes')
      assert.equal(config.filter,'user_id=eq.'+name.split(':')[1])
      events[config.event]=listener
    },
    subscribe(fn){connection=fn},
  })
  fixture.supabase.removeChannel=channel=>removed.push(channel.name)
  const original=globalThis.setInterval
  globalThis.window=new EventTarget()
  globalThis.document=new EventTarget()
  globalThis.setInterval=(fn,ms)=>{assert.equal(ms,30000);tick=fn;return 0}
  function Feed({id}) {state=useNotifications(id);return null}
  try {
    await act(async()=>{root=create(React.createElement(Feed,{id:'a'}))})
    assert.equal(state.unreadCount,0)
    await act(async()=>events.INSERT({new:{user_id:'b'}}))
    assert.equal(reads,1)
    fixture.notificationService.getUnreadCount=async()=>{throw Error('Count unavailable')}
    await act(async()=>state.retry())
    assert.equal(state.notifications[0].userId,'a')
    assert.equal(state.unreadCount,undefined)
    assert.match(state.error,/Unread count unavailable/)
    fixture.notificationService.getUnreadCount=async()=>unread
    unread=2
    await act(async()=>{for(let i=0;i<2;i++) events.INSERT({new:{user_id:'a'}})})
    assert.equal(state.unreadCount,2)
    await act(async()=>state.markAsRead('one'))
    assert.equal(state.unreadCount,1)
    await act(async()=>state.markAllAsRead())
    assert.equal(state.unreadCount,0)
    assert.equal(state.notifications[0].read,true)
    connection('CHANNEL_ERROR')
    unread=3
    await act(async()=>tick())
    assert.equal(state.unreadCount,3)
    unread=4
    await act(async()=>connection('SUBSCRIBED'))
    assert.equal(state.unreadCount,4)
    unread=0
    await act(async()=>document.dispatchEvent(new Event('visibilitychange')))
    assert.equal(state.unreadCount,0)
    const read = fixture.notificationService.getNotifications
    fixture.notificationService.getNotifications=async()=>{throw Error('unavailable')}
    await act(async()=>state.retry())
    assert.match(state.error,/refreshed/)
    assert.equal(state.notifications[0].userId,'a')
    assert.equal(state.unreadCount,undefined)
    fixture.notificationService.getNotifications=read
    const stale=events.UPDATE
    await act(async()=>root.update(React.createElement(Feed,{id:'b'})))
    const before=reads
    await act(async()=>stale({new:{user_id:'a'}}))
    assert.equal(reads,before)
    assert.equal(state.notifications[0].userId,'b')
    await act(async()=>root.update(React.createElement(Feed)))
    assert.deepEqual(state.notifications,[])
    assert.equal(removed.length,2)
  } finally {
    root?.unmount()
    globalThis.setInterval=original
    delete globalThis.window
    delete globalThis.document
  }
})

test('dashboard distinguishes account errors from zero, retries and suppresses samples and stale funding',async()=>{
  const {MemberDashboardPage}=await server.ssrLoadModule('/src/pages/MemberDashboardPage.tsx')
  fixture.profileService.getProfile=async()=>({id:'b',firstName:'Foreign'})
  fixture.accountService.getAccounts=async()=>{throw Error('network')}
  fixture.transactionService.getRecentActivity=async()=>[{isSample:true,description:'Simulated record'}]
  fixture.pending={error:Error('offline'),data:[{intent_id:'1',intent_reason:'Stale record',currency:'USD'}]}
  let root
  await act(async()=>{root=create(React.createElement(MemoryRouter,null,React.createElement(MemberDashboardPage)))})
  const view=()=>JSON.stringify(root.toJSON())
  assert.match(view(),/Retry accounts/)
  assert.match(view(),/Retry profile/)
  assert.match(view(),/Retry funding/)
  assert.doesNotMatch(view(),/Simulated record|Stale record|\$0\.00/)
  fixture.accountService.getAccounts=async()=>[{id:'one',accountType:'checking',currency:'USD',balance:'0.00',accountNumber:'123456'}]
  fixture.transactionService.getRecentActivity=async()=>[
    {id:'entry',accountId:'one',source:'ledger_entries',description:'Fixture activity',direction:'credit',status:'posted',displayAmount:'12.34'},
    {id:'example',isSample:true,description:'Sample activity'},
  ]
  fixture.alerts={notifications:[{id:'notice',title:'Member alert',message:'Private details',read:false}],unreadCount:25}
  await act(async()=>root.root.findByProps({children:'Retry accounts'}).props.onClick())
  assert.match(view(),/25 unread alerts/)
  assert.match(view(),/Routing number pending/)
  assert.match(view(),/••••3456/)
  assert.doesNotMatch(view(),/123456|services\/ach|services\/wire/)
  assert.match(view(),/Private details/)
  assert.match(view(),/Fixture activity/)
  assert.match(view(),/\$12\.34/)
  assert.doesNotMatch(view(),/Sample activity|Foreign/)
  assert.match(view(),/\$0\.00/)
  const tile=root.root.findAllByType('li').find(el=>el.props.className?.includes('account-tile'))
  assert.match(tile.parent.props.className,/sm:grid-cols-2/)
  assert.match(tile.props.className,/min-w-0/)
  await act(async()=>root.root.findByProps({'aria-pressed':false}).props.onClick())
  assert.doesNotMatch(view(),/\$0\.00/)
  assert.match(view(),/transactions\?account=one/)
  assert.doesNotMatch(view(),/Private details|\$12\.34/)
  assert.doesNotMatch(view(),/Retry accounts/)
  root.unmount()
})

test('seasonal dashboard greeting is optional, private and quick actions keep their routes',async()=>{
  const {WinterGreetingBanner}=await server.ssrLoadModule('/src/components/member/WinterWelcome.tsx')
  let root=create(React.createElement(WinterGreetingBanner,{active:false}))
  assert.equal(root.toJSON(),null)
  root.update(React.createElement(WinterGreetingBanner,{active:true}))
  const greeting=JSON.stringify(root.toJSON())
  assert.match(greeting,/Merry Christmas/)
  assert.match(greeting,/Happy New Year/)
  assert.doesNotMatch(greeting,/Foreign|\$500/)
  root.unmount()
  fixture.profileService.getProfile=async()=>({id:'a',firstName:'Owner'})
  fixture.accountService.getAccounts=async()=>[]
  fixture.transactionService.getRecentActivity=async()=>[]
  fixture.pending={}
  const {MemberDashboardPage}=await server.ssrLoadModule('/src/pages/MemberDashboardPage.tsx')
  await act(async()=>{root=create(React.createElement(MemoryRouter,null,React.createElement(MemberDashboardPage)))})
  const rendered=JSON.stringify(root.toJSON())
  assert.doesNotMatch(rendered,/Proposed gift|Welcome Gift|\$500/i)
  assert.ok(rendered.includes('Portfolio details') && rendered.indexOf('Portfolio details')<rendered.indexOf('Quick actions'))
  const nav=root.root.findByProps({'aria-label':'Quick actions'})
  assert.match(nav.props.className,/grid-cols-2/)
  assert.match(nav.props.className,/sm:grid-cols-4/)
  const links=nav.findAll(node=>node.props.to)
  assert.deepEqual(links.map(link=>link.props.to),['/accounts','/services/transfer','/transactions','/support'])
  assert.ok(links.every(link=>link.props.className.includes('member-action')))
  root.unmount()
})

test('financial tools require Super Admin and confirmed AAL2; failure and retry never submit a financial operation',async t=>{
  const {FinancialAccess}=await server.ssrLoadModule('/src/components/admin/FinancialAccess.tsx')
  let level='aal1', challenges=0, tree
  fixture.role='ADMIN'
  fixture.supabase.auth={
    getSession:async()=>({data:{session:{user:fixture.user}}}),
    mfa:{
      getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level}}),
      listFactors:async()=>({data:{totp:[{id:'factor',status:'verified'}]}}),
      challengeAndVerify:async()=>{challenges++; if(challenges===2)level='aal2';return {error:null}},
    },
  }
  const original = globalThis.FormData
  t.after(()=>{globalThis.FormData=original})
  globalThis.FormData=class {get(){return '123456'}}
  const render=()=>React.createElement(FinancialAccess,null,'Private tools')
  try {
    await act(async()=>{tree=create(render())})
    const view=()=>JSON.stringify(tree.toJSON())
    assert.match(view(),/Super Admin access required/)
    fixture.role='SUPER_ADMIN'
    await act(async()=>tree.update(render()))
    assert.doesNotMatch(view(),/Private tools/)
    const submit=()=>act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){},currentTarget:{reset(){}}}))
    await submit()
    assert.match(view(),/Verification failed/)
    assert.doesNotMatch(view(),/Private tools/)
    await submit()
    assert.match(view(),/Private tools/)
    assert.equal(challenges,2)
    fixture.role='READ_ONLY'
    await act(async()=>tree.update(render()))
    assert.doesNotMatch(view(),/Private tools/)
  } finally {tree?.unmount()}
})

test('unverified token identity cannot invite a transfer or present a contract or supply',async()=>{
  const {TokenIdentity}=await server.ssrLoadModule('/src/components/TokenIdentity.tsx')
  const root=create(React.createElement(TokenIdentity))
  const view=JSON.stringify(root.toJSON())
  assert.match(view,/\$EVERMONT/)
  assert.match(view,/Deployment unverified/)
  assert.equal(root.root.findAllByType('dd').filter(x=>x.children[0]==='Unavailable').length,3)
  assert.doesNotMatch(view,/0x[a-f0-9]{40}|basescan|href/i)
  root.unmount()
})

test('lost inbox opens a human review draft and cannot submit under a different account',async()=>{
  const {SupportPage}=await server.ssrLoadModule('/src/pages/SupportPage.tsx')
  fixture.user={id:'owner'}
  fixture.pending={data:[]}
  const session={user:{id:'other'},access_token:'fixture'}
  fixture.supabase.auth={getSession:async()=>({data:{session}})}
  const calls=[]
  fixture.submit=async(...args)=>{calls.push(args);return {data:'case'}}
  let root
  await act(async()=>{root=create(React.createElement(MemoryRouter,{initialEntries:['/support?chat=recovery']},React.createElement(SupportPage)))})
  const send=()=>root.root.findByType('form').props.onSubmit({preventDefault(){}})
  assert.match(JSON.stringify(root.toJSON()),/Never share passwords/)
  assert.equal(calls.length,0)
  await act(send)
  assert.equal(calls.length,0)
  session.user.id='owner'
  await act(send)
  assert.equal(calls.length,1)
  assert.equal(calls[0][2],'Account Access: Sign-in email recovery')
  assert.equal(calls[0][4],'Bearer fixture')
  root.unmount()
})

test('account numbers stay masked and pending routing never collects or submits payment instructions',async()=>{
  const {maskAccount}=await server.ssrLoadModule('/src/lib/bankingServices.ts')
  assert.equal(maskAccount('100000001234'),'••••1234')
  for(const value of ['1234','12','',null,undefined,'legacy']) assert.equal(maskAccount(value),'••••')
  const {MemberBankingServicePage}=await server.ssrLoadModule('/src/pages/member/MemberBankingServicePage.tsx')
  const {insertPendingServiceRequest}=await server.ssrLoadModule('/src/services/serviceRequestService.ts')
  for(const service of ['ach','wire']){
    let root
    await act(async()=>{root=create(React.createElement(MemoryRouter,null,React.createElement(MemberBankingServicePage,{service})))})
    assert.match(JSON.stringify(root.toJSON()),/Routing number pending/)
    assert.equal(root.root.findAllByType('input').length,0)
    assert.equal(root.root.findAllByType('form').length,0)
    await assert.rejects(insertPendingServiceRequest('member',{serviceType:service}),/External transfers are disabled/)
    await act(async()=>root.unmount())
  }
})
