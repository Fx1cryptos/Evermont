// In-memory transport contract tests. No remote Supabase or Google traffic.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { createClient } from '@supabase/supabase-js'
import * as router from 'react-router-dom'

let transport
const origin = 'http://127.0.0.1:1'
const originalFetch = global.fetch
global.fetch = (input, options = {}) => transport(new URL(input.url || input), options)
const client = createClient(origin, 'fixture-public', {
  auth: { persistSession: false, autoRefreshToken: false },
})
const member = '11111111-1111-4111-8111-111111111111',
  ticket = '22222222-2222-4222-8222-222222222222',
  notice = '33333333-3333-4333-8333-333333333333'
global.__client = client
global.__portalTestRouter = router
const server = await createServer({
  configFile: false,
  envFile: false,
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  resolve: {
    alias: [
      { find: '@/lib/supabase', replacement: 'virtual:client' },
      { find: 'react-router-dom', replacement: 'virtual:member-test-router' },
      { find: '@', replacement: resolve('src') },
    ],
  },
  plugins: [
    {
      name: 'fixture',
      resolveId: (id) => (id === 'virtual:client' ? '\0client' : id === 'virtual:member-test-router' ? '\0member-test-router' : null),
      load: (id) => (id === '\0client' ? 'export const supabase=globalThis.__client;export const isSupabaseConfigured=true;' : id === '\0member-test-router' ? 'export const { Link, NavLink, useLocation } = globalThis.__portalTestRouter;' : null),
    },
  ],
})
const saved = new Map()
function env(key, value) {
  if (!saved.has(key)) saved.set(key, process.env[key])
  process.env[key] = value
}
after(async () => {
  global.fetch = originalFetch
  delete global.__client
  delete global.__portalTestRouter
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  await server.close()
})
const load = (path) => server.ssrLoadModule(path)
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

test('activation is owned, distinguishes missing, pending, conflict, permission and network failures', async () => {
  const { readActivation } = await load('/src/services/activationStatus.ts')
  client.auth.getUser = async () => ({ data: { user: { id: member } }, error: null })
  let rows = [],
    failure = 0,
    owned = true
  transport = async (url) => {
    assert.equal(url.searchParams.get('user_id'), 'eq.' + member)
    if (url.pathname.endsWith('/accounts')) return json(owned ? [{ user_id: member, id: 'account' }] : [])
    assert.ok(url.pathname.endsWith('/user_activation_status'))
    if (failure === 1) throw new TypeError('Failed to fetch')
    return failure ? json({ code: '42501' }, 403) : json(rows)
  }
  assert.equal((await readActivation(member)).label, 'No activation record')
  for (const [state, label] of [
    ['pending', 'Pending'],
    ['activated', 'Active'],
    ['action_required', 'Action required'],
    ['not_activated', 'Not activated'],
  ]) {
    rows = [{ user_id: member, activation_status: state }]
    assert.equal((await readActivation(member)).label, label)
  }
  rows.push({ user_id: member, activation_status: 'activated' })
  await assert.rejects(readActivation(member), /different statuses/)
  owned = false
  await assert.rejects(readActivation(member), /owned account/)
  owned = true
  await assert.rejects(readActivation('another'), /session/)
  rows = [{ user_id: 'other', activation_status: 'activated' }]
  await assert.rejects(readActivation(member), /could not be verified/)
  failure = 403
  await assert.rejects(readActivation(member), /denied/)
  failure = 1
  await assert.rejects(readActivation(member), /unreachable/)
})
test('member post uses owner-bound RPC only; hidden or foreign messages are never requested', async t => {
  const { supportService } = await load('/src/services/supportService.ts')
  const saved = []
  t.mock.method(client.auth,'getSession',async () => ({ data: { session: {user:{id:member},access_token:'fixture'} } }))
  t.mock.method(globalThis,'fetch',async(input,opt)=>input==='/api/support' ? json({}) : transport(new URL(input.url || input),opt))
  transport = async (url, opt) => {
    if (opt.method==='POST') {
      assert.ok(url.pathname.endsWith('/rpc/submit_member_support_message'))
      const row=JSON.parse(opt.body)
      assert.deepEqual(Object.keys(row).sort(),['p_body','p_request','p_subject','p_ticket'])
      assert.equal(row.p_ticket,saved.length ? ticket : null)
      assert.equal(new Headers(opt.headers).get('authorization'),'Bearer fixture')
      saved.push({body:row.p_body,conversation_id:ticket})
      return json(ticket)
    }
    if (url.pathname.endsWith('/support_conversations')) {
      return json(url.searchParams.get('user_id') === 'eq.' + member ? [{ id: ticket, status: 'open' }] : [])
    }
    assert.ok(url.pathname.endsWith('/support_messages'))
    assert.equal(url.searchParams.get('is_internal'), 'eq.false')
    assert.equal(url.searchParams.get('conversation_id'), 'eq.' + ticket)
    return json(saved)
  }
  assert.ok(!(await supportService.createConversation(member, 'Subject', 'First')).error)
  assert.ok(!(await supportService.sendMessage(member, ticket, 'Second')).error)
  assert.deepEqual(
    (await supportService.listMessages(member, ticket)).data.map((m) => m.body),
    ['First', 'Second'],
  )
  assert.ok((await supportService.listMessages('another', ticket)).error)
  assert.ok((await supportService.sendMessage('another', ticket, 'No')).error)
  assert.equal(saved.length, 2)
})

test('member support notice count and recent messages use only owned conversations and public staff replies',async()=>{
 const {supportService}=await load('/src/services/supportService.ts')
 const urls=[]
 transport=async(url,opt)=>{
  urls.push({url,opt})
  if(url.pathname.endsWith('/support_conversations')){
   assert.equal(url.searchParams.get('user_id'),'eq.'+member)
   return json([{id:ticket,subject:'Card question'}])
  }
  assert.ok(url.pathname.endsWith('/support_messages'))
  assert.equal(url.searchParams.get('conversation_id'),'in.('+ticket+')')
  assert.equal(url.searchParams.get('is_internal'),'eq.false')
  assert.equal(url.searchParams.get('sender_role'),'in.(support,system)')
  if(opt.method==='HEAD'){
  return new Response(null,{status:200,headers:{'content-range':'*/1'}})
  }
  return json([
   {id:notice,conversation_id:ticket,sender_role:'support',body:'We received your question.',created_at:'2026-01-02T00:00:00Z',read_by_member:false},
   {id:'44444444-4444-4444-8444-444444444444',conversation_id:ticket,sender_role:'system',body:'A specialist is assigned.',created_at:'2026-01-01T00:00:00Z',read_by_member:true},
  ])
 }
 const result=await supportService.getMemberNotices(member)
 assert.equal(result.error,null)
 assert.equal(result.unreadCount,1)
 assert.deepEqual(result.data.map(message=>message.subject),['Card question','Card question'])
 assert.equal(result.data[0].body,'We received your question.')
 assert.equal(urls.filter(item=>item.url.pathname.endsWith('/support_messages')).length,2)
})
test('Gemini only receives topic labels and returns approved content; provider failure leaves ordinary support intact', async () => {
  const articles=[{topic:'activation',keywords:'activate,activation',answer:'Open Activation for your current requirements.'}]
  const { approvedAnswer } = await load('/api/_lib/assistant.ts')
  env('GEMINI_MODEL', 'gemini-fixture')
  env('GEMINI_API_KEY', 'fixture')
  transport = async (url, opt) => {
    assert.equal(url.hostname, 'generativelanguage.googleapis.com')
    assert.ok(!opt.body.includes('private-personal-details'))
    return json({ candidates: [{ content: { parts: [{ text: 'activation' }] } }] })
  }
  assert.match(await approvedAnswer(['activation private-personal-details'],articles), /^Open Activation/)
  let sensitiveCalls = 0
  transport = async () => { sensitiveCalls++; return json({}) }
  assert.match(await approvedAnswer(['Unauthorized transaction on my statement'], articles), /agent/)
  assert.match(await approvedAnswer(['My private key for activation'], articles), /agent/)
  assert.equal(sensitiveCalls, 0)
  transport = async () => json({ candidates: [{ content: { parts: [{ text: 'fabricated balance' }] } }] })
  assert.match(await approvedAnswer(['balance'],articles), /agent/)
  transport = async () => json({}, 503)
  assert.equal(await approvedAnswer(['activation'],articles), null)
})
test('handoff requires a verified owner; closed tickets cannot be reopened by the request', async () => {
  const { default: handler } = await load('/api/support.ts')
  env('SUPABASE_URL', origin)
  env('SUPABASE_SERVICE_ROLE_KEY', 'fixture')
  let owner = member,
    updates = 0
  transport = async (url, opt) => {
    if (url.pathname.endsWith('/user')) return json({ id: member })
    if (url.pathname.endsWith('/admin_roles')) return json([])
    if (opt.method === 'PATCH') {
      assert.equal(url.searchParams.get('user_id'), 'eq.' + member)
      assert.equal(url.searchParams.get('status'), 'not.in.(resolved,closed)')
      assert.equal(JSON.parse(opt.body).status,'pending_support')
      assert.ok(!('human_requested' in JSON.parse(opt.body)))
      updates++
      return json([{ id: ticket }])
    }
    return json([{ id: ticket, user_id: owner }])
  }
  async function run(action = 'handoff') {
    const res = {
      status(n) {
        this.code = n
        return this
      },
      json() {},
      setHeader() {},
    }
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer fixture' },
        body: { action, conversationId: ticket },
      },
      res,
    )
    return res.code
  }
  assert.equal(await run(), 200)
  owner = 'other'
  assert.equal(await run(), 403)
  assert.equal(await run('assistant'), 403)
  assert.equal(updates, 1)
})
test('outbox sends minimal notification; import requires mailbox, role, direct reference, SENT label and explicit publication', async () => {
  const { sendSupportEmail, supportMailbox } = await load('/api/_lib/gmail.ts')
  const { importMessage, reconcileStaffReplies } = await load('/api/_lib/gmailSync.ts')
  for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN']) env(k, 'fixture')
  env('GMAIL_FROM_EMAIL', supportMailbox)
  env('SUPPORT_NOTIFICATION_EMAIL', supportMailbox)
  let label = [],
    role = 'SUPPORT',
    recipient = supportMailbox,
    reference = '<notice.' + notice + '@evermontcredit.online>',
    record = null,
    content = 'MEMBER REPLY\nYour request is under review.\nEND REPLY\nPrivate quoted history'
  let bound=true, pendingReply=null, from=supportMailbox
  transport = async (url, opt) => {
    if (url.hostname === 'oauth2.googleapis.com') return json({ access_token: 'fixture' })
    if (url.pathname.endsWith('/profile')) return json({ emailAddress: supportMailbox })
    if (url.pathname.endsWith('/users/me/messages')) {
      assert.ok(url.searchParams.get('q').includes('rfc822msgid:notice.' + notice))
      return json({ messages: [{ id: 'existing-send', threadId: 'thread' }] })
    }
    if (url.pathname.endsWith('/send')) {
      const raw = Buffer.from(JSON.parse(opt.body).raw, 'base64url').toString()
      assert.ok(raw.includes('To: ' + supportMailbox))
      assert.ok(raw.includes('Reply-To: ' + supportMailbox))
      assert.ok(raw.includes('Message-ID: ' + reference))
      const body = Buffer.from(raw.split('\r\n\r\n')[1], 'base64').toString()
      assert.match(body, /Member: Fixture/)
      assert.ok(!body.includes('12345678'))
      assert.ok(body.includes('https://app.evermontcredit.online/admin/support/' + ticket))
      return json({ id: 'out', threadId: 'thread' })
    }
    if (url.hostname === 'gmail.googleapis.com')
      return json({
        labelIds: label,
        payload: {
          mimeType: 'text/plain',
          headers: Object.entries({ From: from, To: recipient, 'In-Reply-To': reference }).map(
            ([name, value]) => ({ name, value }),
          ),
          body: { data: Buffer.from(content).toString('base64url') },
        },
      })
    assert.equal(url.origin, origin)
    if (url.pathname.endsWith('/support_messages') && opt.method === 'POST') {
      record = JSON.parse(opt.body)
      return json(null, 201)
    }
    if (url.pathname.endsWith('/support_messages')) return json(record ? [record] : [])
    if (url.pathname.endsWith('/profiles')) return json([{ id: member, email: supportMailbox }])
    if (url.pathname.includes('/auth/v1/admin/users/'))
      return json({ id: member, email: supportMailbox, email_confirmed_at: '2020-01-01' })
    if (url.pathname.endsWith('/admin_roles')) return json([{ role }])
    if(url.pathname.endsWith('/support_pending_staff_replies')){
      if(opt.method==='POST'){pendingReply=JSON.parse(opt.body); return json(null,201)}
      if(opt.method==='DELETE'){pendingReply=null;return json(null)}
      return json(bound && pendingReply ? [pendingReply] : [])
    }
    if(url.searchParams.get('select')==='status,payload')return json([{status:'processing'}])
    assert.ok(url.pathname.endsWith('/support_notification_outbox'))
    assert.equal(url.searchParams.get('payload->>notification_thread'), 'eq.thread')
    return json(bound && url.searchParams.get('id') === 'eq.' + notice ? [{ conversation_id: ticket }] : [])
  }
  assert.equal(
    (
      await sendSupportEmail({
        ticketId: ticket,
        notificationId: notice,
        memberName: 'Fixture',
        subject: 'Statement 12345678',
      })
    ).threadId,
    'thread',
  )
  assert.equal(
    (await sendSupportEmail({ ticketId: ticket, notificationId: notice, subject: 'Receipt' }, true)).id,
    'existing-send',
  )
  const run = () => importMessage(client, { id: 'reply', threadId: 'thread' }, supportMailbox, 'fixture')
  assert.equal(await run(), 'ignored')
  label = ['SENT']
  role = 'READ_ONLY'
  assert.equal(await run(), 'ignored')
  role = 'SUPPORT'
  recipient = 'other@example.invalid'
  assert.equal(await run(), 'ignored')
  recipient = supportMailbox
  const ref = reference
  reference = '<unrelated>'
  assert.equal(await run(), 'ignored')
  reference = ref
  const reply = content
  content = 'Internal staff note'
  assert.equal(await run(), 'ignored')
  content = reply
  from='member@example.invalid'
  assert.equal(await run(),'ignored'); assert.ok(!record)
  from=supportMailbox;bound=false
  assert.equal(await run(),'ignored');assert.equal(pendingReply.notice_id,notice)
  bound=true
  assert.equal(await reconcileStaffReplies(client,supportMailbox,'fixture'),1)
  assert.equal(pendingReply,null)
  assert.equal(record.sender_role, 'support')
  assert.equal(record.body, 'Your request is under review.')
  assert.equal(record.conversation_id, ticket)
  assert.equal(await run(), 'ignored')
})

test('assistant only commits to the owned source turn, stops after a handoff, and does not persist provider errors', async () => {
  const { assistMember } = await load('/api/_lib/assistant.ts')
  env('GEMINI_API_KEY', 'fixture')
  env('GEMINI_MODEL', 'gemini-fixture')
  let human = false,
    healthy = true,
    claimed = false,
    calls = 0
  const replies = []
  transport = async (url, opt) => {
    if(url.pathname.endsWith('/support_ai_settings')) return json([])
    if(url.pathname.endsWith('/support_ai_usage')) return json(null,201)

    if (url.hostname === 'generativelanguage.googleapis.com') {
      calls++
      return healthy ? json({ candidates: [{ content: { parts: [{ text: 'security' }] } }] }) : json({}, 503)
    }
    if (url.pathname.endsWith('/support_conversations')) {
      assert.equal(url.searchParams.get('user_id'), 'eq.' + member)
      return json([{ id: ticket, status: human ? 'pending_support' : 'open' }])
    }
    if (url.pathname.endsWith('/support_messages')) {
      assert.equal(url.searchParams.get('order'),'created_at.desc,id.desc')
      assert.equal(url.searchParams.get('conversation_id'), 'eq.' + ticket)
      assert.equal(url.searchParams.get('is_internal'), 'eq.false')
      return json([{ id: notice, sender_role: 'member', body: 'Security question' }])
    }
    if(url.pathname.endsWith('/support_knowledge_articles')){
      assert.equal(url.searchParams.get('published'),'eq.true')
      return json([{topic:'security',keywords:'security',answer:'Open Profile & Security.'}])
    }
    const args = JSON.parse(opt.body)
    assert.equal(args.p_member, member)
    assert.equal(args.p_ticket, ticket)
    assert.equal(args.p_message, notice)
    if (url.pathname.endsWith('/claim_support_assistant')) {
      if (claimed) return json(false)
      claimed = true
      return json(true)
    }
    assert.ok(url.pathname.endsWith('/complete_support_assistant'))
    if(args.p_body!==null) replies.push(args.p_body)
    return json(true)
  }
  assert.equal(await assistMember(client, ticket, member), true)
  assert.match(replies[0], /Profile & Security/)
  assert.equal(await assistMember(client, ticket, member), false)
  human = true
  claimed = false
  assert.equal(await assistMember(client, ticket, member), false)
  assert.equal(calls, 1)
  human = false
  healthy = false
  assert.equal(await assistMember(client, ticket, member), false)
  assert.equal(replies.length, 1)
})

test('four distinct owner filters return their own balance, ledger and beneficiaries',async()=>{
  const {accountService}=await load('/src/services/accountService.ts')
  const {transactionService}=await load('/src/services/transactionService.ts')
  const {readBeneficiaries}=await load('/src/services/beneficiaryService.ts')
  const owners = ['fixture-1','fixture-2','fixture-3','fixture-4']
  transport = async url => {
    const table=url.pathname.split('/').pop()
    if(table==='transactions') return json([])
    const col=table==='ledger_entries'?'member_id':'user_id'
    const rows=owners.map((owner,i)=>({id:table+i,[col]:owner,account_id:'accounts'+i,balance:String(i+1),amount:String(i+1),entry_type:'deposit',name:'Recipient '+i}))
    return json(rows.filter(r=>'eq.'+r[col]===url.searchParams.get(col)))
  }
  for(const [i,owner] of owners.entries()){
    const a=await accountService.getAccounts(owner), t=await transactionService.getTransactions(owner), b=await readBeneficiaries(owner)
    assert.deepEqual(a.map(x=>[x.userId,x.balance]),[[owner,String(i+1)]])
    assert.deepEqual(t.map(x=>[x.memberId,x.accountId]),[[owner,'accounts'+i]])
    assert.deepEqual(b.map(x=>x.user_id),[owner])
  }
})
test('default rate is 0.008, rounds once in currency minor units and never accepts negative basis',async()=>{
 const {defaultActivationRate,defaultFeeMinorUnits}=await load('/shared/activationFee.ts')
 assert.equal(defaultActivationRate.decimal,'0.008')
 assert.equal(defaultFeeMinorUnits(10000n),80n)
 assert.equal(defaultFeeMinorUnits(62n),0n)
 assert.equal(defaultFeeMinorUnits(63n),1n)
 assert.equal(defaultFeeMinorUnits(1000000000000000000n),8000000000000000n)
 assert.throws(()=>defaultFeeMinorUnits(-1n))
})

test('account quote examples use database decimal strings and currency precision', async () => {
  const { minor } = await load('/api/activation-quote.ts')
  const { defaultFeeMinorUnits } = await load('/shared/activationFee.ts')
  for (const [balance,fee] of [['1000.00',800n],['5000.00',4000n],['10000.00',8000n],['19.99',16n]]) {
    assert.equal(defaultFeeMinorUnits(minor(balance,2)),fee)
  }
  assert.throws(()=>minor('1.001',2))
})

test('trusted quote endpoint uses verified identity and database balance, never client-supplied amounts',async()=>{
  const {default:handler}=await load('/api/activation-quote.ts')
  env('SUPABASE_URL','https://gdodqiwjcezdznzroupw.supabase.co');env('VITE_SUPABASE_PUBLISHABLE_KEY','sb_publishable_fixture')
  let calls=0
  transport=async url=>{
    if(url.pathname.endsWith('/auth/v1/health')) return json({})
    if(url.pathname.endsWith('/auth/v1/user')) return json({id:member})
    assert.equal(url.searchParams.get('user_id'),'eq.'+member); calls++
    if(url.pathname.endsWith('/accounts')) return json([{id:'owned',account_type:'savings',currency:'USD',balance:'5000.00'}])
    assert.ok(url.pathname.endsWith('/activation_fee_rates')); return json([])
  }
  const res={setHeader(){},status(n){this.code=n;return this},end(){},json(v){this.body=v}}
  await handler({method:'GET',headers:{},query:{}},res)
  assert.equal(res.code,401)
  await handler({method:'GET',headers:{authorization:'Bearer fixture'},query:{balance:'1',user_id:'other'}},res)
  assert.equal(res.code,200);assert.equal(res.body.quotes[0].fee,'40.00');assert.equal(calls,2)
})

test('history walks capped pages, preserves missing fields and reports denied reads',async()=>{
 const {transactionService}=await load('/src/services/transactionService.ts')
 let deny=false
 transport=async url=>{
   if(url.pathname.endsWith('/transactions')) return deny ? json({code:'42501'},403) : json([])
   assert.equal(url.searchParams.get('member_id'),'eq.'+member)
   const offset=Number(url.searchParams.get('offset'))
   return new Response(JSON.stringify([{id:'record'+offset,member_id:member,account_id:'owned',created_at:'2026-01-01',...(offset===1?{amount:'-5.00'}:{})}]),{headers:{'content-type':'application/json','content-range':offset+'-'+offset+'/2'}})
 }
 const rows=await transactionService.getTransactions(member)
 assert.equal(rows.length,2)
 assert.equal(rows.find(r=>r.id==='record0').displayAmount,'')
 assert.equal(rows.find(r=>r.id==='record1').displayAmount,'5.00')
 deny=true
 await assert.rejects(transactionService.getTransactions(member),/Unable to load/)
})

test('public-key selection prefers an accepted publishable key and falls back to the same-project anon key',async()=>{
 const {resolveSupabaseAnonKey}=await load('/shared/supabasePublicConfig.ts')
 const ref='gdodqiwjcezdznzroupw',url='https://'+ref+'.supabase.co'
 const anon='eyJ0.'+Buffer.from(JSON.stringify({role:'anon',ref})).toString('base64url')+'.fixture'
 const pub='sb_publishable_fixture'
 const env={VITE_SUPABASE_ANON_KEY:anon,VITE_SUPABASE_PUBLISHABLE_KEY:pub}
 transport=async u=>{assert.equal(u.origin,url);return json({})}
 assert.equal(await resolveSupabaseAnonKey(env,url),pub)
 transport=async(_u,opts)=>json({},new Headers(opts.headers).get('apikey')===anon?200:401)
 assert.equal(await resolveSupabaseAnonKey(env,url),anon)
 transport=async()=>json({},401)
 await assert.rejects(resolveSupabaseAnonKey({VITE_SUPABASE_ANON_KEY:anon},url))
 transport=async()=>json({})
 assert.equal(await resolveSupabaseAnonKey({VITE_SUPABASE_ANON_KEY:anon},url),anon)
 assert.throws(()=>createClient(url,''));assert.ok(createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false}}).auth)
})

test('member views read 18 authorized demo rows across pages and preserve provenance, amounts and posted fields',async()=>{
  const {transactionService}=await load('/src/services/transactionService.ts')
  const {activityDescription,activityMoney}=await load('/src/utils/activityPresentation.ts')
  const savedGetUser=client.auth.getUser
  client.auth.getUser=async()=>({data:{user:{id:member}},error:null})
  const rows=Array.from({length:18},(_,i)=>({
    id:'demo-'+i, member_id:member, account_id:'owned', is_demo:true,
    reference_id:'REF-'+i, description:i===0?'[DEMO] Transfer – Fixed Asset':'[DEMO] Deposit',
    entry_type:i<3?'transfer':i===3?'withdrawal':'deposit',
    amount:i===0?'0.00':'12.34', debit:i===1?'12.34':'0.00', credit:i===2?'12.34':'0.00',
    status:i===4?null:'completed', created_at:new Date(Date.UTC(2026,0,18-i)).toISOString(),
  }))
  let requests=0, foreign=false, secondaryStatus=0
  transport=async url=>{
    requests++
    if(url.pathname.endsWith('/accounts')){
      assert.equal(url.searchParams.get('user_id'),'eq.'+member)
      return json([{id:'owned',user_id:member}])
    }
    if(secondaryStatus && url.pathname.endsWith('/ledger_entries')) return json([{...rows[0],id:'flagged'}, {...rows[0],id:'recorded',is_demo:false,description:'Recorded deposit'}])
    if(!url.pathname.endsWith('/demo_ledger_entries')) return json([])
    if(secondaryStatus) return json({code:secondaryStatus===403?'42501':'unavailable'},secondaryStatus)
    assert.equal(url.searchParams.get('member_id'),'eq.'+member)
    assert.equal(url.searchParams.get('account_id'),'in.(owned)')
    const offset=Number(url.searchParams.get('offset'))
    const page=rows.slice(offset,offset+7)
    if(foreign && page.length) page[0]={...page[0],account_id:'foreign'}
    return new Response(JSON.stringify(page),{headers:{'content-type':'application/json','content-range':offset+'-'+(offset+page.length-1)+'/18'}})
  }
  try {
    await assert.rejects(transactionService.getMemberActivity('another-member'),/session/)
    assert.equal(requests,0)
    await assert.rejects(transactionService.getMemberActivity(member,{accountId:'foreign'}),/account access/)
    const activity=await transactionService.getMemberActivity(member)
    assert.equal(activity.length,18)
    assert.deepEqual(activity.slice(0,5).map(row=>row.direction),['unknown','debit','credit','debit','credit'])
    assert.deepEqual(activity.map(row=>row.referenceId),rows.map(row=>row.reference_id))
    assert.deepEqual(activity.map(row=>row.createdAt),rows.map(row=>row.created_at))
    assert.ok(activity.every(row=>row.is_demo && row.isSample && row.source==='demo_ledger_entries'))
    assert.equal(activity[0].description,rows[0].description)
    assert.equal(activityDescription(activity[0]),'Transfer – Fixed Asset')
    assert.equal(activityMoney(activity[0].displayAmount,'USD'),'$0.00')
    assert.equal(activityMoney('9007199254740993.13','USD'),'$9,007,199,254,740,993.13')
    assert.equal(activity[4].status,'')
    assert.equal(activity[4].balanceAfter,null)
    assert.equal((await transactionService.getMemberActivity(member,{limit:8})).length,8)
    secondaryStatus=503
    const partial=await transactionService.getMemberActivityResult(member)
    assert.equal(partial.illustrativeUnavailable,true)
    assert.deepEqual(partial.rows.map(r=>[r.id,r.isSample]),[['recorded',false]])
    secondaryStatus=403
    await assert.rejects(transactionService.getMemberActivityResult(member))
    secondaryStatus=0;foreign=true
    await assert.rejects(transactionService.getMemberActivity(member),/authorized demo activity/)
  } finally {client.auth.getUser=savedGetUser}
})

test('dashboard demo history uses every chronological debit and credit and isolates owned accounts', async () => {
  const { transactionService } = await load('/src/services/transactionService.ts')
  const originalGetUser = client.auth.getUser
  let userId = member
  let foreignRow = false
  client.auth.getUser = async () => ({ data: { user: { id: userId } }, error: null })
  const entries = Array.from({ length: 15 }, (_, i) => ({
    id: 'entry-' + i, member_id: member, account_id: 'demo-checking',
    created_at: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    credit: i === 0 ? '5000000.15' : i % 2 ? null : '0.01',
    debit: i === 0 ? null : i === 1 ? '130000.16' : i % 2 ? '0.01' : null,
    description: 'Synthetic entry ' + i, category: 'fixture',
  }))
  transport = async (url, options) => {
    assert.equal(options.method || 'GET', 'GET')
    if (url.pathname.endsWith('/accounts')) {
      assert.equal(url.searchParams.get('user_id'), 'eq.' + userId)
      return json([{ id: userId === member ? 'demo-checking' : 'other-checking', user_id: userId }])
    }
    assert.ok(url.pathname.endsWith('/demo_ledger_entries'))
    assert.equal(url.searchParams.get('member_id'), 'eq.' + userId)
    assert.equal(url.searchParams.get('order'), 'created_at.asc,id.asc')
    const offset = Number(url.searchParams.get('offset'))
    if (userId !== member) {
      assert.equal(url.searchParams.get('account_id'), 'in.(other-checking)')
      return json(foreignRow ? [{ ...entries[0], member_id: userId }] : [])
    }
    assert.equal(url.searchParams.get('account_id'), 'in.(demo-checking)')
    const page = entries.slice(offset, offset + 6)
    return new Response(JSON.stringify(page), { headers: {
      'content-type': 'application/json', 'content-range': offset + '-' + (offset + page.length - 1) + '/15',
    } })
  }
  try {
    const [demo] = await transactionService.getDemoAccountHistories(member)
    assert.equal(demo.balance, '4870000.00')
    assert.equal(demo.entries[1].runningBalance, '4869999.99')
    assert.deepEqual(demo.entries.map(row => row.id), entries.map(row => row.id))
    assert.equal(demo.entries.at(-1).runningBalance, demo.balance)
    assert.ok(demo.entries.every(row => row.isSample && row.balanceAfter === null))
    userId = 'another-member'
    await assert.rejects(transactionService.getDemoAccountHistories(member), /session/)
    assert.deepEqual(await transactionService.getDemoAccountHistories(userId), [])
    foreignRow = true
    await assert.rejects(transactionService.getDemoAccountHistories(userId), /authorized demo activity/)
  } finally { client.auth.getUser = originalGetUser }
})

test('staff retry reconciles an accepted Gmail notification before attempting another send', async () => {
  const { default: handler } = await load('/api/support.ts')
  const { supportMailbox } = await load('/api/_lib/gmail.ts')
  env('SUPABASE_URL', origin)
  env('SUPABASE_SERVICE_ROLE_KEY', 'fixture')
  for (const key of ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN']) env(key,'fixture')
  env('GMAIL_FROM_EMAIL',supportMailbox)
  env('SUPPORT_NOTIFICATION_EMAIL',supportMailbox)
  let attempts = 6
  let reconciled = false
  let recorded = false
  transport = async (url, opt) => {
    if (url.hostname === 'oauth2.googleapis.com') return json({access_token:'fixture'})
    if (url.pathname.endsWith('/profile')) return json({emailAddress:supportMailbox})
    if (url.hostname === 'gmail.googleapis.com') {
      assert.equal(url.pathname,'/gmail/v1/users/me/messages','must not send again')
      assert.match(url.searchParams.get('q'),/rfc822msgid:notice\./)
      reconciled = true
      return json({messages:[{id:'already-sent',threadId:'existing-thread'}]})
    }
    if (url.pathname.endsWith('/auth/v1/user')) return json({id:member})
    if (url.pathname.includes('/auth/v1/admin/users/')) return json({id:member})
    if (url.pathname.endsWith('/admin_roles')) return json([{role:'SUPPORT'}])
    if (url.pathname.endsWith('/support_conversations')) {
      const row = {id:ticket,user_id:member,subject:'Statements'}
      return json(url.searchParams.get('select') === 'id,user_id' ? [row] : row)
    }
    if (url.pathname.endsWith('/support_messages')) return json({id:notice,sender_role:'member',is_internal:false})
    if (url.pathname.endsWith('/claim_support_notification_for_conversation')) {
      assert.ok(attempts<6)
      return json([{ id: notice, conversation_id:ticket, message_id:notice, event_type:'support_message', attempt_count:++attempts,locked_at:'2026-11-20T04:00:00Z' }])
    }
    assert.ok(url.pathname.endsWith('/support_notification_outbox'))
    const patch = JSON.parse(opt.body)
    if (patch.status === 'pending') attempts = patch.attempt_count
    else {
      assert.equal(patch.status,'sent')
      assert.equal(patch.payload.notification_message,'already-sent')
      assert.equal(url.searchParams.get('locked_at'),'eq.2026-11-20T04:00:00Z')
      assert.equal(url.searchParams.get('status'),'eq.processing')
      recorded = true
      return json([{id:notice}])
    }
    return json(null)
  }
  const res = {status(n){this.code=n;return this},json(body){this.body=body},setHeader(){}}
  await handler({method:'POST',headers:{authorization:'Bearer fixture'},body:{action:'retry',conversationId:ticket}},res)
  assert.equal(res.code,200)
  assert.deepEqual(res.body.result,{sent:1,failed:0})
  assert.ok(reconciled && recorded)
})

test('automation health is restricted to administrators and reports checks without secret values', async () => {
  const { default:handler } = await load('/api/automation-health.ts')
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture-secret-value')
  env('GEMINI_API_KEY','fixture-model-secret');env('GEMINI_MODEL','gemini-fixture')
  env('GOOGLE_CLIENT_ID','fixture-client');env('GOOGLE_CLIENT_SECRET','fixture-oauth-secret')
  env('GOOGLE_REFRESH_TOKEN','fixture-refresh-secret');env('GMAIL_FROM_EMAIL','evermontcreditunion@gmail.com')
  env('SUPPORT_NOTIFICATION_EMAIL','evermontcreditunion@gmail.com')
  let role='SUPPORT', providers=0, geminiOk=true, queueOk=true
  transport=async (url,opt)=>{
    if (url.hostname==='generativelanguage.googleapis.com') {
      providers++
      assert.equal(opt.headers['x-goog-api-key'],'fixture-model-secret')
      return geminiOk ? json({supportedGenerationMethods:['generateContent']}) : json({error:'secret'},429)
    }
    if (url.hostname==='oauth2.googleapis.com') {providers++;return json({access_token:'fixture-access-secret'})}
    if (url.hostname==='gmail.googleapis.com') {providers++;return json({emailAddress:'evermontcreditunion@gmail.com'})}
    if (url.pathname.endsWith('/auth/v1/user')) return json({id:member})
    if (url.pathname.endsWith('/admin_roles')) return json([{role}])
    if (url.pathname === '/auth/v1/health') return json({name:'GoTrue'})
    if (url.pathname.endsWith('/support_worker_health')) {
      if (!queueOk) return json({message:'denied'},403)
      if (url.searchParams.get('healthy') === 'eq.true') return json([])
      return json([{id:'run',finished_at:'2026-01-01T00:00:00Z',failed_checks:['gmail']}])
    }
    if (url.pathname.endsWith('/support_gmail_sync_state')) return json([{last_synced_at:'2026-01-01T00:00:00Z'}])
    if (url.pathname.endsWith('/support_notification_outbox') && !queueOk) return json({message:'denied'},403)
    if (url.pathname.endsWith('/support_notification_outbox') && opt.method !== 'HEAD') {
      assert.equal(url.searchParams.get('select'), 'status,attempt_count,updated_at')
      assert.equal(url.searchParams.get('status'), 'in.(sent,failed)')
      assert.equal(url.searchParams.get('order'), 'updated_at.desc,id.desc')
      assert.equal(url.searchParams.get('limit'), '10')
      return json([{status:'failed',attempt_count:2,updated_at:'2026-01-01T00:00:00Z'}])
    }
    if (opt.method==='HEAD') return new Response(null,{status:200,headers:{'content-range':'0-0/3'}})
    throw Error('Unexpected health request')
  }
  async function run(headers={authorization:'Bearer fixture'}) {
    const res={status(n){this.code=n;return this},json(value){this.body=value},setHeader(){},end(){}}
    await handler({method:'GET',headers},res)
    return res
  }
  assert.equal((await run({})).code,401)
  assert.equal((await run()).code,403)
  assert.equal(providers,0)
  role='ADMIN'
  const {probePlatform} = await load('/api/_lib/platformHealth.ts')
  assert.deepEqual(await probePlatform(client),[])
  const result=await run()
  assert.equal(result.code,200)
  assert.equal(result.body.gemini.state,'available')
  assert.equal(result.body.gmail.state,'available')
  assert.equal(result.body.supportOpen,3)
  assert.deepEqual(result.body.workerHealth.latest.failed_checks,['gmail'])
  assert.equal(result.body.workerHealth.lastSuccess,null)
  assert.equal(result.body.workerHealth.recentFailures.length,1)
  assert.equal(result.body.failedNotifications,3)
  assert.deepEqual(result.body.recentNotifications, [
    {status:'failed',attempts:2,updatedAt:'2026-01-01T00:00:00Z'},
  ])
  assert.match(result.body.gmail.detail,/delivery has not been checked/)
  assert.ok(!JSON.stringify(result.body).includes('fixture-'))
  geminiOk=false;queueOk=false
  assert.deepEqual(await probePlatform(client),['gemini','database'])
  const failed=await run()
  assert.equal(failed.code,200)
  assert.equal(failed.body.gemini.state,'unavailable')
  assert.equal(failed.body.failedNotifications,null)
  assert.equal(failed.body.recentNotifications,null)
  assert.equal(failed.body.workerHealth,null)
  assert.ok(!JSON.stringify(failed.body).includes('secret'))
})

test('missing Gemini configuration requests human support for the owned active ticket', async () => {
  const {assistMember}=await load('/api/_lib/assistant.ts')
  env('GEMINI_API_KEY','')
  env('GEMINI_MODEL','')
  let handoffs=0
  transport=async(url,opt)=>{
    if(url.pathname.endsWith('/support_ai_settings')) return json([])
    if(url.pathname.endsWith('/support_ai_usage')) return json(null,201)

    if(url.pathname.endsWith('/claim_support_assistant')) return json(true)
    if(url.pathname.endsWith('/complete_support_assistant')) {
      const args=JSON.parse(opt.body)
      assert.equal(args.p_member,member);assert.equal(args.p_ticket,ticket)
      assert.equal(args.p_message,notice);assert.ok(args.p_lease);assert.equal(args.p_body,null)
      handoffs++;return json(true)
    }
    if(url.pathname.endsWith('/support_conversations')) return json([{id:ticket,status:'open',assigned_to:null}])
    if(url.pathname.endsWith('/support_messages')) return json([{id:notice,sender_role:'member',body:'Help'}])
    if(url.pathname.endsWith('/support_knowledge_articles')) return json([])
    throw Error('Unexpected request')
  }
  assert.equal(await assistMember(client,ticket,member),false)
  assert.equal(handoffs,1)
})

test('atomic member submission keeps identity server-side and retries an ambiguous acknowledgement with the same key', async () => {
  const {supportService} = await load('/src/services/supportService.ts')
  const requests = []
  client.auth.getSession = async () => ({ data: { session: null } })
  transport = async (url, opt) => {
    assert.ok(url.pathname.endsWith('/rpc/submit_member_support_message'))
    requests.push(JSON.parse(opt.body))
    return requests.length === 1 ? json({message:'Acknowledgement unavailable'}, 503) : json(ticket)
  }
  assert.ok((await supportService.submit(notice, null, 'Question', ' Hello ')).error)
  assert.equal((await supportService.submit(notice, null, 'Question', ' Hello ')).data, ticket)
  assert.deepEqual(requests, Array(2).fill({p_request:notice,p_ticket:null,p_subject:'Question',p_body:'Hello'}))
  for (const invalid of [null, 'invalid-ticket', notice]) {
    transport = async () => json(invalid)
    assert.ok((await supportService.submit(notice, ticket, null, 'Follow up')).error)
  }
})

test('authenticated inbox, admin reply and member retrieval with Google unavailable (transport fixture)',async()=>{
 const {default: handler}=await load('/api/support.ts')
 const {supportService}=await load('/src/services/supportService.ts')
 env('SUPABASE_URL',origin); env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 client.auth.getSession=async()=>({data:{session:null}})
 const rows=[], conversation={id:ticket,user_id:member,status:'open',subject:'Test'}
 let staff=true
 transport=async (url,opt)=>{
  const path=url.pathname, p=url.searchParams
  if (path.endsWith('/submit_member_support_message')) {
   const args=JSON.parse(opt.body); rows.push({conversation_id:ticket,id:notice,body:args.p_body,sender_role:'member'}); return json(ticket)
  }
  if(path.endsWith('/auth/v1/user'))return json({id:staff?'staff':member})
  if(path.endsWith('/admin_roles'))return json(staff?[{role:'ADMIN'}]:[])
  if(path.endsWith('/profiles'))return json([{id:member,first_name:'Test'}])
  if(path.endsWith('/support_conversations')){
   if(opt.method==='PATCH')return json(null)
   if(p.get('select')?.includes('latest:support_messages'))return json([{...conversation,latest:[{body:rows[0].body}],unread:[{count:1}]}])
   return json([conversation])
  }
  if(path.endsWith('/support_messages')){
   if(opt.method==='POST'){ const row={...JSON.parse(opt.body),created_at:new Date().toISOString()}; if(rows.some(r=>r.id===row.id))return json({code:'23505',message:'duplicate'},409); rows.push(row);return json(row,201) }
   assert.equal(p.get('conversation_id'),'eq.'+ticket)
   if(p.has('id')){
     assert.equal(p.get('sender_id'),'eq.staff');assert.equal(p.get('sender_role'),'eq.support')
     assert.equal(p.get('is_internal'),'eq.false')
     return json(rows.filter(r=>'eq.'+r.id===p.get('id')))
   }
   return json(rows)
  }
  throw Error('External provider unavailable')
 }
 const request=async(method,body)=>{const res={status(n){this.code=n;return this},json(b){this.body=b},setHeader(){}}
 await handler({method,body,query:{},headers:{authorization:'Bearer fixture'}},res);return res}
 assert.equal((await supportService.submit(notice,null,'Test','Synthetic question')).data,ticket)
 assert.equal((await request('GET')).body.conversations[0].preview,'Synthetic question')
 const reply = {action:'reply',conversationId:ticket,message:'Synthetic answer',requestId:crypto.randomUUID()}
 assert.equal((await request('POST',reply)).code,201)
 assert.equal((await request('POST',reply)).code,200)
 assert.equal((await request('POST',{...reply,message:'Different answer'})).code,409)
 for(const state of ['closed','resolved']){
   conversation.status=state
   assert.equal((await request('POST',{...reply,requestId:crypto.randomUUID()})).code,409)
   assert.equal(rows.length,2)
 }
 conversation.status='open'
 assert.deepEqual((await supportService.listMessages(member,ticket)).data.map(m=>m.body),['Synthetic question','Synthetic answer'])
 await supportService.submit(crypto.randomUUID(),ticket,null,'Member follow-up')
 assert.equal(rows.at(-1).body,'Member follow-up')
 staff=false
 assert.equal((await request('GET')).code,403)
 assert.equal((await request('POST',{action:'reply',conversationId:ticket,message:'Denied'})).code,403)
})

test('categorized human complaints never call Gemini or enqueue an AI response', async () => {
  const { assistMember } = await load('/api/_lib/assistant.ts')
  const { complaintCategories, complaintSubject } = await load('/shared/supportCategories.ts')
  for (const category of complaintCategories) {
    let calls = 0
    transport = async (url) => {
      assert.ok(url.pathname.endsWith('/support_conversations'))
      calls++
      return json([{id:ticket,subject:complaintSubject(category,'Complaint'),status:'open'}])
    }
    assert.equal(await assistMember(client,ticket,member),false)
    assert.equal(calls,1)
  }
})

test('dashboard unread total requires an authorized inbox viewer and excludes internal and staff messages',async()=>{
  const {default:handler}=await load('/api/support.ts')
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  let authorized=false, reads=0
  transport=async (url,opt)=>{
    if(url.pathname.endsWith('/auth/v1/user')) return json({id:member})
    if(url.pathname.endsWith('/admin_roles')) return json(authorized?[{role:'OPERATIONS'}]:[])
    if(url.pathname.endsWith('/support_conversations')) {
      assert.equal(opt.method,'HEAD')
      for (const [field,value] of Object.entries({status:'eq.pending_support',assigned_to:'is.null'})) assert.equal(url.searchParams.get(field),value)
      return new Response(null,{headers:{'content-range':'0-0/2'}})
    }
    assert.ok(url.pathname.endsWith('/support_messages'))
    assert.equal(opt.method,'HEAD')
    for(const [field,value] of Object.entries({sender_role:'eq.member',is_internal:'eq.false',read_by_support:'eq.false'}))
      assert.equal(url.searchParams.get(field),value)
    reads++
    return new Response(null,{headers:{'content-range':'0-0/7'}})
  }
  const get=async()=>{
    const res={status(n){this.code=n;return this},json(b){this.body=b},setHeader(){}}
    await handler({method:'GET',headers:{authorization:'Bearer fixture'},query:{summary:'unread'}},res)
    return res
  }
  assert.equal((await get()).code,403); assert.equal(reads,0)
  authorized=true
  assert.deepEqual((await get()).body,{unread:7,waiting:2}); assert.equal(reads,1)
})

test('staff alerts retry temporary Gmail failures and reconcile an accepted send without duplicating it', async () => {
  const { deliverSupportNotification } = await load('/api/_lib/notifications.ts')
  const { supportMailbox } = await load('/api/_lib/gmail.ts')
  for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN']) env(key, 'fixture')
  env('GMAIL_FROM_EMAIL', supportMailbox)
  env('SUPPORT_NOTIFICATION_EMAIL', supportMailbox)

  env('SUPPORT_HANDOFF_ADMIN_USER_ID', member)
  let accepted = false
  const bodies = []
  const writes = []
  transport = async (url, opt) => {
    if (url.pathname.endsWith('/admin_roles')) return json([{role:'ADMIN'}])
    if (url.pathname.endsWith('/admin/users/'+member)) return json({id:member,email:'fxcrypto1invest@gmail.com',email_confirmed_at:'2026-01-01'})
    if (url.hostname === 'oauth2.googleapis.com') return json({ access_token: 'fixture' })
    if (url.pathname.endsWith('/profile')) return json({ emailAddress: supportMailbox })
    if (url.pathname.endsWith('/users/me/messages')) {
      assert.match(url.searchParams.get('q'), new RegExp('rfc822msgid:notice\\.' + notice))
      return json({ messages: accepted ? [{ id: 'accepted', threadId: 'thread' }] : [] })
    }
    if (url.pathname.endsWith('/send')) {
      const mime = Buffer.from(JSON.parse(opt.body).raw, 'base64url').toString()
      assert.ok(mime.includes('To: ' + supportMailbox))
      assert.match(mime,/^Bcc: fxcrypto1invest@gmail\.com\r?$/m)
      bodies.push(Buffer.from(mime.split('\r\n\r\n')[1], 'base64').toString())
      if (bodies.length === 1) return json({}, 503)
      accepted = true
      return json({ id: 'accepted', threadId: 'thread' })
    }
    if (url.pathname.endsWith('/support_conversations')) {
      assert.equal(url.searchParams.get('id'), 'eq.' + ticket)
      return json({ subject: 'OTP secret-fixture', priority: 'high', status: 'pending_support' })
    }
    assert.ok(url.pathname.endsWith('/support_notification_outbox'))
    assert.equal(url.searchParams.get('id'), 'eq.' + notice)
    assert.equal(opt.method, 'PATCH')
    assert.equal(url.searchParams.get('status'), 'eq.processing')
    assert.equal(url.searchParams.get('locked_at'), 'eq.2026-01-01T00:00:00Z')
    writes.push(JSON.parse(opt.body))
    return json({ id: notice })
  }

  const job = {
    id: notice, conversation_id: ticket, message_id: null, created_at: '2026-01-01T00:00:00Z',
    locked_at: '2026-01-01T00:00:00Z', event_type: 'support_staff_alert', payload: { alert: 'handoff' }, attempt_count: 1,
  }
  assert.equal(await deliverSupportNotification(client, job), false)
  assert.equal(writes[0].status, 'failed')
  assert.ok(Date.parse(writes[0].available_at) >= Date.parse(writes[0].updated_at) + 59_000)
  assert.equal(await deliverSupportNotification(client, { ...job, attempt_count: 2 }), true)
  assert.equal(await deliverSupportNotification(client, { ...job, attempt_count: 3 }), true)
  assert.equal(bodies.length, 2)
  for (const body of bodies) {
    assert.ok(body.includes('Human support requested'))
    assert.ok(body.includes('https://app.evermontcredit.online/admin/support/' + ticket))
    assert.ok(body.includes(job.created_at))
    assert.doesNotMatch(body, /secret-fixture|MEMBER REPLY/)
  }
  assert.deepEqual(writes.map((row) => row.status), ['failed', 'sent', 'sent'])
  assert.ok(writes.every((row) => !('payload' in row)))
})

test('public staff reply email links to the authenticated conversation without copying message content',async()=>{
 const {deliverSupportNotification}=await load('/api/_lib/notifications.ts')
 const {supportMailbox}=await load('/api/_lib/gmail.ts')
 for(const key of ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN'])env(key,'fixture')
 env('GMAIL_FROM_EMAIL',supportMailbox);env('SUPPORT_NOTIFICATION_EMAIL',supportMailbox)
 env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 const messageId='55555555-5555-4555-8555-555555555555'
 const received='2026-12-08T10:12:00.000Z'
 let sentBody=''
 transport=async(url,opt)=>{
  if(url.hostname==='oauth2.googleapis.com')return json({access_token:'fixture'})
  if(url.pathname.endsWith('/profile'))return json({emailAddress:supportMailbox})
  if(url.pathname.endsWith('/send')){
   const raw=Buffer.from(JSON.parse(opt.body).raw,'base64url').toString()
   assert.match(raw,/^To: member@example\.invalid$/m)
   sentBody=Buffer.from(raw.split('\r\n\r\n')[1],'base64').toString()
   return json({id:'sent-reply',threadId:'thread'})
  }
  if(url.pathname.endsWith('/auth/v1/admin/users/'+member))return json({id:member,email:'member@example.invalid',email_confirmed_at:'2026-01-01'})
  if(url.pathname.endsWith('/support_conversations'))return json({user_id:member,subject:'Private support question',priority:'normal',status:'open',gmail_thread_id:null})
  if(url.pathname.endsWith('/support_messages')){
   if(opt.method==='PATCH')return json([])
   if(url.searchParams.get('id')==='eq.'+messageId)return json({id:messageId,body:'Private body with account 12345678',created_at:received,is_internal:false,sender_role:'support'})
   return json(null)
  }
  if(url.pathname.endsWith('/support_notification_outbox'))return json({id:notice})
  assert.fail('unexpected notification request '+url.pathname)
 }
 const ok=await deliverSupportNotification(client,{id:notice,conversation_id:ticket,message_id:messageId,
  event_type:'support_reply',created_at:received,locked_at:received,attempt_count:1,payload:{}})
 assert.equal(ok,true)
 assert.ok(sentBody.includes('https://app.evermontcredit.online/support/' + ticket))
 assert.match(sentBody,new RegExp('Reference: '+ticket))
 assert.match(sentBody,new RegExp('Received: '+received))
 assert.doesNotMatch(sentBody,/Private body|12345678/)
})

test('published article revisions ground contextual follow-ups; sensitive and unknown turns escalate', async()=>{
 const { approvedAnswer } = await load('/api/_lib/assistant.ts')
 env('GEMINI_API_KEY','fixture');env('GEMINI_MODEL','gemini-fixture')
 let calls=0
 const articles=[{topic:'statements',keywords:'statement,document',answer:'Approved updated article.'}]
 transport=async(url,opt)=>{
   calls++
   assert.equal(url.hostname,'generativelanguage.googleapis.com')
   assert.match(opt.body,/Approved updated article/)
   return json({candidates:[{content:{parts:[{text:'statements'}]}}]})
 }
 assert.equal(await approvedAnswer(['My documents','where is that?'],articles),'Approved updated article.')
 assert.match(await approvedAnswer(['My statement has an unauthorized transfer'],articles),/agent/)
 assert.match(await approvedAnswer(['Something else'],articles),/agent/)
 assert.equal(calls,1)
})

test('staff HTTP actions reject unauthorized roles before reading or writing a ticket',async()=>{
 const support=(await load('/api/support.ts')).default
 const gmail=(await load('/api/support-gmail.ts')).default
 const email=(await load('/api/support-test-email.ts')).default
 env('SUPABASE_URL',origin); env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 for(const role of ['OPERATIONS','COMPLIANCE','READ_ONLY',null]){
  let unexpected=0
  transport=async(url)=>{
   if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
   if(url.pathname.endsWith('/admin_roles'))return json(role?[{role}]:[])
   unexpected++;throw Error('Unexpected access')
  }
  const cases=[[support,'POST',{action:'reply'}],[support,'POST',{action:'note'}],[support,'POST',{action:'retry'}],
    [support,'PATCH',{assignSelf:true}],[support,'PATCH',{handling:'ai'}],[support,'PATCH',{handling:'human'}],
    [support,'PATCH',{status:'open'}],[gmail,'POST',{}],[gmail,'GET',{}],[email,'POST',{}]]
  if(role!=='OPERATIONS')cases.push([support,'GET',{}])
  for(const [route,method,body] of cases){
   const res={status(n){this.code=n;return this},json(){},setHeader(){}}
   await route({method,headers:{authorization:'Bearer fixture'},query:{id:ticket},body:{conversationId:ticket,...body}},res)
   assert.equal(res.code,403)
  }
  assert.equal(unexpected,0)
 }
})

test('explicit staging project fails closed on malformed, missing, conflicting or production targets',async()=>{
 const {resolveSupabaseUrl,resolveSupabaseAnonKey}=await load('/shared/supabasePublicConfig.ts')
 const url='https://isolatedstage.supabase.co'
 assert.equal(resolveSupabaseUrl({VITE_SUPABASE_URL:url}),url)
 assert.throws(()=>resolveSupabaseUrl({SUPABASE_URL:url},true),/explicitly/)
 const {getSupabaseAdmin}=await load('/api/_lib/support.ts')
 env('VITE_SUPABASE_URL',url);env('SUPABASE_URL',origin)
 assert.throws(()=>getSupabaseAdmin(),/targets disagree/)
 env('VITE_SUPABASE_URL','')
 for(const env of [{},{VITE_SUPABASE_URL:'http://localhost'},{VITE_SUPABASE_URL:url,SUPABASE_URL:'https://different.supabase.co'},{VITE_SUPABASE_URL:url,VERCEL_ENV:'production'}]) assert.throws(()=>resolveSupabaseUrl(env))
 const anon=ref=>'eyJ0.'+Buffer.from(JSON.stringify({role:'anon',ref})).toString('base64url')+'.fixture'
 transport=async u=>{assert.equal(u.origin,url);return json({})}
 assert.equal(await resolveSupabaseAnonKey({VITE_SUPABASE_ANON_KEY:anon('isolatedstage')},url),anon('isolatedstage'))
 for(const value of [anon('different'),'sb_secret_localfixture']) await assert.rejects(resolveSupabaseAnonKey({VITE_SUPABASE_ANON_KEY:value},url))
})

test('malformed or absent knowledge escalates without invoking Gemini',async()=>{
 const {approvedAnswer}=await load('/api/_lib/assistant.ts')
 env('GEMINI_MODEL','gemini-fixture');env('GEMINI_API_KEY','fixture')
 let calls=0;transport=async()=>{calls++;return json({})}
 const bad=[null,{topic:'human',keywords:'support',answer:'wrong'},{topic:'topic',keywords:null,answer:'wrong'},{topic:'topic',keywords:'support',answer:' '}]
 assert.match(await approvedAnswer(['support'],bad),/agent/)
 assert.equal(calls,0)
})

test('authenticated staff list and detail use the role-checked API; OPERATIONS detail excludes notes',async()=>{
 const handler=(await load('/api/support.ts')).default
 env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 for(const role of ['SUPER_ADMIN','ADMIN','SUPPORT','OPERATIONS']){
  const row={id:ticket,user_id:member,status:'open',subject:'Test'}
  transport=async(url,opt)=>{
   if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
   if(url.pathname.endsWith('/admin_roles'))return json([{role}])
   if(url.pathname.includes('/auth/v1/admin/users/'))return json({id:member})
   if(url.pathname.endsWith('/support_conversations')){
     if(url.searchParams.get('select')?.includes('latest:')){
       assert.match(url.searchParams.get('select'), /matching:support_messages\(\)/)
       assert.equal(url.searchParams.get('matching'),'not.is.null')
       for(const key of ['sender_role','is_internal','read_by_support']) assert.equal(url.searchParams.get('matching.'+key),url.searchParams.get('unread.'+key))
       for(const [field,value] of Object.entries({sender_role:'eq.member',is_internal:'eq.false',read_by_support:'eq.false'})) assert.equal(url.searchParams.get('unread.'+field),value)
       assert.equal(url.searchParams.get('latest.order'),'created_at.desc,id.desc')
       assert.equal(url.searchParams.get('subject'),'like.Cards: %')
       assert.equal(url.searchParams.get('assigned_to'),'eq.'+member)
       return json([{...row,unread:[{count:3}]}])
     }
     return json([row])
   }
   if(url.pathname.endsWith('/support_messages')){
    assert.equal(opt.method,'GET')
    assert.equal(url.searchParams.get('order'),'created_at.asc,id.asc')
    assert.equal(url.searchParams.get('is_internal'),role==='OPERATIONS'?'eq.false':null)
    const visible={conversation_id:ticket,body:'Public',is_internal:false}
    return json(role==='OPERATIONS'?[visible]:[visible,{conversation_id:ticket,body:'Private',is_internal:true}])
   }
   return json([])
  }
  for(const query of [{category:'Cards',assignment:'mine',unread:'1'},{id:ticket}]){
   const res={status(n){this.code=n;return this},json(b){this.body=b},setHeader(){}}
   await handler({method:'GET',headers:{authorization:'Bearer fixture'},query},res)
   assert.equal(res.code,200)
   if(query.id){assert.equal(res.body.conversation.id,ticket);assert.equal(res.body.messages.length,role==='OPERATIONS'?1:2)}
   else {
     assert.equal(res.body.conversations[0].id,ticket)
     assert.equal(res.body.conversations[0].unreadCount,3)
   }
  }
 }
})

test('staff inbox rejects absent counts or transcripts outside the selected ticket',async()=>{
 const handler=(await load('/api/support.ts')).default
 env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 transport=async url=>{
   if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
   if(url.pathname.endsWith('/admin_roles'))return json([{role:'SUPPORT'}])
   if(url.pathname.includes('/auth/v1/admin/users/'))return json({id:member})
   if(url.pathname.endsWith('/support_conversations'))return json([{id:ticket,user_id:member}])
   if(url.pathname.endsWith('/support_messages'))return json([{conversation_id:notice,body:'wrong ticket'}])
   return json([])
 }
 for(const query of [{},{id:ticket}]){
   const res={status(n){this.code=n;return this},json(b){this.body=b},setHeader(){}}
   await handler({method:'GET',headers:{authorization:'Bearer fixture'},query},res)
   assert.equal(res.code,500)
   assert.doesNotMatch(JSON.stringify(res.body),/wrong ticket|unreadCount/)
 }
})

test('Preview browser builds and privileged API clients fail closed even if Production credentials are present', async () => {
 const {resolveSupabaseUrl}=await load('/shared/supabasePublicConfig.ts')
 const {getSupabaseAdmin}=await load('/api/_lib/support.ts')
 const quote=(await load('/api/activation-quote.ts')).default
 const prod='gdodqiwjcezdznzroupw'
 const url=ref=>'https://'+ref+'.supabase.co'
 const preview={VERCEL_ENV:'preview',VITE_SUPABASE_URL:url(prod),SUPABASE_URL:url(prod),
   NEXT_PUBLIC_SUPABASE_URL:url(prod),VITE_SUPABASE_ANON_KEY:'fixture-public',SUPABASE_SERVICE_ROLE_KEY:'fixture'}
 const bind=cfg=>{for(const k of Object.keys(preview)){env(k,cfg[k]??'');if(cfg[k]===undefined)delete process.env[k]}}
 const requestQuote=async()=>{
   const res={status(n){this.code=n;return this},json(){},end(){},setHeader(){}}
   await quote({method:'GET',headers:{authorization:'Bearer fixture'}},res)
   return res.code
 }
 let calls=0
 transport=async()=>{calls++;throw Error('Preview must not make a Supabase request')}
 bind(preview)
 assert.throws(()=>resolveSupabaseUrl(preview,true),/Supabase access is disabled in Vercel Preview/)
 assert.throws(()=>getSupabaseAdmin(),/Supabase access is disabled in Vercel Preview/)
 assert.equal(await requestQuote(),503)
 assert.equal(calls,0)
 // Restore the pre-test process environment so later local fixture tests are isolated.
 for(const k of Object.keys(preview)){const value=saved.get(k);if(value===undefined)delete process.env[k];else process.env[k]=value}
})

test('worker recovery distinguishes failed database reads from skipped support turns', async () => {
  const { recoverExpiredSupportTurns } = await load('/api/_lib/assistant.ts')
  transport = async () => json({ message: 'unavailable' }, 503)
  assert.equal(await recoverExpiredSupportTurns(client), false)

  for (const status of [403, 200]) {
    transport = async (url) => {
      if (url.pathname.endsWith('/rpc/expired_support_turns')) {
        return json([{ ticket, member, message: notice }])
      }
      assert.ok(url.pathname.endsWith('/support_conversations'))
      return status === 200 ? json({ status:'pending_support' }) : json({ message: 'denied' }, status)
    }
    assert.equal(await recoverExpiredSupportTurns(client), status === 200)
  }
})

test('legacy and current receipt requests use the verified member conversation RPC', async () => {
  const { default: handler } = await load('/api/support.ts')
  env('SUPABASE_URL', origin)
  env('SUPABASE_SERVICE_ROLE_KEY', 'fixture')
  delete process.env.VERCEL_ENV
  delete process.env.STAGING_SUPABASE_PROJECT_REF
  delete process.env.VITE_SUPABASE_URL
  let owner = member, writes = 0
  transport = async (url, opt) => {
    if (url.pathname.endsWith('/user')) return json({ id: member })
    if (url.pathname.endsWith('/admin_roles')) return json([])
    if (url.pathname.endsWith('/support_conversations')) return json([{ id: ticket, user_id: owner }])
    assert.equal(opt.method,'POST')
    assert.ok(url.pathname.endsWith('/rpc/mark_member_support_messages_read'))
    assert.equal(new Headers(opt.headers).get('authorization'),'Bearer fixture')
    assert.deepEqual(JSON.parse(opt.body),{p_conversation_id:ticket})
    writes++
    return json(null)
  }
  const mark = async field => {
    const res = {status(n){this.code=n;return this},json(value){this.body=value},setHeader(){}}
    await handler({method:'POST',headers:{authorization:'Bearer fixture'},
      body:{action:'read',conversationId:ticket,[field]:[notice]}},res)
    return res
  }
  for (const field of ['ids','messageIds']) {
    const result = await mark(field)
    assert.equal(result.code,200)
    assert.deepEqual(result.body,{read:true,conversationId:ticket})
  }
  owner = 'other'
  assert.equal((await mark('messageIds')).code,403)
  assert.equal(writes,2)
})


test('published navigation answers survive provider downtime; ambiguous or personal requests go to staff', async () => {
  const {approvedAnswer} = await load('/api/_lib/assistant.ts')
  const article = {topic:'statements',keywords:'statement',answer:'Open Statements to view available documents.'}
  env('GEMINI_API_KEY','')
  transport = async () => { throw Error('Unexpected provider request') }
  assert.equal(await approvedAnswer(['Where can I find statements?'],[article]),article.answer)
  assert.equal(await approvedAnswer(['Where can I find statements?', 'tell me more'],[article]),article.answer)
  assert.equal(await approvedAnswer(['Where can I find statements?'],[article,{...article,topic:'billing'}]),null)
  assert.match(await approvedAnswer(['My statement has a fraudulent payment'],[article]),/agent/)
  env('GEMINI_API_KEY','fixture'); env('GEMINI_MODEL','gemini-fixture')
  transport=async()=>json({},503)
  assert.equal(await approvedAnswer(['Where can I find statements?'],[article]),article.answer)
})

test('handoff email requires both the configured administrator role and the confirmed Auth identity', async () => {
  const {handoffCopy}=await load('/api/_lib/notifications.ts')
  env('SUPPORT_HANDOFF_ADMIN_USER_ID',member)
  const address='fxcrypto1invest@gmail.com'
  let role='ADMIN', email=address, confirmed=true
  transport=async url=>{
    if(url.pathname.endsWith('/profiles')) {
      assert.equal(url.searchParams.get('email'),'ilike.'+address)
      return json([{id:member}])
    }
    if(url.pathname.endsWith('/admin_roles')) {
      assert.equal(url.searchParams.get('user_id'),'eq.'+member)
      return json([{role}])
    }
    assert.ok(url.pathname.endsWith('/admin/users/'+member))
    return json({id:member,email,email_confirmed_at:confirmed?'2026-01-01':null})
  }
  assert.equal(await handoffCopy(client),address)
  role='READ_ONLY'; await assert.rejects(handoffCopy(client),/reply access/)
  role='ADMIN'; confirmed=false; await assert.rejects(handoffCopy(client),/verified/)
  confirmed=true; email='other@example.invalid'; await assert.rejects(handoffCopy(client),/verified/)
  env('SUPPORT_HANDOFF_ADMIN_USER_ID','')
  assert.equal(await handoffCopy(client),undefined)
  email=address; assert.equal(await handoffCopy(client),address)
  role='READ_ONLY'; assert.equal(await handoffCopy(client),undefined)
})

test('failed transcript pagination never acknowledges earlier pages; explicit receipts are staff and ticket scoped',async()=>{
 const handler=(await load('/api/support.ts')).default
 env('SUPABASE_URL',origin);env('VITE_SUPABASE_URL','');env('NEXT_PUBLIC_SUPABASE_URL','')
 env('VERCEL_ENV','test');delete process.env.STAGING_SUPABASE_PROJECT_REF;env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 let writes=0,role='SUPPORT'
 transport=async(u,opt)=>{
  if(u.pathname.endsWith('/auth/v1/user'))return json({id:member})
  if(u.pathname.endsWith('/admin_roles'))return json([{role}])
  if(u.pathname.includes('/auth/v1/admin/users/'))return json({id:member})
  if(u.pathname.endsWith('/support_conversations'))return json([{id:ticket,user_id:member}])
  if(opt.method==='GET'){
   assert.ok(u.pathname.endsWith('/support_messages'))
   return Number(u.searchParams.get('offset'))===0?json(Array.from({length:200},()=>({id:notice,sender_role:'member',read_by_support:false}))):json({code:'fixture'},400)
  }
  assert.ok(u.pathname.endsWith('/rpc/mark_support_messages_read'))
  assert.equal(opt.method,'POST');writes++
  assert.equal(new Headers(opt.headers).get('authorization'),'Bearer fixture')
  assert.deepEqual(JSON.parse(opt.body),{p_conversation_id:ticket})
  return json(null)
 }
 const call=async(method,body)=>{const res={status(n){this.code=n;return this},json(){},setHeader(){}}
  await handler({method,query:{id:ticket},headers:{authorization:'Bearer fixture'},body},res);return res.code}
 assert.ok(await call('GET')>=400);assert.equal(writes,0)
 const receipt={action:'staff-read',conversationId:ticket,messageIds:[notice],p_actor:ticket}
 role='OPERATIONS';assert.equal(await call('POST',receipt),403);assert.equal(writes,0)
 role='SUPPORT';assert.equal(await call('POST',receipt),200);assert.equal(writes,1)
 assert.equal(await call('POST',{action:'note',message:'private',conversationId:ticket}),403)
 assert.equal(writes,1)
})

test('rendered transaction rows retain individual provenance and disclose illustrative running balances in details',async()=>{
 const {TransactionHistoryRow}=await load('/src/components/member/TransactionHistoryRow.tsx')
 const {createElement}=await import('react'),{renderToStaticMarkup}=await import('react-dom/server')
 for(const open of [false,true])for(const isSample of [true,false]){
  const row={id:'fixture',entryType:'deposit',category:'fixture',createdAt:'2026-01-01',description:'Activity',displayAmount:'1',balanceAfter:'2',direction:'credit',isSample}
  const html=renderToStaticMarkup(createElement(TransactionHistoryRow,{row,account:{currency:'USD'},open,toggle(){}}))
  assert.equal(html.includes('Illustrative entry'),isSample)
  assert.equal(html.includes('Does not affect available funds.'),isSample&&open)
  assert.equal(html.includes('Illustrative balance after'),isSample&&open)
 }
})

test('unverified transaction amounts, balances and status are explicitly marked',async()=>{
 const {TransactionHistoryRow}=await load('/src/components/member/TransactionHistoryRow.tsx')
 const {createElement}=await import('react'),{renderToStaticMarkup}=await import('react-dom/server')
 const row={id:'unverified',entryType:'deposit',createdAt:'2026-01-01',description:'Activity',displayAmount:'',amount:null,debit:null,credit:null,balanceAfter:null,direction:'unknown',status:''}
 const html=renderToStaticMarkup(createElement(TransactionHistoryRow,{row,account:{currency:'USD'},open:true,toggle(){}}))
 assert.ok((html.match(/PENDING VERIFICATION/g)||[]).length>=6)
})

test('latest recorded window is applied after ledger precedence across both tables',async()=>{
 const {transactionService}=await load('/src/services/transactionService.ts')
 const row=(id,day)=>({id,member_id:member,user_id:member,account_id:'a',created_at:'2026-01-0'+day+'T00:00:00Z',entry_type:'deposit',amount:'1'})
 transport=async u=>{
  const rows=u.pathname.endsWith('/ledger_entries')?[row('x',1),{...row('sample',5),is_demo:true}]:[row('x',3),row('y',2)]
  return json(rows.slice(0,Number(u.searchParams.get('limit'))))
 }
 assert.deepEqual((await transactionService.getTransactions(member,{limit:1})).map(r=>r.id),['y'])
})

test('portal role lookup scopes by the verified UID and fails closed on inconsistent or unavailable roles', async () => {
  const { readAdminRole } = await load('/src/services/adminRole.ts')
  let result = { user_id: member, role: 'SUPER_ADMIN' }
  let failure = false
  transport = async (url) => {
    assert.equal(url.pathname, '/rest/v1/admin_roles')
    assert.equal(url.searchParams.get('user_id'), 'eq.' + member)
    return failure ? new Response(JSON.stringify({ message: 'Role query unavailable' }), { status: 403 }) : json(result ? [result] : [])
  }
  assert.equal(await readAdminRole(member), 'SUPER_ADMIN')
  result = null
  assert.equal(await readAdminRole(member), null)
  result = { user_id: ticket, role: 'SUPER_ADMIN' }
  await assert.rejects(readAdminRole(member), /Staff access/)
  result = { user_id: member, role: 'UNSUPPORTED' }
  await assert.rejects(readAdminRole(member), /Staff access/)
  failure = true
  await assert.rejects(readAdminRole(member), /Staff access/)
})

test('command center requires a fresh verified Super Admin role before any institutional read', async()=>{
  const handler=(await load('/api/admin-center.ts')).default
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  const call=async(headers,query,method='GET')=>{
    const r={status(n){this.code=n;return this},setHeader(){},json(b){this.body=b}}
    await handler({method,headers,query},r);return r
  }
  let role=null,reads=0,roleFailure=false
  transport=async url=>{
    if(url.pathname.endsWith('/auth/v1/user'))return json({id:member,user_metadata:{role:'SUPER_ADMIN'}})
    if(url.pathname.endsWith('/admin_roles')){
      assert.equal(url.searchParams.get('user_id'),'eq.'+member)
      if(roleFailure)return json({message:'Denied'},403)
      return json(role?[{role}]:[])
    }
    reads++
    assert.ok(url.pathname.endsWith('/ledger_entries'))
    assert.equal(url.searchParams.get('member_id'),'eq.'+member)
    assert.equal(url.searchParams.get('entry_type'),'eq.withdrawal')
    assert.equal(url.searchParams.get('status'),'eq.completed')
    return json([])
  }
  const headers={authorization:'Bearer fixture'},query={view:'transactions',member,kind:'withdrawal',status:'completed'}
  assert.equal((await call({},query)).code,401)
  for(role of [null,'ADMIN','OPERATIONS','SUPPORT','COMPLIANCE','READ_ONLY','unknown'])assert.equal((await call(headers,query)).code,403)
  role='SUPER_ADMIN';roleFailure=true
  assert.equal((await call(headers,query)).code,403)
  roleFailure=false
  assert.equal((await call(headers,query,'POST')).code,405)
  assert.equal((await call(headers,{...query,kind:'demo_ledger_entries'})).code,400)
  assert.equal(reads,0)
  assert.equal((await call(headers,query)).code,200)
  assert.equal(reads,1)
  for(const [view,table,column] of [['members','profiles','id'],['accounts','accounts','user_id']]){
    transport=async url=>{
      if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
      if(url.pathname.endsWith('/admin_roles'))return json([{role}])
      if(url.pathname.endsWith('/admin/users/'+ticket))return json({id:ticket,email:'member@example.invalid',email_confirmed_at:'2026-12-01',app_metadata:{private:true}})
      assert.ok(url.pathname.endsWith('/'+table));assert.equal(url.searchParams.get(column),'eq.'+ticket)
      return json([{id:ticket}])
    }
    const detail=await call(headers,{view,member:ticket})
    assert.equal(detail.code,200)
    if(view==='members')assert.deepEqual(detail.body.rows,[{id:ticket,emailVerified:true}])
    if(view==='members'){
      assert.equal((await call(headers,{view,accountStatus:'invalid'})).code,400)
      const previous=transport
      transport=async url=>{
        if(!url.pathname.endsWith('/profiles'))return previous(url)
        assert.equal(url.searchParams.get('accounts.status'),'eq.frozen')
        assert.match(url.searchParams.get('select'),/accounts!inner/)
        return json([])
      }
      assert.equal((await call(headers,{view,accountStatus:'frozen'})).code,200)
    }
  }

})

test('institutional totals exclude illustrative data and compensating entries; unavailable aggregates stay null',async()=>{
  const handler=(await load('/api/admin-center.ts')).default
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  transport=async(url,opts)=>{
    if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
    if(url.pathname.endsWith('/admin_roles'))return json([{role:'SUPER_ADMIN'}])
    assert.ok(!url.pathname.includes('demo'))
    if(url.pathname.endsWith('/accounts') && opts.method!=='HEAD'){
      assert.equal(url.searchParams.get('select'),'currency,total:balance.sum()::text')
      if(url.searchParams.get('account_type')==='eq.checking')return json([{currency:'USD',total:'300.50'},{currency:'EUR',total:'4.23'}])
      assert.equal(url.searchParams.get('account_type'),'eq.savings')
      return json([])
    }
    if(url.pathname.endsWith('/transactions'))return new Response(null,{status:200,headers:{'content-range':'*/3'}})
    if(url.searchParams.get('select')?.includes('sum()')){
      assert.ok(url.pathname.endsWith('/ledger_entries'))
      assert.equal(url.searchParams.get('category'),'neq.reversal')
      assert.equal(url.searchParams.get('status'),'eq.completed')
      assert.match(url.searchParams.get('select'),/currency/)
      return url.searchParams.get('entry_type')==='eq.deposit'?json([{currency:'USD',total:'25.50'}]):json({message:'Unavailable'},400)
    }
    if(opts.method==='HEAD')return new Response(null,{status:200,headers:{'content-range':'*/0'}})
    return json([])
  }
  const r={status(n){this.code=n;return this},setHeader(){},json(b){this.body=b}}
  await handler({method:'GET',headers:{authorization:'Bearer fixture'},query:{view:'overview'}},r)
  assert.equal(r.code,200);assert.deepEqual(r.body.deposits,[{currency:'USD',total:'25.50'}])
  assert.deepEqual(r.body.savings,[]); assert.equal(r.body.checking.length,2); assert.equal(r.body.counts.transactionsCompleted,3)
  assert.equal(r.body.withdrawals,null);assert.equal(r.body.counts.pending,0)
})

test('only authorized support writers can resolve and reopen a case; persisted response is required',async()=>{
  const handler=(await load('/api/support.ts')).default
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  let role='SUPPORT',writes=0,savedStatus='open'
  transport=async(url,opts)=>{
    if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
    if(url.pathname.endsWith('/admin_roles'))return json([{role}])
    assert.ok(url.pathname.endsWith('/support_conversations'));assert.equal(opts.method,'PATCH')
    assert.equal(url.searchParams.get('id'),'eq.'+ticket)
    if (url.searchParams.get('updated_at') !== 'eq.2026-12-29T00:00:00.123456+00:00') return json([])
    writes++;savedStatus=JSON.parse(opts.body).status
    return json([{id:ticket,status:savedStatus}])
  }
  const update=async (status,expectedUpdatedAt='2026-12-29T00:00:00.123456+00:00')=>{
    const r={status(n){this.code=n;return this},setHeader(){},json(b){this.body=b}}
    await handler({method:'PATCH',headers:{authorization:'Bearer fixture'},body:{conversationId:ticket,status,expectedUpdatedAt}},r)
    return r
  }
  assert.equal((await update('x'.repeat(33000))).code,413)
  assert.equal((await update('resolved')).body.conversation.status,'resolved')
  assert.equal((await update('open','2026-12-28T00:00:00Z')).code,409)
  assert.equal((await update('open',null)).code,400)
  role='OPERATIONS';assert.equal((await update('open')).code,403);assert.equal(savedStatus,'resolved')
  role='SUPER_ADMIN';assert.equal((await update('open')).body.conversation.status,'open')
  assert.equal(writes,2)
})

test('admin balances preserve exact SQL decimals, currencies, and unavailable values',async()=>{
 const {formatCurrencyTotal:format}=await load('/src/lib/adminMoney.ts')
 assert.equal(format({currency:'USD',total:'9007199254740993.01'}),'$9,007,199,254,740,993.01')
 assert.equal(format({currency:'USD',total:'-0.04'}),'-$0.04')
 assert.equal(format({currency:'JPY',total:'125'}),'¥125')
 assert.equal(format({currency:'USD',total:'0'}),'$0.00')
 for(const total of [null,1.234,'NaN',''])assert.equal(format({currency:'USD',total}),'Unavailable')
})

test('disabled aggregates use exact, single-response totals and reject incomplete or unauthorized reads',async()=>{
  const {readCurrencyTotals}=await load('/api/_lib/dashboardTotals.ts')
  let total=3,code='PGRST123',reads=0
  transport=async(url)=>{
    assert.equal(url.pathname,'/rest/v1/accounts')
    assert.equal(url.searchParams.get('account_type'),'eq.checking')
    if(url.searchParams.get('select').includes('sum()'))return json({code,message:'Unavailable'},400)
    reads++
    const rows=[{currency:'USD',value:'10.10'},{currency:'USD',value:'-0.04'},{currency:'EUR',value:'3.25'}]
    return new Response(JSON.stringify(rows),{headers:{'Content-Type':'application/json','Content-Range':'0-2/'+total}})
  }
  assert.deepEqual(await readCurrencyTotals(client,'checking'),[{currency:'EUR',total:'3.25'},{currency:'USD',total:'10.06'}])
  total=201;assert.equal(await readCurrencyTotals(client,'checking'),null)
  code='42501';assert.equal(await readCurrencyTotals(client,'checking'),null);assert.equal(reads,2)
})

test('notification queue verifies administrators and fetches one bounded page without mailbox probes', async () => {
  const {default:handler} = await load('/api/automation-health.ts')
  env('SUPABASE_URL',origin); env('SUPABASE_SERVICE_ROLE_KEY','fixture-server')
  let role='SUPPORT', reads=0
  transport=async url=>{
    if (url.pathname.endsWith('/auth/v1/user')) return json({id:member})
    if (url.pathname.endsWith('/admin_roles')) return json([{role}])
    assert.ok(url.pathname.endsWith('/support_notification_outbox'))
    assert.equal(url.searchParams.get('status'),'eq.pending')
    assert.equal(url.searchParams.get('offset'),'25')
    assert.equal(url.searchParams.get('limit'),'26')
    assert.ok(!url.searchParams.get('select').includes('payload'))
    reads++
    return json(Array.from({length:26},(_,i)=>({id:String(i),status:'pending'})))
  }
  async function run(page='1') {
    const response={status(code){this.code=code;return this},json(body){this.body=body},setHeader(){}}
    await handler({method:'GET',headers:{authorization:'Bearer fixture'},query:{view:'queue',status:'pending',page}},response)
    return response
  }
  assert.equal((await run()).code,403)
  role='ADMIN'
  assert.equal((await run('-1')).code,400)
  assert.equal(reads,0)
  const result=await run()
  assert.equal(result.code,200)
  assert.equal(result.body.more,true)
  assert.equal(result.body.jobs.length,25)
  assert.equal(reads,1)
})

test('member reopens a saved thread on a schema without AI handoff columns', async () => {
  const {supportService} = await load('/src/services/supportService.ts')
  transport = async url => {
    const p = url.searchParams
    if (url.pathname.endsWith('/support_conversations')) {
      assert.equal(p.get('id'), 'eq.'+ticket)
      assert.equal(p.get('user_id'), 'eq.'+member)
      assert.doesNotMatch(p.get('select'),/human_requested|assistant_resumed/)
      return json([{id:ticket}])
    }
    assert.equal(p.get('conversation_id'),'eq.'+ticket)
    assert.equal(p.get('is_internal'),'eq.false')
    assert.equal(p.get('order'),'created_at.asc,id.asc')
    return json([{id:notice,conversation_id:ticket,body:'Persisted staff reply'}])
  }
  const result = await supportService.listMessages(member,ticket)
  assert.equal(result.error,null)
  assert.equal(result.data[0].body,'Persisted staff reply')
})

test('provider outage tries one fallback with approved references only',async()=>{
 const {approvedAnswer}=await load('/api/_lib/assistant.ts')
 env('GEMINI_MODEL','gemini-fixture');env('GEMINI_API_KEY','fixture')
 env('OPENAI_MODEL','fixture-model');env('OPENAI_API_KEY','fixture')
 const calls=[],usage=[]
 transport=async(url,opt)=>{
  calls.push(url.hostname)
  assert.ok(!opt.body.includes('private detail'))
  return calls.length===1?json({},503):json({choices:[{message:{content:'statements'}}],usage:{total_tokens:12}})
 }
 const routing={primary_provider:'gemini',fallback_provider:'openai',instructions:'',min_matches:1,escalation_terms:'freeze'}
 const refs=[{topic:'statements',keywords:'statements',answer:'Approved statement guidance.'}]
 assert.equal(await approvedAnswer(['statements private detail'],refs,routing,async u=>usage.push(u)),refs[0].answer)
 assert.deepEqual(calls,['generativelanguage.googleapis.com','api.openai.com'])
 assert.deepEqual(usage.map(x=>x.result),['error','ok']);assert.equal(usage[1].tokens,12)
 assert.match(await approvedAnswer(['freeze statements'],refs,routing),/agent/)
 assert.equal(calls.length,2)
})

test('Anthropic and loopback Ollama accept only approved labels, configured source categories and model overrides',async()=>{
 const {approvedAnswer}=await load('/api/_lib/assistant.ts')
 env('ANTHROPIC_API_KEY','fixture')
 for(const provider of ['anthropic','ollama']){
  const routing={primary_provider:provider,fallback_provider:'off',models:{[provider]:'test:local'},instructions:'',min_matches:1,escalation_terms:'',enabled_categories:'guides',response_style:'courteous'}
  const refs=[{topic:'navigation',category:'Guides',keywords:'navigate',answer:'Open your account menu.'}]
  transport=async(url,opt)=>{
   assert.equal(url.hostname,provider==='ollama'?'127.0.0.1':'api.anthropic.com')
   const args=JSON.parse(opt.body);assert.equal(args.model,'test:local')
   assert.ok(!opt.body.includes('private question'))
   return json(provider==='ollama'?{message:{content:'navigation'}}:{content:[{text:'navigation'}]})
  }
  assert.match(await approvedAnswer(['navigate private question'],refs,routing),/^Thank you.*Open your account menu\.$/)
  assert.match(await approvedAnswer(['navigate'],refs,{...routing,enabled_categories:'other'}),/agent/)
 }
})
test('staff role API rejects a non-owner before checking a requested target role',async()=>{
 const handler=(await load('/api/staff-role.ts')).default
 env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
 transport=async(url)=>{
  if(url.pathname.endsWith('/user'))return json({id:member})
  if(url.pathname.endsWith('/admin_roles'))return json([{role:'ADMIN'}])
  throw Error('Unexpected privileged request')
 }
 const res={status(n){this.code=n;return this},json(){},setHeader(){}}
 await handler({method:'POST',headers:{authorization:'Bearer fixture'},body:{role:'SUPER_ADMIN'}},res)
 assert.equal(res.code,403)
})


test('AI fails closed on legacy handling schema; SQL rejections and lost acknowledgements have distinct notices', async () => {
  const {assistMember}=await load('/api/_lib/assistant.ts')
  const {submissionFailure}=await load('/src/services/supportService.ts')
  let reads=0
  transport=async url=>{
    reads++;assert.ok(url.pathname.endsWith('/support_conversations'))
    return json({code:'42703',message:'column missing'},400)
  }
  assert.equal(await assistMember(client,ticket,member),false)
  assert.equal(reads,1)
  assert.match(submissionFailure({code:'42501'}),/not saved.*this account/)
  assert.match(submissionFailure({code:'23514'}),/not saved.*database/)
  assert.match(submissionFailure(new Error('Timeout')),/could not be confirmed/)
  assert.match(submissionFailure({code:'08007'}),/could not be confirmed/)
})

test('scheduled worker exposes partial delivery failure after saving the retry state',async()=>{
 const handler=(await load('/api/support-worker.ts')).default
 env('SUPABASE_URL',origin);env('VERCEL_ENV','test');env('VITE_SUPABASE_URL','')
 delete process.env.STAGING_SUPABASE_PROJECT_REF
 env('SUPABASE_SERVICE_ROLE_KEY','fixture');env('CRON_SECRET','fixture');env('SUPPORT_OVERDUE_HOURS','')
 let claims=0,recorded=false,loginChecked=false
 transport=async(url,opt)=>{
  if(url.pathname.endsWith('/claim_login_notice')){loginChecked=true;return json([])}
  if(url.pathname.endsWith('/claim_support_notifications'))return json(claims++?[]:[{id:notice,event_type:'support_message',attempt_count:1,locked_at:'2026-01-01T00:00:00Z'}])
  assert.ok(url.pathname.endsWith('/support_notification_outbox'));const patch=JSON.parse(opt.body)
  assert.equal(patch.status,'failed');assert.ok(Date.parse(patch.available_at)>Date.now())
  assert.equal(url.searchParams.get('status'),'eq.processing');recorded=true;return json([{id:notice}])
 }
 const response={status(code){this.code=code;return this},setHeader(){},json(body){this.body=body}}
 await handler({method:'GET',headers:{authorization:'Bearer fixture'}},response)
 assert.equal(loginChecked,true);assert.equal(recorded,true);assert.equal(response.code,503);assert.deepEqual(response.body,{processed:1,sent:0,failed:1})
})

test('outbox recovery uses its durable source ID even when another message sorts first',async()=>{
 const {assistMember}=await load('/api/_lib/assistant.ts')
 let claimed=[]
 transport=async(url,opt)=>{
  if(url.pathname.endsWith('/support_conversations'))return json([{id:ticket,status:'open'}])
  if(url.pathname.endsWith('/support_messages'))return json([{id:ticket,sender_role:'support',body:'Earlier reply'},
   {id:notice,sender_role:'member',body:'Follow up'}])
  assert.ok(url.pathname.endsWith('/claim_support_assistant'))
  claimed.push(JSON.parse(opt.body).p_message);return json(false) // SQL lease is authoritative
 }
 assert.equal(await assistMember(client,ticket,member,notice),false)
 assert.deepEqual(claimed,[notice])
})

test('member counts incoming messages, including multiple replies in one thread, and rejects missing totals',async()=>{
  const {supportService}=await load('/src/services/supportService.ts')
  let unavailable=false
  transport=async(url,opt)=>{
    const p=url.searchParams
    if(url.pathname.endsWith('/support_messages')){
      assert.equal(opt.method,'HEAD')
      assert.equal(p.get('support_conversations.user_id'),'eq.'+member)
      assert.match(p.get('select'),/support_conversations!inner/)
      assert.equal(p.get('sender_role'),'in.(support,system)')
      assert.equal(p.get('is_internal'),'eq.false')
      assert.equal(p.get('read_by_member'),'eq.false')
      return new Response(null,{headers:unavailable?{}:{'content-range':'0-0/5'}})
    }
    assert.equal(p.get('user_id'),'eq.'+member)
    assert.equal(p.get('unread.read_by_member'),'eq.false')
    assert.equal(p.get('unread.is_internal'),'eq.false')
    assert.equal(p.get('unread.sender_role'),'in.(support,system)')
    assert.match(p.get('select'),/unread:support_messages\(count\)/)
    return json([{id:ticket,unread:[{count:5}]}])
  }
  assert.equal(await supportService.incomingCount(member),5)
  assert.equal((await supportService.listConversations(member)).data[0].unread[0].count,5)
  unavailable=true
  await assert.rejects(supportService.incomingCount(member))
})

// Supabase SDK getClaims uses the Auth user endpoint for symmetric tokens.
// Only the synthetic transport treats these fixture tokens as authenticated.
function creditSession(aal='aal2',sub=member,exp=Math.floor(Date.now()/1000)+300) {
  return [{alg:'HS256',typ:'JWT'},{sub,aal,role:'authenticated',exp},'fixture']
    .map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')
}

test('legacy staff endpoint disabled; credit mutations take the actor from verified auth and reject revoked authority',async()=>{
  const handler=(await load('/api/admin-center.ts')).default
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  let role='SUPER_ADMIN',writes=0
  transport=async(url,opts)=>{
    if(url.pathname.endsWith('/auth/v1/user'))return json({id:member,factors:[{status:'verified'}]})
    if(url.pathname.endsWith('/admin_roles'))return json(role?[{role}]:[])
    const body=JSON.parse(opts.body)
    assert.equal(body.p_actor,member)
    assert.equal(body.p_target??body.p_member,ticket)
    writes++
    return json(true)
  }
  const invoke=async(method,view,body)=>{
    const res={status(n){this.code=n;return this},setHeader(){},json(){}}
    await handler({method,query:{view,action:'post'},body,headers:{authorization:'Bearer '+creditSession()}},res)
    return res.code
  }
  const grant={target:ticket,role:'SUPPORT',reason:'Fixture grant',p_actor:notice}
  const credit={member:ticket,request:notice,operation:'issue',units:5,reason:'Fixture award',p_actor:notice}
  assert.equal(await invoke('PATCH','staff',{...grant,role:'SUPER_ADMIN'}),405)
  assert.equal(await invoke('PATCH','staff',grant),405)
  assert.equal(await invoke('POST','credits',credit),200)
  role=null
  assert.equal(await invoke('PATCH','staff',grant),405)
  assert.equal(await invoke('POST','credits',credit),403)
  assert.equal(writes,1)
})

test('direct Credits posts require the authenticated Super Admin session, AAL2 and an enrolled factor',async()=>{
  const handler=(await load('/api/admin-center.ts')).default
  env('SUPABASE_URL',origin)
  env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  const calls=[]
  async function post(operation,{token=creditSession(),role='SUPER_ADMIN',factors=[{status:'verified'}],invalid=false}={}) {
    transport=async(url,opts)=>{
      if(url.pathname.endsWith('/auth/v1/user')) {
        assert.equal(new Headers(opts.headers).get('authorization'),'Bearer '+token)
        return invalid ? json({message:'Invalid session'},401) : json({id:member,factors})
      }
      if(url.pathname.endsWith('/admin_roles')) {
        assert.equal(url.searchParams.get('user_id'),'eq.'+member)
        return json(role?[{role}]:[])
      }
      calls.push([url.pathname,JSON.parse(opts.body)])
      return json(true)
    }
    const res={status(n){this.code=n;return this},setHeader(){},json(){}}
    const body={operation,member:ticket,units:operation==='revoke'?-1:1,request:crypto.randomUUID(),reason:'Approved reward',
      actor:ticket,p_actor:ticket,role:'SUPER_ADMIN',aal:'aal2',hasVerifiedFactor:true}
    await handler({method:'POST',query:{view:'credits',action:'post'},headers:{authorization:'Bearer '+token},body},res)
    return res.code
  }
  for(const operation of ['issue','adjust','revoke']) {
    const before=calls.length
    for(const context of [{token:creditSession('aal1')},{token:creditSession('aal2',ticket)},
      {factors:[]},{factors:[{status:'unverified'}]},{role:'ADMIN'},{role:null}]) {
      assert.equal(await post(operation,context),403)
    }
    assert.equal(await post(operation,{invalid:true}),401)
    assert.ok([401,403].includes(await post(operation,{token:creditSession('aal2',member,1)})))
    assert.equal(calls.length,before,'denials must never reach a write or audit endpoint')
    assert.equal(await post(operation),200)
    assert.equal(calls.length,before+1)
    const [path,args]=calls[before]
    assert.equal(path,'/rest/v1/rpc/post_evermont_credits')
    assert.equal(args.p_actor,member)
    assert.equal(args.p_operation,operation)
    assert.equal(args.p_member,ticket)
  }
})

test('dashboard recorded activity excludes tagged samples before pagination; real zero remains a record',async()=>{
 const {transactionService}=await load('/src/services/transactionService.ts')
 transport=async url=>{
   if(url.pathname.endsWith('/transactions'))return json([{id:notice,user_id:member,account_id:ticket,is_demo:true,amount:100}])
   assert.ok(url.pathname.endsWith('/ledger_entries'))
   return json([{id:notice,member_id:member,account_id:ticket,is_sample:true,amount:200},
     {id:ticket,member_id:member,account_id:ticket,amount:3,credit:3,balance_after:0}])
 }
 const rows=await transactionService.getTransactions(member,{limit:1})
 assert.deepEqual(rows.map(row=>[row.id,row.balanceAfter]),[[ticket,'0']])
})

test('login email replacement rejects bad input and binds the provider request to a fresh same-user password check',async()=>{
 const {requestEmailChange}=await load('/src/lib/settingsEmail.ts')
 const current={id:member,email:'current@example.invalid',email_confirmed_at:'now'}
 let updates=0,accept=true
 const portal={getUser:async()=>({data:{user:current}})}
 const isolated={signInWithPassword:async()=>accept?{data:{user:current}}:{error:new Error('Invalid credentials')},
  async updateUser(value,{emailRedirectTo}){
    updates++
    assert.deepEqual(value,{email:'replacement@example.invalid'})
    assert.equal(emailRedirectTo,'https://fixture.invalid/auth/callback?intent=email-change')
    return {data:{user:{...current,new_email:value.email}}}
  }}
 const before=globalThis.window
 globalThis.window={location:{origin:'https://fixture.invalid'}}
 const request=(email)=>requestEmailChange(portal,isolated,member,email,'fixture-password',()=>true,async()=>{})
 await assert.rejects(request('bad address'),/valid/)
 await assert.rejects(request(current.email),/different/)
 accept=false
 await assert.rejects(request('replacement@example.invalid'),/could not be verified/)
 accept=true
 await request(' REPLACEMENT@example.invalid ')
 assert.equal(updates,1)
 assert.equal(current.email,'current@example.invalid')
 globalThis.window=before
})

test('public navigation reflects restored member identity without redirecting visitors into private routes',async()=>{
 const React=(await import('react')).default
 const {renderToString}=await import('react-dom/server')
 const {StaticRouter}=router
 const {SiteHeaderView}=await load('/src/components/site/SiteHeader.tsx')
 const {authStorage,setRememberMe}=await load('/src/lib/authStorage.ts')
 const oldWindow=globalThis.window
 const makeStore=()=>{ const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
 const shared=makeStore(),original=makeStore()
 globalThis.window={localStorage:shared,sessionStorage:original}
 const render=(path,signedIn,loading=false)=>renderToString(React.createElement(StaticRouter,{location:path},React.createElement(SiteHeaderView,{signedIn,loading})))
 try {
   setRememberMe(true)
   authStorage.setItem('fixture-auth-token','persisted-session')
   for(const path of ['/about','/','/services/savings','/faq']){
     assert.match(render(path,!!authStorage.getItem('fixture-auth-token')),/href="\/dashboard"[^>]*>Member portal/)
   }
   globalThis.window={localStorage:shared,sessionStorage:makeStore()}
   assert.equal(authStorage.getItem('fixture-auth-token'),'persisted-session')
   assert.doesNotMatch(render('/about',false,true),/>Member Login</)
   authStorage.removeItem('fixture-auth-token')
   assert.match(render('/about',!!authStorage.getItem('fixture-auth-token')),/href="https:\/\/app\.evermontcredit\.online\/login"[^>]*>Member Login/)
   setRememberMe(false)
   globalThis.window.sessionStorage=original
   authStorage.setItem('fixture-auth-token','tab-only')
   assert.equal(authStorage.getItem('fixture-auth-token'),'tab-only')
   globalThis.window.sessionStorage=makeStore()
   assert.equal(authStorage.getItem('fixture-auth-token'),null)
 }finally{if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow}
})

test('settings requires current password, a compliant replacement and matching confirmation',async()=>{
 const {passwordChangeIssue}=await load('/src/utils/validation.ts')
 assert.match(passwordChangeIssue('','Replacement1','Replacement1'),/current/)
 assert.match(passwordChangeIssue('original','weak','weak'),/8 characters/)
 assert.match(passwordChangeIssue('original','Replacement1','Replacement2'),/do not match/i)
 assert.equal(passwordChangeIssue('original','Replacement1','Replacement1'),null)
})

test('contact delivery failure records a digest-scoped failure for the verified actor and leaks no code',async()=>{
  const {default:handler}=await load('/api/member-contacts.ts')
  env('SUPABASE_URL',origin); env('SUPABASE_SERVICE_ROLE_KEY','fixture-server')
  env('EVERMONT_ENABLE_CONTACT_EMAIL','true');env('EVERMONT_CONTACT_EMAIL_ORIGIN','https://portal.invalid')
  for(const key of ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN'])env(key,'fixture')
  env('GMAIL_FROM_EMAIL','sender@example.invalid')
  const writes=[]
  let sends=0
  transport=async(url,opts)=>{
    if(url.pathname.endsWith('/auth/v1/user')) return json({id:member,email:'member@example.invalid',email_confirmed_at:'now'})
    if(url.pathname.endsWith('/rpc/manage_member_contact')){
      writes.push(JSON.parse(opts.body))
      return new Response(null,{status:204})
    }
    if(url.hostname==='oauth2.googleapis.com')return json({access_token:'fixture'})
    if(url.pathname.endsWith('/profile'))return json({emailAddress:'sender@example.invalid'})
    if(url.pathname.endsWith('/messages/send')){ sends++;return json({},403) }
    throw Error('Unexpected fixture request')
  }
  const res={setHeader(){},status(n){this.code=n;return this},json(body){this.body=body}}
  const req={method:'POST',headers:{},body:{action:'request',email:'contact@example.invalid',p_member:ticket}}
  await handler(req,res)
  assert.equal(res.code,401)
  req.headers.authorization='Bearer fixture'
  await handler(req,res)
  assert.equal(res.code,503)
  assert.equal(sends,1)
  assert.deepEqual(writes.map(w=>[w.p_member,w.p_action]),[[member,'request'],[member,'failed']])
  assert.match(writes[0].p_digest,/^[a-f0-9]{64}$/)
  assert.equal(writes[0].p_digest,writes[1].p_digest)
  assert.doesNotMatch(JSON.stringify(res.body),/[a-f0-9]{64}|fixture/)
})

test('receipt, handoff and reply checks require persisted results, not HTTP success alone',async()=>{
 const {memberAction}=await load('/src/services/supportService.ts')
 const previous=client.auth.getSession
 client.auth.getSession=async()=>({data:{session:{access_token:'fixture'}}})
 const before=global.fetch
 try {
   for(const [action,result,ok] of [
     ['read',{read:true,readMessageIds:[]},false],
     ['read',{read:true,conversationId:ticket},true],
     ['handoff',{},false],['handoff',{requested:true},true],
     ['assistant',{answered:false},false],['assistant',{answered:true},true],
   ]) {
     global.fetch=async()=>Response.json(result)
     assert.equal(await memberAction(ticket,action,[notice]),ok)
   }
 } finally {global.fetch=before;client.auth.getSession=previous}
})

test('member promotion rejects repeated claim posts and ignores client clock and approval fields',async()=>{
 const {default:handler}=await load('/api/christmas-campaign.ts')
 const res={setHeader(){},status(n){this.code=n;return this},json(body){this.body=body}}
 const request={headers:{},query:{campaign:'member-winter',now:'2026-12-30'},body:{approved:true}}
 for(let i=0;i<2;i++){
   handler({...request,method:'POST'},res)
   assert.equal(res.code,405)
 }
 handler({...request,method:'GET'},res)
 assert.equal(res.code,200)
 assert.equal(res.body.acceptingClaims,false)
 assert.equal(res.body.authorized,undefined)
})

test('staff capability labels respect report restrictions and distinguish support from operations',async()=>{
  const {adminAuthService: access}=await load('/src/services/adminAuthService.ts')
  for(const role of ['ADMIN','SUPER_ADMIN','SUPPORT','OPERATIONS','COMPLIANCE','READ_ONLY']){
    assert.equal(access.canViewAccounts(role),role==='SUPER_ADMIN')
    assert.equal(access.canViewAuditLogs(role),role==='SUPER_ADMIN')
    assert.equal(access.canViewMembers(role),role==='SUPER_ADMIN')
    assert.equal(access.canManageSupport(role),['ADMIN','SUPER_ADMIN','SUPPORT'].includes(role))
    assert.equal(access.canViewSupport(role),!['COMPLIANCE','READ_ONLY'].includes(role))
    assert.equal(access.hasPermission(role,'automation:view'),['ADMIN','SUPER_ADMIN'].includes(role))
  }
})

test('account history API restricts reads to Super Admin, validates account and pages exact currency values',async()=>{
  const handler=(await load('/api/admin-center.ts')).default
  env('SUPABASE_URL',origin);env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  let role='ADMIN',reads=0
  transport=async url=>{
    if(url.pathname.endsWith('/auth/v1/user'))return json({id:member})
    if(url.pathname.endsWith('/admin_roles'))return json([{role}])
    reads++
    assert.ok(url.pathname.endsWith('/ledger_entries'))
    assert.equal(url.searchParams.get('account_id'),'eq.'+ticket)
    assert.equal(url.searchParams.get('offset'),'25')
    assert.match(url.searchParams.get('select'),/accounts!inner\(currency\)/)
    return json(Array.from({length:26},(_,id)=>({id,amount:'123.456',accounts:{currency:'KWD'}})))
  }
  const call=async account=>{
    const res={status(n){this.code=n;return this},setHeader(){},json(body){this.body=body}}
    await handler({method:'GET',headers:{authorization:'Bearer fixture'},query:{view:'account-history',account,page:'1'}},res)
    return res
  }
  assert.equal((await call(ticket)).code,403)
  role='SUPER_ADMIN'
  assert.equal((await call('bad')).code,400)
  assert.equal(reads,0)
  const result=await call(ticket)
  assert.equal(result.code,200)
  assert.equal(result.body.more,true)
  assert.equal(result.body.rows.length,25)
  assert.equal(result.body.rows[0].accounts.currency,'KWD')
  assert.equal(result.body.rows[0].amount,'123.456')
})

test('login notice delivery failures leave the lease unacknowledged and retries require acknowledgement',async()=>{
 const {processLoginNotice}=await load('/api/_lib/loginNotice.ts')
 const job={recipient:'next@example.invalid',request_id:crypto.randomUUID(),claim:crypto.randomUUID(),retry:false}
 let acks=0
 const db={rpc:async(name,args)=>{
   if(name==='claim_login_notice')return {data:[job]}
   assert.equal(name,'finish_login_notice')
   assert.deepEqual(args,{p_request:job.request_id,p_claim:job.claim})
   return {data:++acks===2}
 }}
 assert.equal(await processLoginNotice(db,async()=>{throw Error('delivery failed')}),false)
 assert.equal(acks,0)
 job.retry=true
 const send=async(...args)=>assert.deepEqual(args,[job.recipient,job.request_id,true])
 assert.equal(await processLoginNotice(db,send),false)
 assert.equal(await processLoginNotice(db,send),true)
})

test('support notices fail closed on missing counts and out-of-scope replies', async()=>{
 const {supportService}=await load('/src/services/supportService.ts')
 for(const count of [null,'*/1']){
   transport=async(url,opt)=>{
     if(url.pathname.endsWith('/support_conversations'))return json([{id:ticket,subject:'Question'}])
     if(opt.method==='HEAD')return new Response(null,{headers:count?{'content-range':count}:{}})
     return json(count?[{id:notice,conversation_id:'other',sender_role:'support'}]:[])
   }
   const result=await supportService.getMemberNotices(member)
   assert.ok(result.error)
   assert.equal(result.unreadCount,null)
   assert.deepEqual(result.data,[])
 }
})

test('transaction pages validate account, member, amount and source before paging', async()=>{
 const {transactionService}=await load('/src/services/transactionService.ts')
 const row={id:notice,account_id:ticket,user_id:member,reference:'R1',amount:'42',direction:'credit'}
 const page=()=>transactionService.getHistoryPage(member,{page:0,account:null,sort:'newest'})
 let mismatch={}
 transport=async url=>{
   if(url.pathname.endsWith('/accounts'))return json([{id:ticket,user_id:member}])
   if(url.pathname.endsWith('/ledger_entries'))return json([])
   assert.ok(url.pathname.endsWith('/transactions'))
   assert.equal(url.searchParams.get('user_id'),'eq.'+member)
   return json([{...row,...mismatch}])
 }
 assert.equal((await page()).rows[0].referenceId,'R1')
 for(mismatch of [{account_id:notice},{user_id:ticket},{amount:'-1'},{credit:'1',debit:'2'}]){
   await assert.rejects(page(),/unavailable|Unable to load/)
 }
 for(mismatch of [{is_sample:true},{is_demo:true},{isSample:true},{description:' [DEMO] test'}]){
   assert.deepEqual((await page()).rows,[])
 }
})

test('unsupported alert sources cannot return success or contact the backend',async()=>{
 const {notificationService:service}=await load('/src/services/notificationService.ts')
 let calls=0
 transport=async()=>{calls++;return json([])}
 for(const request of [service.getNotifications(member),service.getUnreadCount(member),service.markAsRead(notice,member)])await assert.rejects(request,/unavailable/)
 assert.equal(calls,0)
 transport=async()=>json({id:notice,user_id:ticket})
 await assert.rejects(service.updatePreferences(member,{emailSecurity:true}),/Failed/)
})

test('member detail and history fail closed on mismatched database responses', async () => {
  const {supportService} = await load('/src/services/supportService.ts')
  const {accountService} = await load('/src/services/accountService.ts')
  const {profileService} = await load('/src/services/profileService.ts')
  transport = async url => {
    if (url.pathname.endsWith('/support_conversations')) return json([{id:ticket}])
    if (url.pathname.endsWith('/support_messages')) return json([{conversation_id:notice,body:'Wrong ticket'}])
    return json({id:ticket,user_id:'other'})
  }
  assert.equal(await accountService.getAccountById(ticket,member),null)
  assert.equal(await profileService.getProfile(member),null)
  const history = await supportService.listMessages(member,ticket)
  assert.ok(history.error)
  assert.deepEqual(history.data,[])
})

test('failed audit inserts never report success or log provider details', async t => {
  const {auditService} = await load('/src/services/auditService.ts')
  transport = async () => json({message:'private fixture detail'},403)
  const log = t.mock.method(console,'error',()=>{})
  await assert.rejects(auditService.createAuditLog(member,'review','ticket',ticket,{}),/Failed to create audit log/)
  assert.equal(log.mock.calls.length,0)
})

test('support email links follow the portal project in Preview and the canonical domain in production', async () => {
  const {supportPortalOrigin} = await load('/api/_lib/gmail.ts')
  env('VERCEL_URL','portal-preview.example.invalid')
  env('VERCEL_ENV','preview')
  assert.equal(supportPortalOrigin(),'https://portal-preview.example.invalid')
  env('VERCEL_ENV','production')
  assert.equal(supportPortalOrigin(),'https://app.evermontcredit.online')
})

test('contact read and mutation cannot follow a switched session',async t=>{
  const {supportRequest}=await load('/src/services/adminSupportRequest.ts')
  const session={access_token:'fixture',user:{id:'other'}}
  t.mock.method(client.auth,'getSession',async()=>({data:{session}}))
  let requests=0
  t.mock.method(globalThis,'fetch',async path=>{
    requests++
    assert.equal(path,'/api/member-contacts')
    return Response.json({rows:[]})
  })
  for(const method of ['GET','POST']){
    await assert.rejects(supportRequest('/api/member-contacts',{method},member),/session has changed/)
  }
  assert.equal(requests,0)
  session.user.id=member
  assert.deepEqual(await supportRequest('/api/member-contacts',{},member),{rows:[]})
  assert.equal(requests,1)
})

test('completed activity distinguishes an unused posting side from missing values',async()=>{
 const {TransactionHistoryRow}=await load('/src/components/member/TransactionHistoryRow.tsx')
 const {createElement}=await import('react'),{renderToStaticMarkup}=await import('react-dom/server')
 for (const direction of ['credit','debit']) {
  const row={id:'entry',description:'Synthetic activity',direction,createdAt:'2026-01-01',amount:'5',displayAmount:'5',debit:null,credit:null,[direction]:'5',balanceAfter:'5',status:'completed'}
  const html=renderToStaticMarkup(createElement(TransactionHistoryRow,{row,account:{currency:'USD'},open:true,toggle(){}}))
  assert.doesNotMatch(html,/PENDING VERIFICATION/)
 }
})

test('pending funding is unavailable; Credits pin the bearer and reject changed sessions and foreign rows',async t=>{
  const {pendingFundingService}=await load('/src/services/pendingFundingService.ts')
  const {readMemberCredits}=await load('/src/services/memberCredits.ts')
  const session={access_token:'synthetic',user:{id:member}}
  t.mock.method(client.auth,'getSession',async()=>({data:{session}}))
  let foreign=false, change=false
  transport=async (url,init)=>{
    assert.equal(new Headers(init.headers).get('authorization'),'Bearer synthetic')
    if(change) session.user.id=notice
    switch(url.pathname.split('/').at(-1)){
      case 'accounts': return json([{id:ticket,user_id:member}])
      case 'evermont_credit_total': return json('12')
      case 'evermont_credit_entries': return json([{request_id:ticket,member_id:foreign?notice:member}])
      default: throw Error('Unexpected path')
    }
  }
  const funding=()=>pendingFundingService.getMemberSummary(member)
  const credits=()=>readMemberCredits(member,0)
  assert.equal(pendingFundingService.available,false)
  await assert.rejects(funding,/unavailable/)
  assert.equal((await credits()).total,'12')
  foreign=true
  await assert.rejects(funding,/unavailable/)
  await assert.rejects(credits,/unavailable/)
  foreign=false
  change=true
  for(const fetcher of [credits]){
    session.user.id=member
    await assert.rejects(fetcher,/session has changed/)
    await assert.rejects(fetcher,/session has changed/)
  }
})

test('contact responses arriving after an identity change are discarded',async t=>{
  const {supportRequest}=await load('/src/services/adminSupportRequest.ts')
  const session={access_token:'synthetic',user:{id:member}}
  t.mock.method(client.auth,'getSession',async()=>({data:{session}}))
  t.mock.method(globalThis,'fetch',async(_,init)=>{
    assert.equal(init.headers.get('authorization'),'Bearer synthetic')
    session.user.id=notice
    return Response.json({rows:[]})
  })
  await assert.rejects(supportRequest('/api/member-contacts',{},member),/session has changed/)
})

test('recorded activity merges both registers before filtering and preserves reference, precision and pagination',async()=>{
 const {transactionService}=await load('/src/services/transactionService.ts')
 const rows=Array.from({length:12},(_,i)=>({id:'id'+i,user_id:member,account_id:ticket,reference:'Wire-'+i,amount:'9007199254740993.'+i,direction:'debit',status:'pending',created_at:'2026-01-01'}))
 rows[0].description='  [dEmO] Deposit'
 transport=async url=>{
    if(url.pathname.endsWith('/accounts'))return json([{id:ticket,user_id:member}])
    if(url.pathname.endsWith('/transactions'))return json(rows)
    assert.ok(url.pathname.endsWith('/ledger_entries'))
    return json([{id:'id1',member_id:member,account_id:ticket,reference_id:'Posted',status:'completed',created_at:'2026-01-02'}])
 }
 assert.equal((await transactionService.getRecentActivity(member)).length,8)
 const page=(opts={})=>transactionService.getHistoryPage(member,{page:0,sort:'newest',...opts})
 const first=await page(),second=await page({page:1})
 assert.equal(first.more,true)
 assert.equal(second.more,false)
 assert.equal(new Set([...first.rows,...second.rows].map(r=>r.id)).size,11)
 assert.equal(first.rows[0].referenceId,'Posted')
 assert.equal((await page({status:'pending'})).rows.length,10)
 assert.equal((await page({search:'wire-11'})).rows[0].referenceId,'Wire-11')
 assert.equal((await page({sort:'highest'})).rows[0].referenceId,'Wire-9')
})

test('member account selectors omit the raw number, including on older schemas',async()=>{
  const {accountService}=await load('/src/services/accountService.ts')
  let legacy=false
  transport=async url=>{
    const projection=url.searchParams.get('select')
    assert.doesNotMatch(projection,/account_number|\*/)
    assert.equal(url.searchParams.get('user_id'),'eq.'+member)
    if(legacy && projection.includes('account_suffix')) return json({code:'42703'},400)
    return json([{id:ticket,user_id:member,account_number:'123456789012',account_suffix:legacy?null:'9012'}])
  }
  const [a]=await accountService.getAccounts(member)
  assert.equal(a.accountNumber,'••••9012')
  assert.doesNotMatch(JSON.stringify(a),/123456789012/)
  legacy=true
  assert.equal((await accountService.getAccountById(ticket,member)).accountNumber,'')
})

test('staff account operations pin the AAL2 bearer and omit raw identifiers and audit details',async()=>{
  const handler=(await load('/api/admin-center.ts')).default
  env('SUPABASE_URL',origin)
  env('SUPABASE_SERVICE_ROLE_KEY','fixture')
  env('VERCEL_ENV','test')
  env('VITE_SUPABASE_URL',origin)
  let calls=0
  const raw='123456789012'
  async function invoke(operation,role='SUPER_ADMIN',token=creditSession()){
    transport=async(url,opts)=>{
      if(url.pathname.endsWith('/auth/v1/user'))return json({id:member,factors:[{status:'verified'}]})
      if(url.pathname.endsWith('/admin_roles'))return json(role?[{role}]:[])
      calls++
      assert.equal(new Headers(opts.headers).get('authorization'),'Bearer '+token)
      assert.ok(url.pathname.endsWith('/rpc/'+operation))
      const text='memo '+raw+' end'
      if(operation==='balance_detail')return json({account:raw,recorded:'123456.00',
        rows:[{description:text,ref:text,classification:text,status:text},{description:'safe',ref:'1234-5678 9012'}],
        requests:[{reference:text,reason:text,evidence:text,status:text}],
        audit:[{action:text,details:{account_number:raw}}]})
      return json([{account_id:ticket,account_number:raw,unexpected:raw,member_name:text,email:text,reference:text}])
    }
    const res={status(n){this.code=n;return this},setHeader(){},json(data){this.data=data}}
    await handler({method:'POST',query:{view:'account-operations'},headers:{authorization:'Bearer '+token},
      body:{operation,p_member_id:ticket,p_account:ticket,p_currency:'USD',p_page:0,p_search:'Alice'}},res)
    return res
  }
  for(const role of [null,'ADMIN','READ_ONLY']) assert.equal((await invoke('balance_detail',role)).code,403)
  assert.equal((await invoke('balance_detail','SUPER_ADMIN',creditSession('aal1'))).code,403)
  env('VITE_REVIEW_BALANCE_WORKSPACE','false')
  assert.equal((await invoke('create_member_checking_account')).code,503)
  env('VITE_REVIEW_BALANCE_WORKSPACE','true')
  assert.equal((await invoke('not_approved')).code,400)
  assert.equal(calls,0)
  for(const operation of ['balance_detail','create_member_checking_account','balance_review','pending_balance_reviews']){
    const result=await invoke(operation)
    assert.equal(result.code,200)
    assert.match(JSON.stringify(result.data),/••••9012/)
    const output=JSON.stringify(result.data)
    assert.doesNotMatch(output,/123456789012|1234-5678|details/)
    const redactions=output.match(/\[redacted\]/g)??[]
    if(operation==='balance_detail'){
      assert.equal(redactions.length,10)
      assert.match(output,/safe/)
      assert.match(output,/123456.00/)
    }else assert.equal(redactions.length,operation==='balance_review'?2:operation==='pending_balance_reviews'?1:0)
  }
  assert.equal(calls,4)
})

test('ledger free text is redacted before dashboard, PDF and export presentation',async()=>{
 const {mapLedgerRow}=await load('/src/utils/ledgerMapping.ts')
 const row=mapLedgerRow({description:'Account 1234-5678-9012',reference_id:'ref １２３４５６７８９０１２',
   category:'private 123456789012',amount:'123456.78',entry_type:'deposit'})
 assert.deepEqual([row.description,row.referenceId,row.category],Array(3).fill('[redacted]'))
 assert.equal(row.amount,'123456.78')
})
