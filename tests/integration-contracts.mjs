import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync('src/'+path,'utf8')

test('integration retains keyed route guards, protected staff tools and preview-only financial workspace',()=>{
 const app=read('App.tsx')
 assert.match(app,/MemberDashboardPage key=\{user\?\.id\}/)
 assert.match(app,/ProtectedRoute key=\{user\?\.id\}/)
 assert.match(app,/role==='SUPER_ADMIN' && <ManagedRoleForm/)
 for(const path of ['ai-training','notification-queue','automation','support/:id','accounts/:id'])
   assert.ok(app.includes('path="/admin/'+path+'" element={<Admin '))
 assert.match(app,/VITE_REVIEW_BALANCE_WORKSPACE === 'true' \? <BalanceManagementPage/)
 assert.match(app,/VITE_REVIEW_BALANCE_WORKSPACE === 'true' && <Route path="\/admin\/account-opening"/)
 assert.match(read('pages/admin/MemberDetailPage.tsx'),/allowed=role==='SUPER_ADMIN'/)
 const admin=read('components/admin/AdminLayout.tsx')
 assert.match(admin,/StaffEvents staff=/)
 assert.match(admin,/admin\/support\?unread=1/)
 assert.match(admin,/VITE_REVIEW_BALANCE_WORKSPACE === 'true'/)
})

test('messages, notifications, settings and financial views stay distinct',()=>{
 const shell=read('components/member/PortalShell.tsx')
 assert.match(shell,/to="\/alerts"/)
 assert.match(shell,/useIncomingCount\(user\?\.id\)/)
 assert.match(read('pages/SupportThreadPage.tsx'),/data-unread=\{m.sender_role !== 'member' && !m.read_by_member/)
 const settings=read('pages/SettingsPage.tsx')
 for(const expected of ['<LoginEmailSettings','<ContactEmailSettings','sync_confirmed_member_username','signOut()']) assert.ok(settings.includes(expected))
 const dashboard=read('pages/MemberDashboardPage.tsx')
 assert.match(dashboard,/<SupportMessagePanel/)
 assert.doesNotMatch(dashboard,/getDemo|includeDemo|simulator/i)
 assert.match(read('pages/AccountsPage.tsx'),/accounts.filter\(account => account.accountType === 'savings'/)
 assert.match(read('pages/TransactionsPage.tsx'),/transactionService.getHistoryPage/)
 assert.match(read('pages/TransactionsPage.tsx'),/import.meta.env.DEV && <details/)
})
