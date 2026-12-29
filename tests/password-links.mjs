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
  assert.deepEqual(await Promise.all([link.verify(auth),link.verify(auth)]),['fixture-recipient','fixture-recipient'])
  assert.equal(link.matchesSession('recovery-fixture'),true)
  assert.equal(link.matchesSession('other-session'),false)
  assert.equal(calls,1); link.finish(); assert.equal(link.matchesSession('recovery-fixture'),false); await assert.rejects(link.verify(auth))
})

test('invalid, expired or mismatched links cannot use a previous login', async () => {
  const auth = { initialize: async()=>({}), getSession:async()=>({data:{session:{access_token:'old',user:{id:'previous'}}}}),
    verifyOtp:async()=>({data:{session:null},error:Error()}), exchangeCodeForSession:async()=>({data:{session:null},error:Error()}) }
  for (const tail of ['#type=invite&access_token=different','#type=invite&token_hash=expired','?code=invalid','#error_code=otp_expired'])
    await assert.rejects(capturePasswordLink(new URL('https://preview.example/reset-password'+tail),()=>{}).verify(auth))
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
    assert.equal(await link.verify(auth),user.id)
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
    let exchanges = 0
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
    // No shared portal client participates in either exchange.
    const receiver = makeAuth()
    if (purpose === 'recovery') {
      assert.equal(await link.verify(receiver),user.id)
      link.finish()
      await assert.rejects(link.verify(receiver))
      const reopened = capturePasswordLink(new URL(origin+'?code=fixture'),()=>{})
      await assert.rejects(reopened.verify(makeAuth()))
    } else await assert.rejects(link.verify(receiver))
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
    await assert.rejects(link.verify(auth))
    assert.equal(cleaned,1);assert.equal(calls,0)
  }
  assert.equal(capturePasswordLink(new URL('https://preview.example/auth/callback?code=email'),()=>assert.fail()),null)
})

test('portal root recovery returns select the branded reset route before routing, without retaining secrets', async()=>{
  const {createServer}=await import('vite')
  const {resolve}=await import('node:path')
  const server=await createServer({configFile:false,envFile:false,appType:'custom',
    ssr:{noExternal:['react-helmet-async']},esbuild:{jsx:'automatic'}, resolve:{alias:{'@':resolve('src'),'react-router-dom':new URL(import.meta.resolve('react-router-dom')).pathname}},
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}})
  try {
    let location=new URL('https://portal.example/?type=recovery&token_hash=fixture')
    globalThis.window={location,history:{replaceState(_state,_title,path){
      location=new URL(path,location)
      window.location=location
    }}}
    const {passwordLink}=await server.ssrLoadModule('/src/lib/authCallback.ts')
    delete globalThis.window
    assert.equal(location.href,'https://portal.example/reset-password')
    const session={access_token:'synthetic',user:{id:'recipient'}}
    assert.equal(await passwordLink.verify({verifyOtp:async input=>{
      assert.deepEqual(input,{type:'recovery',token_hash:'fixture'})
      return {data:{session},error:null}
    }}),'recipient')
    const {render}=await server.ssrLoadModule('/src/entry-server.tsx')
    const {html}=render(location.pathname)
    assert.match(html,/Choose a new password/)
    assert.match(html,/evermont-logo.jpeg/)
    assert.doesNotMatch(html,/fixture|token_hash/)
  } finally {delete globalThis.window;await server.close()}
})

test('fallback PKCE still requires recovery purpose; unrelated landings stay untouched', async()=>{
  for (const suffix of ['/?code=fixture','/#type=recovery&token_hash=fixture','/reset-password/?code=fixture']){
    let path
    const link=capturePasswordLink(new URL('https://portal.example'+suffix),value=>{path=value})
    assert.equal(path,'/reset-password')
    await assert.rejects(link.verify({
      exchangeCodeForSession:async()=>({data:{redirectType:null,session:{access_token:'wrong',user:{id:'other'}}}}),
      verifyOtp:async()=>({error:{code:'otp_expired'}}),
    }))
    assert.equal(link.expired,suffix.includes('token_hash'))
    assert.equal(link.matchesSession('wrong'),false)
  }
  for (const suffix of ['/','/?code=x&provider=github','/?type=signup&code=x','/auth/callback?code=x']) {
    assert.equal(capturePasswordLink(new URL('https://portal.example'+suffix),()=>assert.fail()),null)
  }
})
