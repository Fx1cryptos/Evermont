import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import {create, act} from 'react-test-renderer'
import {Link, MemoryRouter} from 'react-router-dom'
import {createServer} from 'vite'
import {resolve} from 'node:path'

for (const otherMember of [false,true]) test('recovery form with '+(otherMember?'another member signed in':'verified recipient'),async()=>{
  const user={id:'recipient'}
  const session={user,access_token:'synthetic'}
  let writes=0
  const auth={
    getSession:async()=>({data:{session:otherMember?{user:{id:'other'}}:null}}),
    onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
  }
  const recovery={
    verifyOtp:async()=>({data:{session}}),
    getSession:async()=>({data:{session}}),
    getUser:async()=>({data:{user}}),
    updateUser:async()=>{writes++;return {data:{user}}},
    signOut:async()=>{},
  }
  globalThis.formFixture={Link,auth,recovery}
  globalThis.history={state:{}}
  globalThis.location=new URL('https://portal.example/#type=recovery&token_hash=fixture')
  globalThis.window=Object.assign(new EventTarget(),{location,history:{replaceState(_state,_title,path){location.href=new URL(path,location).href}}})
  const mocks={
    'react-router-dom':'export const Link=f.Link',
    '@/lib/supabase':'export const supabase={auth:f.auth}, getRecoveryAuth=()=>f.recovery',
  }
  const server=await createServer({configFile:false,envFile:false,appType:'custom',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]},
    resolve:{alias:[...Object.keys(mocks).map(find=>({find,replacement:'virtual:'+find})),{find:'@',replacement:resolve('src')}]},
    plugins:[{name:'recovery-form',resolveId:id=>id.startsWith('virtual:')?'\0'+id:null,
      load:id=>id.startsWith('\0virtual:')?'const f=globalThis.formFixture;'+mocks[id.slice(9)]:null}]
  })
  let root
  try {
    const {ResetPasswordPage}=await server.ssrLoadModule('/src/pages/auth/ResetPasswordPage.tsx')
    assert.equal(location.href,'https://portal.example/reset-password')
    await act(async()=>{root=create(React.createElement(MemoryRouter,null,React.createElement(ResetPasswordPage)))})
    const inputs=()=>root.root.findAllByType('input')
    assert.equal(inputs().length,otherMember?0:2)
    if (otherMember) {
      assert.equal(writes,0)
      assert.ok(root.root.findByProps({role:'alert'}))
      return
    }
    const submit=()=>act(async()=>root.root.findByType('form').props.onSubmit({preventDefault(){}}))
    const enter=(i,value)=>act(()=>inputs()[i].props.onChange({target:{value}}))
    enter(0,'SyntheticOnly1')
    enter(1,'SyntheticOnly2')
    await submit()
    assert.equal(writes,0)
    assert.match(JSON.stringify(root.toJSON()),/Passwords do not match/)
    act(()=>root.root.findByProps({'aria-label':'Show password'}).props.onClick())
    assert.ok(inputs().every(input=>input.props.type==='text'))
    enter(1,'SyntheticOnly1')
    await submit()
    assert.equal(writes,1)
    assert.match(JSON.stringify(root.toJSON()),/Your password has been updated/)
    assert.equal(inputs().length,0)
  } finally {
    act(()=>root?.unmount())
    await server.close()
    for (const key of ['formFixture','window','location','history']) delete globalThis[key]
  }
})
