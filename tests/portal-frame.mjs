import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {resolve} from 'node:path'

test('portal routes share one header and footer with working FAQ and policy destinations',async()=>{
  const server=await createServer({configFile:false,envFile:false,appType:'custom',
    ssr:{noExternal:['react-helmet-async']},esbuild:{jsx:'automatic'},
    resolve:{alias:{'@':resolve('src'),'react-router-dom':new URL(import.meta.resolve('react-router-dom')).pathname}},
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}})
  try {
    const {render,PUBLIC_ROUTES}=await server.ssrLoadModule('/src/entry-server.tsx')
    for(const path of [...PUBLIC_ROUTES.map(route=>route.path),'/missing','/login','/register','/forgot-password',
      '/reset-password','/dashboard','/accounts','/transactions','/digital-assets','/services/transfer',
      '/support','/support/example','/alerts','/settings','/admin/dashboard','/admin/funding-reconciliation']){
      const {html}=render(path)
      assert.equal(html.match(/<header[^>]*portal-header/g)?.length,1,path)
      assert.match(html,/<header[^>]*sticky top-0[^>]*>[\s\S]*?evermont-logo\.jpeg[\s\S]*?<\/header>/)
      const footer=html.match(/<footer[^>]*portal-footer[^>]*>[\s\S]*?<\/footer>/g)
      assert.equal(footer?.length,1,path)
      assert.match(footer[0],/©️ 2026 Evermont Private Wealth. All rights reserved./)
      assert.doesNotMatch(footer[0],/<footer[^>]*(fixed|sticky)/)
      for(const to of ['/faq','/contact','/support','/privacy','/terms','/security','/about']){
        assert.ok(footer[0].includes('href="'+to+'"'),path+' → '+to)
      }
    }
    const {html,head}=render('/faq')
    assert.match(head,/Member FAQ/)
    assert.match(html,/How do I reset my password/)
    assert.match(html,/How do I continue a conversation/)
    assert.match(html,/href="\/forgot-password"/)
  } finally {await server.close()}
})
