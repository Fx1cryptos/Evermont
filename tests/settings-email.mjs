import assert from 'node:assert/strict'
import test from 'node:test'
import {requestEmailChange} from '../src/lib/settingsEmail.ts'
test('email change requires current verified identity and password; submits only an Auth change request',async()=>{
 globalThis.window={location:{origin:'https://portal.example'}}
 const user={id:'member',email:'old@example.test',email_confirmed_at:'now'},calls=[]
 const auth={getUser:async()=>({data:{user}})},verifier={signInWithPassword:async({password})=>({data:{user:password==='right'?user:null}}),updateUser:async(...args)=>{calls.push(args);return {error:null,data:{user:{...user,new_email:args[0].email}}}}}
 const change=(id,p,ok)=>requestEmailChange(auth,verifier,id,'new@example.test',p,()=>ok,async()=>{})
 await assert.rejects(change('other','right',true));await assert.rejects(change('member','bad',true));await assert.rejects(change('member','right',false))
 assert.equal(calls.length,0);await change('member','right',true);assert.deepEqual(calls,[[{email:'new@example.test'},{emailRedirectTo:'https://portal.example/auth/callback?intent=email-change'}]])
 verifier.updateUser=async()=>({error:Error('rate limited')});await assert.rejects(change('member','right',true),/rate limited/)
})

test('email confirmation requires the requested address on the original verified identity',async()=>{
 const {matchesEmailChange}=await import('../src/lib/settingsEmail.ts')
 const store=new Map()
 globalThis.localStorage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)}
 globalThis.window={location:{origin:'https://portal.example'}}
 const user={id:'member',email:'old@example.test',email_confirmed_at:'now'}
 const next={...user,email:'new@example.test'}
 const auth={getUser:async()=>({data:{user}})}
 const verifier={signInWithPassword:auth.getUser,updateUser:async()=>({data:{user:{...user,new_email:next.email}}})}
 try {
   assert.equal(await matchesEmailChange(user.id,next),false)
   await requestEmailChange(auth,verifier,user.id,next.email,'fixture',()=>true,async()=>{})
   for(const invalid of [user,null,{...next,id:'other'},{...next,email_confirmed_at:null},{...next,new_email:'pending@example.test'}])
     assert.equal(await matchesEmailChange(user.id,invalid),false)
   assert.equal(await matchesEmailChange(user.id,next),true)
   assert.equal(await matchesEmailChange(user.id,next),false)
   await requestEmailChange(auth,verifier,user.id,next.email,'fixture',()=>true,async()=>{})
   const key='evermont-email-intent'
   store.set(key,JSON.stringify({...JSON.parse(store.get(key)),expires:Date.now()-1}))
   assert.equal(await matchesEmailChange(user.id,next),false)
 } finally { delete globalThis.localStorage; delete globalThis.window }
})

test('duplicate, throttled and unknown email failures return only safe guidance',async()=>{
 globalThis.window={location:{origin:'https://portal.example'}}
 const user={id:'member',email:'old@example.test',email_confirmed_at:'now'}
 const auth={getUser:async()=>({data:{user}})}
 try {
  for(const [error,pattern] of [[{code:'email_exists'},/different email/],[{status:429},/rate limited/],[{message:'internal detail'},/connection/]]){
   const verifier={signInWithPassword:auth.getUser,updateUser:async()=>({error})}
   await assert.rejects(requestEmailChange(auth,verifier,user.id,'new@example.test','fixture',()=>true,async()=>{}),pattern)
  }
 } finally { delete globalThis.window }
})

test('email confirmation, MFA, safe provider failure and sign-in with the new identity only',async()=>{
 const {confirmedAddress,maskedLogin,matchesEmailChange,pendingEmailChange}=await import('../src/lib/settingsEmail.ts')
 const {confirmPasswordFactor}=await import('../src/lib/settingsPassword.ts')
 const {createClient}=await import('@supabase/supabase-js')
 const id=crypto.randomUUID(),old='member@example.invalid',target='next@example.invalid'
 assert.throws(()=>confirmedAddress(old,target),/match/)
 assert.equal(confirmedAddress(target.toUpperCase(),target),target)
 assert.equal(maskedLogin(old),'m•••@e•••')
 const user={id,email:old,email_confirmed_at:'now',factors:[{id:'factor',factor_type:'totp',status:'verified'}]}
 const token='e30.'+Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture'
 const session={user,expires_in:3600,access_token:token,token_type:'bearer',refresh_token:'fixture'}
 let mailDown=true, attempts=0
 const client=()=>createClient('https://fixture.invalid','fixture-public',{auth:{
   persistSession:false,autoRefreshToken:false,detectSessionInUrl:false
 },global:{fetch:async(url,init)=>{
   const path=new URL(url).pathname, body=JSON.parse(init.body||'{}')
   if(path.endsWith('/token') && body.email===user.email && body.password==='Previous1')return Response.json(session)
   if(path.endsWith('/user') && init.method==='PUT'){
     attempts++
     if(mailDown)return Response.json({message:'delivery failed'},{status:422})
     user.new_email=body.email
     return Response.json(user)
   }
   return Response.json({message:'invalid'},{status:400})
 }}}).auth
 const store=new Map()
 const portal={getUser:async()=>({data:{user}})}
 globalThis.window={location:{origin:'https://portal.example'}}
 globalThis.localStorage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)}
 try{
   const challenge={mfa:{challengeAndVerify:async({code})=>code==='123456'?{data:session}:{error:Error()}}}
   const submit=code=>requestEmailChange(portal,client(),id,target,'Previous1',()=>true,
      identity=>confirmPasswordFactor(challenge,identity,code))
   await assert.rejects(submit('000000'),/authenticator/i)
   assert.equal(attempts,0)
   await assert.rejects(submit('123456'),/connection/)
   assert.equal(store.size,0)
   mailDown=false
   await submit('123456')
   assert.equal(await matchesEmailChange(id,user),false)
   assert.equal(await pendingEmailChange(id,user),true)
   assert.equal(await pendingEmailChange(id,{...user,new_email:'other@example.invalid'}),false)
   assert.equal(await pendingEmailChange('other',user),false)
   assert.equal(user.email,old)
   user.email=user.new_email
   delete user.new_email
   assert.equal(await matchesEmailChange(id,user),true)
   assert.equal(await matchesEmailChange(id,user),false)
   const login=email=>client().signInWithPassword({email,password:'Previous1'})
   assert.ok((await login(old)).error)
   assert.equal((await login(target)).data.user.id,id)
 }finally{delete globalThis.window; delete globalThis.localStorage}
})
