import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const adminCenter = source('../api/admin-center.ts')
const supportApi = source('../api/support.ts')
const memberShell = source('../src/components/member/PortalShell.tsx')
const adminLayout = source('../src/components/admin/AdminLayout.tsx')
const staffEvents = source('../src/components/admin/StaffEvents.tsx')
const notificationService = source('../src/services/notificationService.ts')
const operationsReport = source('../src/pages/admin/OperationsReport.tsx')

test('admin overview does not query the absent profile status or audit_logs contracts', () => {
  const overview = adminCenter.slice(adminCenter.indexOf("if (view === 'overview')"), adminCenter.indexOf('const page ='))
  assert.doesNotMatch(overview, /memberCount\(\)\.eq\('status'/)
  assert.doesNotMatch(overview, /db\.from\('audit_logs'\)/)
  assert.match(overview, /counts\.active = null/)
  assert.match(overview, /counts\.suspended = null/)
  assert.match(adminCenter, /Administrative audit history is not provisioned/)
})

test('transaction register uses the deployed transactions.reference column', () => {
  assert.match(adminCenter, /select\('id,account_id,created_at,reference,/)
  assert.match(adminCenter, /q\.eq\(register \? 'reference' : 'reference_id',search\)/)
  assert.match(operationsReport, /cols:\['created_at','reference','account_ref'/)
})

test('staff message receipts use the existing support_messages table, not a missing RPC', () => {
  assert.match(supportApi, /update\(\{read_by_support:true\}\)/)
  assert.match(supportApi, /\.eq\('sender_role','member'\)\.eq\('is_internal',false\)/)
  assert.doesNotMatch(supportApi, /rpc\('mark_staff_support_read'/)
})

test('member shell exposes a support message icon and unread conversation count', () => {
  assert.match(memberShell, /MessageCircle/)
  assert.match(memberShell, /supportService\.listConversations/)
  assert.match(memberShell, /unreadSupportCount/)
  assert.match(memberShell, /watchSupport/)
})

test('admin shell labels the unread support indicator as a message inbox', () => {
  assert.match(adminLayout, /MessageSquare/)
  assert.match(adminLayout, /admin-support-unread/)
})

test('optional staff event feed hides itself when its relation is absent', () => {
  assert.match(staffEvents, /PGRST205/)
  assert.match(staffEvents, /return null/)
})

test('member notification reads tolerate the missing optional notifications table', () => {
  assert.match(notificationService, /isMissingRelation/)
  assert.match(notificationService, /if \(isMissingRelation\(error\)\) return \[\]/)
})
