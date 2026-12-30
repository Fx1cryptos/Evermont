import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const api = read('../api/admin-center.ts')
const events = read('../src/components/admin/StaffEvents.tsx')
const dashboard = read('../src/pages/admin/AdminDashboardPage.tsx')
const service = read('../src/services/adminDashboardService.ts')

test('admin overview counts distinct member profiles with status-filtered accounts', () => {
  assert.match(api, /db\.from\('profiles'\)\s*\.select\('id,admin_roles(),accounts!inner\(id\)'\s*,\s*\{count:'exact',head:true\}\)\s*\.is\('admin_roles',null\)\s*\.eq\('accounts\.status','active'\)/)
  assert.match(api, /db\.from\('profiles'\)\s*\.select\('id,admin_roles(),accounts!inner\(id\)'\s*,\s*\{count:'exact',head:true\}\)\s*\.is\('admin_roles',null\)\s*\.in\('accounts\.status',\['inactive','frozen'\]\)/)
  assert.match(api, /active:activeMemberCount\(\), suspended:suspendedMemberCount\(\)/)
  assert.match(api, /counts:Object\.fromEntries\(counts\)/)
  assert.doesNotMatch(api, /active:null|suspended:null/)
})

test('security watch reads real support events and fails closed when the query fails', () => {
  assert.match(api, /from\('support_staff_events'\)\.select\('id,kind,priority,created_at'\)/)
  assert.match(api, /order\('created_at',\{ascending:false\}\)\.limit\(20\)/)
  assert.match(api, /if \(alerts\.error \|\| !alerts\.data\) throw Error/)
  assert.doesNotMatch(api, /alerts:null/)
})

test('staff event UI uses authenticated overview reads, Super Admin capability and realtime invalidation', () => {
  assert.match(events, /import \{ useAdminAuth \} from '@\/contexts\/AdminAuthContext'/)
  assert.match(events, /const \{canViewSecurity\} = useAdminAuth\(\)/)
  assert.match(events, /adminDashboardService\.getMetrics\(owner\)/)
  assert.match(events, /useSWR\(/)
  assert.match(events, /event:'INSERT',schema:'public',table:'support_staff_events'/)
  assert.match(events, /data\.alerts\.map\(event/)
  assert.match(events, /key=\{event\.id\}/)
  assert.match(events, /role="alert"/)
  assert.match(service, /export interface StaffEvent \{ id:string; kind:string; priority:string; created_at:string \}/)
  assert.match(service, /alerts:StaffEvent\[\]\|null/)
})

test('dashboard describes the feed as staff/support activity, not failed admin actions', () => {
  assert.match(dashboard, /Security watch · recent staff\/support events/)
  assert.match(dashboard, /event\.kind \} · \{event\.priority/)
  assert.doesNotMatch(dashboard, /failed administrative actions/)
})
