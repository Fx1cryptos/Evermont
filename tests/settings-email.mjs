import assert from 'node:assert/strict'
import test from 'node:test'
import {requestEmailChange} from '../src/lib/settingsEmail.ts'
test('email change requires current verified identity and password; submits only an Auth change request',async()=>{
 globalThis.window={location:{origin:'https://portal.example'}}
 const user={id:'member',email:'old@example.test',email_confirmed_at:'now'},calls=[]
 const auth={getUser:async()=>({data:{user}})},verifier={signInWithPassword:async({password})=>({data:{user:password==='right'?user:null}}),updateUser:async(...args)=>{calls.push(args);return {error:null}}}
 const change=(id,p,ok)=>requestEmailChange(auth,verifier,id,'new@example.test',p,()=>ok)
 await assert.rejects(change('other','right',true));await assert.rejects(change('member','bad',true));await assert.rejects(change('member','right',false))
 assert.equal(calls.length,0);await change('member','right',true);assert.deepEqual(calls,[[{email:'new@example.test'},{emailRedirectTo:'https://portal.example/settings'}]])
 verifier.updateUser=async()=>({error:Error('rate limited')});await assert.rejects(change('member','right',true),/rate limited/)
})
