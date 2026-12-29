import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolve } from 'node:path'
import React from 'react'
import { act, create } from 'react-test-renderer'
import * as router from 'react-router-dom'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { SWRConfig } from 'swr'
import { createServer } from 'vite'

test('a staff user can follow an unread inbox row, reply, and reopen the selected transcript', async () => {
  const id = '22222222-2222-4222-8222-222222222222'
  const thread = { id, user_id:'owner', status:'open', priority:'normal', subject:'Case A',
    last_message_at:'2026-01-01', created_at:'2026-01-01', unreadCount:1 }
  const messages = [{id:'initial',body:'Member question',sender_role:'member',created_at:'2026-01-01',read_by_support:false}]
  globalThis.__inboxRouter = router
  const fixtures = {
    'react-router-dom':'export const {Link,useNavigate,useParams,useSearchParams}=globalThis.__inboxRouter',
    '@/components/admin/StaffEvents':'export const StaffEvents=()=>null',
    '@/contexts/AdminAuthContext': "export const useAdminAuth=()=>({role:'SUPPORT',canManageSupport:true})",
    '@/contexts/AuthContext': "const user={id:'staff'}; export const useAuth=()=>({user})",
    '@/components/admin/AdminLayout': 'export const AdminLayout=({children})=>children',
    '@/lib/supportRealtime': 'export const subscribeToInbox=()=>()=>{}',
    '@/lib/supabase': 'export const supabase={channel:()=>({on(){return this},subscribe(){return this},send:async()=>{}}),removeChannel:async()=>{}}',
    '@/services/adminSupportRequest': 'export const supportRequest=(...args)=>globalThis.__inboxRequest(...args)',
  }
  let receipt=false, submissions=0
  globalThis.__inboxRequest = async (path,init) => {
    if (path==='/api/support-gmail') return undefined
    if (init) {
      const body=JSON.parse(init.body)
      assert.equal(body.conversationId,id)
      if(body.action==='staff-read') {
        assert.deepEqual(body.messageIds,['initial'])
        receipt=true;messages[0].read_by_support=true
      } else {
        assert.equal(body.action,'reply')
        submissions++
        messages.push({id:body.requestId,body:body.message,sender_role:'support',created_at:'2026-01-02'})
        return {message:{id:body.requestId}}
      }
    } else if (path.startsWith('/api/support?id=')) {
      assert.equal(path,'/api/support?id='+id)
      return {conversation:thread,member:{name:'Member A'},messages:structuredClone(messages)}
    } else {
      assert.match(path,/unread=1/)
      return {conversations:receipt?[]:[thread]}
    }
  }
  const server=await createServer({configFile:false,envFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false,watch:null},
    resolve:{alias:[...Object.keys(fixtures).map(find=>({find,replacement:'virtual:'+find})),{find:'@',replacement:resolve('src')}]},
    plugins:[{name:'staff-fixtures',resolveId:id=>id.startsWith('virtual:')?'\0'+id:null,
      load:id=>id.startsWith('\0virtual:')?fixtures[id.slice(9)]:null}]})
  globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}}
  globalThis.IntersectionObserver=class {
    constructor(report){this.report=report}
    observe(target){this.report([{target,isIntersecting:true}])}
    disconnect(){}
  }
  const createNodeMock=()=>({querySelectorAll:()=>messages.filter(m=>!m.read_by_support && m.sender_role==='member').map(m=>({getAttribute:()=>m.id}))})
  let tree
  try {
    const {AdminSupportPage}=await server.ssrLoadModule('/src/pages/admin/AdminSupportPage.tsx')
    const h=React.createElement
    const mount=async(path)=>act(async()=>{
      tree=create(h(SWRConfig,{value:{provider:()=>new Map()}},h(MemoryRouter,{initialEntries:[path]},
        h(Routes,null,h(Route,{path:'/admin/support/:id?',element:h(AdminSupportPage)})))),{createNodeMock})
    })
    await mount('/admin/support?unread=1')
    const row=tree.root.findAllByType('a').find(a=>a.props.href==='/admin/support/'+id+'?unread=1')
    assert.ok(row)
    await act(async()=>row.props.onClick({button:0,preventDefault(){}}))
    assert.equal(receipt,false)
    await act(async()=>new Promise(resolve=>setTimeout(resolve,350)))
    assert.ok(receipt)
    assert.match(JSON.stringify(tree.toJSON()),/Member question/)
    await act(async()=>tree.root.findByType('textarea').props.onChange({target:{value:'Confirmed reply'}}))
    await act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
    assert.equal(submissions,1)
    assert.match(JSON.stringify(tree.toJSON()),/Confirmed reply/)
    await act(async()=>tree.unmount())
    await mount('/admin/support/'+id+'?unread=1')
    const transcript=tree.root.findAllByType('article').map(a=>a.findByType('p').children[0])
    assert.deepEqual(transcript,['Member question','Confirmed reply'])
    await act(async()=>tree.unmount())
    thread.status='closed'
    await mount('/admin/support/'+id+'?unread=1')
    assert.equal(tree.root.findAllByType('textarea').length,0)
    assert.match(JSON.stringify(tree.toJSON()),/Reopen it before replying/)
  } finally {
    if(tree) await act(async()=>tree.unmount())
    delete globalThis.document
    delete globalThis.IntersectionObserver
    delete globalThis.__inboxRouter
    delete globalThis.__inboxRequest
    await server.close()
  }
})
