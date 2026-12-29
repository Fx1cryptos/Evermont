import test from 'node:test'
import assert from 'node:assert/strict'
import {capturePasswordLink} from '../src/lib/passwordLink.ts'
import {changeSettingsPassword} from '../src/lib/settingsPassword.ts'

test('recovery links tolerate a trailing slash and consume the verifier exactly once',async()=>{
 let calls=0
 const link=capturePasswordLink(new URL('https://fixture.invalid/reset-password/#type=recovery&token_hash=example'),()=>{})
 assert.ok(link)
 const auth={verifyOtp:async()=>{calls++;return {data:{session:{user:{id:'member'},access_token:'fixture'}}}}}
 assert.equal(await link.verify(auth),'member')
 link.finish()
 await assert.rejects(link.verify(auth))
 assert.equal(calls,1)
})

test('enrolled member completes MFA on the private password session before updating',async()=>{
 const user={id:'member',email:'member@example.invalid',factors:[{id:'factor',factor_type:'totp',status:'verified'}]}
 const getUser=async()=>({data:{user}})
 const calls=[]
 const verifier={signInWithPassword:getUser,mfa:{challengeAndVerify:async input=>{
   calls.push(input.factorId)
   return input.code==='123456'?{data:{user,access_token:'fixture'}}:input.code==='111111'?{data:{user}}:{error:{code:'invalid'}}
 }},updateUser:async()=>{calls.push('updated');return getUser()}}
 const submit=code=>changeSettingsPassword({getUser},verifier,user.id,()=>true,'Original1','Changed1',code)
 await assert.rejects(submit(''),/authenticator/i)
 await assert.rejects(submit('000000'),/authenticator/i)
 await assert.rejects(submit('111111'),/authenticator/i)
 await submit('123456')
 assert.deepEqual(calls,['factor','factor','factor','updated'])
})

test('member campaign is informational only on both inclusive dates and expires at Pacific midnight',async()=>{
 const {memberWinterStatus}=await import('../shared/memberWinter.ts')
 for(const [instant,phase] of [
   ['2026-12-28T07:59:59.999Z','upcoming'],
   ['2026-12-28T08:00:00Z','pending'],
   ['2027-01-11T07:59:59.999Z','pending'],
   ['2027-01-11T08:00:00Z','expired'],
 ]){
  const status=memberWinterStatus(Date.parse(instant))
  assert.equal(status.phase,phase)
  assert.equal(status.acceptingClaims,false)
 }
})

test('SDK reset request, single-use confirmation, password replacement and fresh sign-in with isolated transport',async()=>{
 const {createClient}=await import('@supabase/supabase-js')
 const email='member@example.invalid'
 const user={id:crypto.randomUUID(),email,role:'authenticated',aud:'authenticated'}
 const token='e30.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture'
 const session={user,expires_in:3600,access_token:token,token_type:'bearer',refresh_token:'fixture'}
 let pending=false, password='Previous1'
 const client=()=>createClient('https://fixture.invalid','fixture-public',{auth:{
    persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,
 },global:{fetch:async(url,init)=>{
   const path=new URL(url).pathname
   const body=init.body?JSON.parse(init.body):{}
   if(path.endsWith('/recover')){
     assert.equal(body.email,email)
     assert.equal(new URL(url).searchParams.get('redirect_to'),'https://portal.example/reset-password')
     pending=true
     return Response.json({})
   }
   if(path.endsWith('/verify') && pending && body.type==='recovery' && body.token_hash==='fixture'){
     pending=false
     return Response.json(session)
   }
   if(path.endsWith('/user')){
     assert.equal(new Headers(init.headers).get('authorization'),'Bearer '+token)
     if(init.method==='PUT')password=body.password
     return Response.json(user)
   }
   if(path.endsWith('/token') && body.email===email && body.password===password) return Response.json(session)
   return Response.json({message:'Expired or invalid'},{status:400})
 }}}).auth
 const auth=client()
 assert.equal((await auth.resetPasswordForEmail(email,{redirectTo:'https://portal.example/reset-password'})).error,null)
 const link=()=>capturePasswordLink(new URL('https://portal.example/reset-password#type=recovery&token_hash=fixture'),()=>{})
 assert.equal(await link().verify(auth),user.id)
 assert.equal((await auth.updateUser({password:'Replaced2'})).data.user.id,user.id)
 await assert.rejects(link().verify(client()))
 assert.ok((await client().signInWithPassword({email,password:'Previous1'})).error)
 assert.equal((await client().signInWithPassword({email,password:'Replaced2'})).data.user.id,user.id)
})
