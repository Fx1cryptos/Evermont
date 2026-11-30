import test from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { captureGithubCallback, completeGithubOAuth, githubReturnUrl, startGithubOAuth } from '../src/lib/githubOAuth.ts'

const origin = 'https://approved-staging.vercel.app'
const target = origin + '/auth/callback?provider=github'
const backend = 'https://fixture.invalid'
const publicKey = 'fixture'
const user = { id: 'fixture-member', aud: 'authenticated', role: 'authenticated' }
const token = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ sub:user.id, exp:Math.floor(Date.now()/1000)+3600 })).toString('base64url'), 'c2ln'].join('.')
const json = (body, status = 200) => Response.json(body, {status})
function storage() {
  const data = new Map()
  return { getItem:key => data.get(key) ?? null, setItem:(key,val) => data.set(key,val), removeItem:key=>data.delete(key) }
}

test('approved origin is exact; email and recovery callbacks remain separate', () => {
  assert.equal(githubReturnUrl(origin, origin), target)
  assert.equal(githubReturnUrl(origin,'https://evermontcredit.online'), null)
  assert.equal(githubReturnUrl('',origin), null)
  assert.equal(captureGithubCallback(new URL(origin+'/auth/callback?code=email'),()=>assert.fail()),null)
  assert.equal(captureGithubCallback(new URL(origin+'/reset-password?provider=github'),()=>assert.fail()),null)
})

for (const [scenario, expected] of [['valid','success'],['incomplete','incomplete'],['rejected','invalid'],['expired','invalid'],
  ['denied','denied'],['orphan','invalid'],['profile','profile'],['wrong-user','session']]) {
  test('GitHub callback: '+scenario,async()=>{
    const tracker=storage(), pkce=storage(), portalStore=storage()
    let exchange=0, profile=0, cleaned=0
    const fetch=async(input,init)=>{
      const url=new URL(input)
      if(url.pathname.endsWith('/token')){
        exchange++
        assert.equal(url.searchParams.get('grant_type'),'pkce')
        const body=JSON.parse(init.body)
        assert.equal(body.auth_code,'fixture-code')
        assert.ok(body.code_verifier.length>=43)
        if(scenario==='rejected')return json({error_code:'flow_state_expired',msg:'Authorization expired'},400)
        return json({access_token:token,refresh_token:'fixture-refresh',expires_in:3600,token_type:'bearer',user})
      }
      if(url.pathname.endsWith('/user'))return json(scenario==='wrong-user'?{...user,id:'unrelated'}:user)
      if(url.pathname.endsWith('/rpc/ensure_github_member_profile')){
        profile++
        assert.equal(new Headers(init.headers).get('authorization'),'Bearer '+token)
        assert.deepEqual(JSON.parse(init.body),{})
        return scenario==='profile'?json({message:'Profile unavailable',code:'42501'},403):json(scenario!=='incomplete')
      }
      assert.fail(url.pathname)
    }
    const client=(storage,storageKey,flowType)=>createClient(backend,publicKey,{
      auth:{flowType,storage,storageKey,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch}
    })
    if (scenario!=='orphan') {
      const redirect = new URL(await startGithubOAuth(client(pkce,'github','pkce').auth,target,tracker,1000))
      assert.equal(redirect.searchParams.get('redirect_to'),target)
      assert.equal(redirect.searchParams.get('provider'),'github')
      assert.equal(redirect.searchParams.has('skip_http_redirect'),false)
      assert.equal(redirect.searchParams.get('code_challenge_method'),'s256')
    }
    const callback=captureGithubCallback(new URL(target+(scenario==='denied'?'&error=access_denied':'&code=fixture-code')),()=>cleaned++)
    assert.equal(cleaned,1)
    const portal=client(portalStore,'portal','implicit')
    const result=await completeGithubOAuth(callback,client(pkce,'github','pkce'),portal.auth,tracker,scenario==='expired'?1000000:2000)
    assert.equal(result,expected)
    const authorized=result==='success'||result==='incomplete'
    assert.equal(Boolean((await client(portalStore,'portal','implicit').auth.getSession()).data.session),authorized)
    if(authorized)assert.equal((await portal.auth.getSession()).data.session.user.id,user.id)
    assert.equal(exchange,['denied','expired','orphan'].includes(scenario)?0:1)
    assert.equal(profile,['profile','valid','incomplete'].includes(scenario)?1:0)
  })
}
