import test from 'node:test'
import assert from 'node:assert/strict'
import {captureAttempt, invalidateAuthAttempts, guardedInstall, checkSessionWrite, submissionGate} from '../src/lib/authAttempt.ts'
import {capturePasswordLink} from '../src/lib/passwordLink.ts'
import {completeGithubOAuth} from '../src/lib/githubOAuth.ts'
import {changeSettingsPassword} from '../src/lib/settingsPassword.ts'
const storage = new Map()
globalThis.localStorage = {getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
globalThis.location = {pathname:'/auth/callback'}
globalThis.history = {state:{key:'start'}}
const deferred = () => Promise.withResolvers()
const user={id:'fixture',email:'fixture@example.invalid'}
const access_token='e30.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture'
const session={access_token,refresh_token:'fixture',user}

for(const event of ['unmount','logout','account switch'])test('late isolated recovery: '+event,async()=>{
 const link=capturePasswordLink(new URL('https://fixture.invalid/reset-password?code=fixture'),()=>{})
 const pending=deferred(), attempt=captureAttempt()
 const recovery={exchangeCodeForSession:()=>pending.promise}
 const verified=link.verify(recovery)
 // Auth events consume the link; page cleanup cancels its local attempt.
 if(event==='unmount')attempt.cancel()
 else invalidateAuthAttempts()
 link.finish()
 pending.resolve({data:{session,redirectType:'recovery'}})
 await assert.rejects(verified);assert.equal(attempt.current(),false)
 assert.equal(link.matchesSession(access_token),false)
})
test('StrictMode reattachment shares one verification without a portal write',async()=>{
 const link=capturePasswordLink(new URL('https://fixture.invalid/reset-password?code=fixture'),()=>{})
 const pending=deferred();let calls=0
 const recovery={exchangeCodeForSession(){calls++;return pending.promise}}
 const first=link.verify(recovery),again=link.verify(recovery)
 pending.resolve({data:{session,redirectType:'recovery'}})
 assert.deepEqual(await Promise.all([first,again]),[user.id,user.id]);assert.equal(calls,1)
})
test('GitHub and password submissions acquire the same synchronous gate',()=>{
 for(const order of [['github','password'],['password','github']]){
  const gate=submissionGate(),started=order.filter(()=>gate.begin())
  assert.deepEqual(started,order.slice(0,1));gate.end();assert.equal(gate.begin(),true)
 }
})
test('obsolete GitHub callback cannot install after the profile lookup returns',async()=>{
 const attempt=captureAttempt(), pending=deferred(), reached=deferred()
 const oauth={auth:{exchangeCodeForSession:async()=>({data:{session}}),getUser:async()=>({data:{user}})},
  rpc:()=>{reached.resolve();return pending.promise}}
 const result=completeGithubOAuth({code:'fixture'},oauth,{setSession:()=>assert.fail()},
  {getItem:()=>'1000',removeItem(){}},1001,attempt.current)
 await reached.promise;invalidateAuthAttempts();pending.resolve({data:true})
 assert.equal(await result,'session')
})
test('navigation while setSession awaits its identity lookup rejects the final storage write',async()=>{
 const attempt=captureAttempt(),pending=deferred()
 const op=guardedInstall(access_token,attempt.current,async()=>{
  await pending.promise;checkSessionWrite(JSON.stringify(session))
 })
 history.state.key='different';pending.resolve();await assert.rejects(op,/expired/)
})
for(const event of ['logout','another member'])test('Settings reauthentication during '+event+' never updates a password or installs a session',async()=>{
 const attempt=captureAttempt(),pending=deferred(),started=deferred();let identity=user
 const portal={getUser:async()=>({data:{user:identity}})}
 const verifier={signInWithPassword:()=>{started.resolve();return pending.promise},updateUser:()=>assert.fail()}
 const op=changeSettingsPassword(portal,verifier,user.id,attempt.current,'synthetic','synthetic-new')
 await started.promise
 if(event==='logout'){identity=null;invalidateAuthAttempts()}else identity={id:'other'}
 pending.resolve({data:{user}});await assert.rejects(op,/session changed/)
})

test('the actual SDK setSession storage operation cannot overwrite a later login',async()=>{
 const {createClient}=await import('@supabase/supabase-js')
 const pending=deferred(),started=deferred(),attempt=captureAttempt()
 const store=new Map(), key='fixture-portal'
 const portal=createClient('https://fixture.invalid','fixture',{
  auth:{storageKey:key,autoRefreshToken:false,detectSessionInUrl:false,storage:{
   getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k),
   setItem(k,v){if(k===key)checkSessionWrite(v);store.set(k,v)}
  }},global:{fetch:async()=>{started.resolve();await pending.promise;return Response.json(user)}}
 })
 const jwt='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:user.id,session_id:crypto.randomUUID(),exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.c2ln'
 const op=guardedInstall(jwt,attempt.current,()=>portal.auth.setSession({access_token:jwt,refresh_token:'fixture'}))
 await started.promise;invalidateAuthAttempts();store.set(key,'newer fixture session');pending.resolve()
 await assert.rejects(op,/expired/);assert.equal(store.get(key),'newer fixture session')
})

test('storage quota cannot block logout or preserve a pending attempt',()=>{
 const attempt=captureAttempt(),save=localStorage.setItem
 localStorage.setItem=()=>{throw Error('QuotaExceededError')}
 try{invalidateAuthAttempts();assert.equal(attempt.current(),false)}finally{localStorage.setItem=save}
})
test('the captured OAuth epoch cannot follow a newer competing attempt',()=>{
 invalidateAuthAttempts();const attempt=captureAttempt(),saved=attempt.epoch
 invalidateAuthAttempts();assert.equal(attempt.epoch,saved);assert.equal(attempt.current(),false)
})

test('password change reaches the authentication provider and the previous password no longer works',async()=>{
  const {createClient}=await import('@supabase/supabase-js')
  let activePassword='Original1',updates=0
  const now=Math.floor(Date.now()/1000)
  const jwt='e30.'+Buffer.from(JSON.stringify({sub:user.id,exp:now+3600,session_id:'fixture'})).toString('base64url')+'.fixture'
  const fixtureFetch=async(input,init={})=>{
    const path=new URL(input.url||input).pathname
    const body=init.body?JSON.parse(init.body):{}
    if(path.endsWith('/token')){
      if(body.email!==user.email||body.password!==activePassword) return Response.json({code:'invalid_credentials',message:'Invalid credentials'},{status:400})
      return Response.json({access_token:jwt,refresh_token:'fixture',expires_in:3600,token_type:'bearer',user})
    }
    if(path.endsWith('/user')&&init.method==='PUT'){
      assert.equal(body.current_password,activePassword)
      if (body.password.length<8) return Response.json({code:'weak_password',message:'Weak password'},{status:422})
      activePassword=body.password;updates++
      return Response.json(user)
    }
    throw Error('Unexpected fixture request')
  }
  const auth=()=>createClient('https://fixture.invalid','fixture',{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:false},global:{fetch:fixtureFetch}}).auth
  const portal={getUser:async()=>({data:{user}})}
  await assert.rejects(changeSettingsPassword(portal,auth(),user.id,()=>true,'wrong','Replacement1'),/could not be verified/)
  await assert.rejects(changeSettingsPassword(portal,auth(),user.id,()=>true,'Original1','weak'),/Weak password/)
  await changeSettingsPassword(portal,auth(),user.id,()=>true,'Original1','Replacement1')
  assert.equal(updates,1)
  assert.ok((await auth().signInWithPassword({email:user.email,password:'Original1'})).error)
  assert.equal((await auth().signInWithPassword({email:user.email,password:'Replacement1'})).data.user.id,user.id)
})

test('password updates reject expired sessions, mismatched identities and unconfirmed provider results', async () => {
 const portal={getUser:async()=>({data:{user}})}
 const verifier={signInWithPassword:portal.getUser,updateUser:async()=>assert.fail('unexpected update')}
 const change=(client,auth)=>changeSettingsPassword(client,auth,user.id,()=>true,'current','replacement')
 await assert.rejects(change({getUser:async()=>({data:{user:null},error:Error('expired')})},verifier),/Sign in again/)
 await assert.rejects(change(portal,{...verifier,signInWithPassword:async()=>({data:{user:{...user,id:'another'}}})}),/could not be verified/)
 await assert.rejects(change(portal,{...verifier,signInWithPassword:async()=>({data:{user:{...user,email:'different@example.test'}}})}),/could not be verified/)
 for(const [code,message] of [['insufficient_aal',/multi-factor/],['session_expired',/Sign in again/],['unexpected',/could not be confirmed/]]) {
   await assert.rejects(change(portal,{...verifier,updateUser:async()=>({error:{code,message:'private provider detail'}})}),message)
 }
 await assert.rejects(change(portal,{...verifier,updateUser:async()=>({data:{user:null}})}),/session changed/)
})
