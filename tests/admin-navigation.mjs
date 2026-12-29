import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {resolve} from 'node:path'
import React from 'react'
import {create,act} from 'react-test-renderer'
import * as router from 'react-router-dom'

test('staff entry, mobile admin navigation and scoped ledger history follow current role',async()=>{
 const h=React.createElement
 const f=globalThis.adminNavigation={router,context:React.createContext(null),role:null,queries:[]}
 const mocks={
  'react-router-dom':'export const {Link,NavLink,useLocation,useParams,useNavigate,useSearchParams}=f.router',
  '@/contexts/AuthContext':'export const useAuth=()=>({user:{id:"staff"},adminRole:f.role})',
  '@/contexts/AdminAuthContext':'export const useAdminAuth=()=>({role:f.role})',
  '@/hooks/useInbox':'export const useInboxUpdates=()=>{},useIncomingCount=()=>3',
  '@/hooks/useNotifications':'export const useNotifications=()=>({unreadCount:0}),NotificationContext=f.context',
  './StaffEvents':'export const StaffEvents=()=>null',
  '@/services/adminSupportRequest':'export const supportRequest=()=>{}',
  '@/services/adminDashboardService':'export const adminDashboardService={}',
  swr:'export default key=>{if(key)f.queries.push(key);return {data:f.data}}',
 }
 const server=await createServer({configFile:false,envFile:false,esbuild:{jsx:'automatic'},
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]},
  resolve:{alias:[...Object.keys(mocks).map(find=>({find,replacement:'virtual:'+find})),{find:'@',replacement:resolve('src')}]},
  plugins:[{name:'navigation',resolveId:id=>id.startsWith('virtual:')?'\0'+id:null,
    load:id=>id.startsWith('\0virtual:')?'const f=globalThis.adminNavigation;'+mocks[id.slice(9)]:null}]
 })
 let tree
 try{
  const {PortalShell}=await server.ssrLoadModule('/src/components/member/PortalShell.tsx')
  const {AdminDashboardPage}=await server.ssrLoadModule('/src/pages/admin/AdminDashboardPage.tsx')
  const {AccountHistoryPage}=await server.ssrLoadModule('/src/pages/admin/AccountHistoryPage.tsx')
  const {ReportTable}=await server.ssrLoadModule('/src/pages/admin/OperationsReport.tsx')
  const mount=(component,props={})=>act(()=>{
   tree?.unmount()
   tree=create(h(router.MemoryRouter,{initialEntries:['/admin/accounts/abc']},h(router.Routes,null,
    h(router.Route,{path:'/admin/accounts/:id',element:h(component,props)}))))
  })
  const links=()=>tree.root.findAllByType('a').map(a=>a.props.href)
  const checkFrame=()=>{
    const headers=tree.root.findAllByType('header').filter(node=>node.props.className?.includes('portal-header'))
    assert.equal(headers.length,1)
    const [header]=headers
    assert.match(header.props.className,/sticky top-0/)
    assert.equal(header.findByType('img').props.src,'/images/evermont-logo.jpeg')
    assert.ok(tree.root.findByType('footer').findAllByType('a').some(a=>a.props.href==='/faq'))
  }
  mount(PortalShell)
  checkFrame()
  assert.ok(!links().includes('/admin/dashboard'))
  assert.equal(tree.root.findAllByType('a').find(a=>a.props['aria-label']==='Messages, 3 unread')?.props.href,'/support')
  const desktop=tree.root.findByProps({'aria-label':'Member navigation'})
  const destinations=desktop.findAllByType('a').map(a=>a.props.href)
  for (const route of ['/activation','/alerts','/accounts','/transactions','/support','/settings','/services/transfer']) {
    assert.equal(destinations.filter(path=>path===route).length,1,route)
  }
  assert.equal(tree.root.findByProps({'aria-label':'Evermont member dashboard'}).findByType('img').props.src,'/images/evermont-logo.jpeg')
  f.role='ADMIN'
  mount(PortalShell)
  assert.ok(links().includes('/admin/dashboard'))
  f.data={unread:4,waiting:0}
  mount(AdminDashboardPage)
  assert.equal(tree.root.findAllByType('a').find(a=>a.props['aria-label']?.includes('4 unread messages'))?.props.href,'/admin/support?unread=1')
  checkFrame()
  act(()=>tree.root.findByProps({'aria-label':'Open administration navigation'}).props.onClick())
  assert.ok(links().filter(x=>x==='/admin/automation').length>=2)
  assert.ok(!links().includes('/admin/accounts'))
  mount(AccountHistoryPage)
  assert.ok(!f.queries.some(k=>k[0]==='account-history'))
  f.role='SUPER_ADMIN'
  f.data={rows:[{id:'abc'}]}
  mount(ReportTable,{view:'accounts'})
  assert.ok(links().includes('/admin/accounts/abc'))
  f.data={rows:[{id:'entry',entry_type:'deposit',amount:'12.345',accounts:{currency:'KWD'}}],more:true}
  mount(AccountHistoryPage)
  checkFrame()
  assert.match(JSON.stringify(tree.toJSON()),/12.345 KWD/)
  act(()=>tree.root.findAllByType('button').find(b=>b.children.includes('Next')).props.onClick())
  assert.ok(f.queries.some(k=>k[0]==='account-history'&&k[2].includes('account=abc&page=1')))
 }finally{
  act(()=>tree?.unmount())
  await server.close()
  delete globalThis.adminNavigation
 }
})
