import assert from 'node:assert/strict'
import test from 'node:test'
import {requestEmailChange} from '../src/lib/settingsEmail.ts'
test('email change requires current verified identity and password; submits only an Auth change request',async()=>{
 globalThis.window={location:{origin:'https://portal.example'}}
 const user={id:'member',email:'old@example.test',email_confirmed_at:'now'},calls=[]
 const auth={getUser:async()=>({data:{user}})},verifier={signInWithPassword:async({password})=>({data:{user:password==='right'?user:null}}),updateUser:async(...args)=>{calls.push(args);return {error:null,data:{user:{...user,new_email:args[0].email}}}}}
 const change=(id,p,ok)=>requestEmailChange(auth,verifier,id,'new@example.test',p,()=>ok)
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
   await requestEmailChange(auth,verifier,user.id,next.email,'fixture',()=>true)
   for(const invalid of [user,null,{...next,id:'other'},{...next,email_confirmed_at:null},{...next,new_email:'pending@example.test'}])
     assert.equal(await matchesEmailChange(user.id,invalid),false)
   assert.equal(await matchesEmailChange(user.id,next),true)
   assert.equal(await matchesEmailChange(user.id,next),false)
   await requestEmailChange(auth,verifier,user.id,next.email,'fixture',()=>true)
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
   await assert.rejects(requestEmailChange(auth,verifier,user.id,'new@example.test','fixture',()=>true),pattern)
  }
 } finally { delete globalThis.window }
})
