import test from 'node:test'
import assert from 'node:assert/strict'
import {capturePasswordLink} from '../src/lib/passwordLink.ts'

for (const type of ['invite','recovery']) test(type + ' establishes only the verified recipient session and exchanges once', async () => {
  let cleaned = 0, calls = 0
  const link = capturePasswordLink(new URL('https://preview.example/reset-password#type='+type+'&token_hash=fixture'), () => ++cleaned)
  const auth = { setSession:async()=>({data:{session:{access_token:'recovery-fixture',user:{id:'fixture-recipient'}}}}), async verifyOtp(params) {
    calls++; assert.deepEqual(params,{type,token_hash:'fixture'})
    return {data:{session:{access_token:'recovery-fixture',user:{id:'fixture-recipient'}}}}
  }}
  assert.equal(cleaned,1)
  assert.deepEqual(await Promise.all([link.verify(auth,auth),link.verify(auth,auth)]),['fixture-recipient','fixture-recipient'])
  assert.equal(link.matchesSession('recovery-fixture'),true)
  assert.equal(link.matchesSession('other-session'),false)
  assert.equal(calls,1); link.finish(); assert.equal(link.matchesSession('recovery-fixture'),false); await assert.rejects(link.verify(auth,auth))
})

test('invalid, expired or mismatched links cannot use a previous login', async () => {
  const auth = { initialize: async()=>({}), getSession:async()=>({data:{session:{access_token:'old',user:{id:'previous'}}}}),
    verifyOtp:async()=>({data:{session:null},error:Error()}), exchangeCodeForSession:async()=>({data:{session:null},error:Error()}) }
  for (const tail of ['#type=invite&access_token=different','#type=invite&token_hash=expired','?code=invalid','#error_code=otp_expired'])
    await assert.rejects(capturePasswordLink(new URL('https://preview.example/reset-password'+tail),()=>{}).verify(auth,auth))
  assert.equal(capturePasswordLink(new URL('https://preview.example/reset-password'),()=>{}),null)
})

test('Supabase SDK verifies invite and recovery, installs a session and uses it to update the recipient', async () => {
  const {createClient} = await import('@supabase/supabase-js')
  for (const type of ['invite','recovery']) {
    const user = {id:crypto.randomUUID(),aud:'authenticated',role:'authenticated'}
    const token = ['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'fixture'].join('.')
    let updates = 0
    const auth = createClient('https://fixture.invalid','fixture-public',{auth:{persistSession:false,autoRefreshToken:false},global:{
      fetch:async(input,init)=>{
        const path = new URL(input).pathname
        let body
        if(path==='/auth/v1/verify'){
          assert.equal(JSON.parse(init.body).type,type)
          body = {access_token:token,refresh_token:'fixture',expires_in:3600,token_type:'bearer',user}
        } else {
          assert.equal(path,'/auth/v1/user')
          assert.equal(new Headers(init.headers).get('authorization'),'Bearer '+token)
          if(init.method==='PUT') updates++
          body=user
        }
        return new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}})
      }
    }}).auth
    const link=capturePasswordLink(new URL('https://preview.example/reset-password#type='+type+'&token_hash=fixture'),()=>{})
    assert.equal(await link.verify(auth,auth),user.id)
    assert.equal((await auth.getUser()).data.user.id,user.id)
    assert.equal((await auth.updateUser({password:crypto.randomUUID()})).error,null)
    assert.equal(updates,1)
    link.finish()
  }
})

test('only the SDK recovery verifier authorizes a PKCE reset, independently of URL type', async () => {
  const { createClient } = await import('@supabase/supabase-js')
  for (const purpose of ['recovery', 'signin']) {
    const user = { id: crypto.randomUUID(), aud: 'authenticated', role: 'authenticated' }
    const now = Math.floor(Date.now()/1000)
    const token = ['header', Buffer.from(JSON.stringify({sub:user.id,exp:now+3600})).toString('base64url'), 'sig'].join('.')
    const stored = new Map()
    const key = 'test-password-' + purpose
    let exchanges = 0, installs = 0
    const makeAuth = () => createClient('https://fixture.invalid', 'fixture-public', {
      auth: { storageKey:key, flowType:'pkce', autoRefreshToken:false, detectSessionInUrl:false,
        storage:{ getItem:k=>stored.get(k)??null, setItem:(k,v)=>stored.set(k,v), removeItem:k=>stored.delete(k) } },
      global: { fetch:async(input, init)=>{
        const path = new URL(input).pathname
        if (path.endsWith('/recover')) {
          assert.ok(JSON.parse(init.body).code_challenge)
          return Response.json({})
        }
        assert.equal(path,'/auth/v1/token')
        assert.ok(JSON.parse(init.body).code_verifier)
        exchanges++
        return Response.json({user,access_token:token,refresh_token:'fixture',token_type:'bearer',expires_in:3600})
      } }
    }).auth
    const origin = 'https://preview.example/reset-password'
    const issuer = makeAuth()
    if (purpose === 'recovery') {
      assert.equal((await issuer.resetPasswordForEmail('fixture@example.invalid',{redirectTo:origin})).error,null)
    } else {
      assert.equal((await issuer.signInWithOAuth({provider:'github',options:{redirectTo:origin,skipBrowserRedirect:true}})).error,null)
    }
    const link = capturePasswordLink(new URL(origin+'?code=fixture&type=recovery'),()=>{})
    const portal = { setSession:async()=>{ installs++;return {data:{session:{user,access_token:token}},error:null} } }
    const receiver = makeAuth()
    if (purpose === 'recovery') {
      assert.equal(await link.verify(portal,receiver),user.id)
      link.finish()
      await assert.rejects(link.verify(portal,receiver))
      const reopened = capturePasswordLink(new URL(origin+'?code=fixture'),()=>{})
      await assert.rejects(reopened.verify(portal,makeAuth()))
    } else await assert.rejects(link.verify(portal,receiver))
    assert.equal(installs, purpose==='recovery'?1:0)
    assert.equal(exchanges,1)
  }
})

test('cancelled, ambiguous and bearer-only callbacks cannot enable the reset form', async()=>{
  for (const suffix of ['?error=access_denied&code=fixture','?code=a&code=b',
    '?code=fixture#type=recovery&token_hash=fixture','#type=recovery&access_token=existing',
    '?provider=github&code=fixture']) {
    let cleaned=0, calls=0
    const link=capturePasswordLink(new URL('https://preview.example/reset-password'+suffix),()=>cleaned++)
    const auth=new Proxy({}, {get(){calls++;throw Error('unexpected SDK call')}})
    await assert.rejects(link.verify(auth,auth))
    assert.equal(cleaned,1);assert.equal(calls,0)
  }
  assert.equal(capturePasswordLink(new URL('https://preview.example/auth/callback?code=email'),()=>assert.fail()),null)
})
