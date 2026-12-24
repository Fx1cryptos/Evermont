import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import {
  AlertCircle,
  ArrowLeft,
  CheckCheck,
  ChevronDown,
  Clock3,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  RotateCw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { subscribeToInbox } from '@/lib/supportRealtime'
import { supabase } from '@/lib/supabase'
import { complaintCategories } from '../../../shared/supportCategories'

import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAuth } from '@/contexts/AuthContext'
import { supportRequest } from '@/services/adminSupportRequest'
import { useSupportTyping } from '@/hooks/useSupportTyping'

type Status = 'open' | 'pending_member' | 'pending_support' | 'resolved' | 'closed'
type Priority = 'low' | 'normal' | 'high' | 'urgent'
type Conversation = {
  id: string
  user_id: string
  subject: string
  status: Status
  priority: Priority
  human_requested?: boolean
  assigned_to: string | null
  last_message_at: string | null
  created_at: string
  memberName?: string | null
  unreadCount: number
  preview: string
}
type TicketMessage = {
  id: string
  sender_id: string
  read_by_support: boolean
  read_by_member: boolean
  sender_role: 'member' | 'support' | 'system'
  body: string
  is_internal: boolean
  created_at: string
}
type InboxResult = { hasMore?:boolean; conversations: Conversation[] }
type GmailStatus = {
  connection: { senderEmail: string; accountEmail: string; senderMatches: boolean; canReadInbox: boolean }
  sync: { lastSyncedAt: string | null; lastError: string | null; isRunning: boolean }
}
type SyncResult = { imported: number; ignored: number; nextPagePending: boolean; lastSyncedAt: string }
type DetailResult = {
  notification?: string
  conversation: Conversation
  member: { name: string | null; email: string | null; accountRefs?: string[] }
  messages: TicketMessage[]
}

const statusLabel: Record<Status, string> = {
  open: 'Open',
  pending_member: 'Pending · member',
  pending_support: 'Pending · support',
  resolved: 'Resolved',
  closed: 'Closed',
}
const priorityLabel: Record<Priority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function getStatusStyle(status: Status): string {
  if (status === 'open' || status === 'pending_support') return 'bg-blue-50 text-[#0504AA]'
  if (status === 'resolved' || status === 'closed') return 'bg-emerald-50 text-emerald-700'
  return 'bg-amber-50 text-amber-800'
}

function getPriorityStyle(priority: Priority): string {
  if (priority === 'urgent') return 'bg-rose-50 text-rose-700'
  if (priority === 'high') return 'bg-amber-50 text-amber-800'
  return 'bg-slate-100 text-slate-600'
}

export const AdminSupportPage: React.FC = () => {
  const {id} = useParams<{id:string}>()
  const {role}=useAdminAuth()
  if (!role || !['SUPER_ADMIN','ADMIN','SUPPORT','OPERATIONS'].includes(role)) return <AdminLayout><p role="alert">Your staff role does not have access to member conversations.</p></AdminLayout>
  return <InboxWorkspace key={id ?? 'inbox'} />
}
const InboxWorkspace: React.FC = () => {
  const {role, canManageSupport} = useAdminAuth()
  const { user } = useAuth()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const unreadOnly = params.get('unread') === '1'
  const {mutate} = useSWRConfig()
  const [page,setPage] = useState(0)
  const [receiptFailed,setReceiptFailed] = useState(false)
  const [messageSearch,setMessageSearch] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(params.get('active')==='1'?'active':'all')
  const [category,setCategory] = useState('all')
  const [assignment,setAssignment] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [note, setNote] = useState(false)
  const [reply, setReply] = useState('')
  const [working, setWorking] = useState(false)
  const [testSending, setTestSending] = useState(false)
  const [testMessage, setTestMessage] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const typingState = useSupportTyping(id, Boolean(id && canManageSupport && !note))

  const { data: gmailStatus, error: gmailError, mutate: refreshGmailStatus } = useSWR<GmailStatus>(
    canManageSupport && user ? ['support-gmail-status',user.id] : null,
    () => supportRequest<GmailStatus>('/api/support-gmail'),
    { refreshInterval: 60000, revalidateOnFocus: true },
  )
  const inboxKey = ['support-inbox', user?.id, unreadOnly, search, statusFilter, priorityFilter,category,assignment,page]
  const { data: inboxData, error: inboxError, isLoading: inboxLoading, mutate: refreshInbox } = useSWR<InboxResult>(
    inboxKey,
    () => supportRequest<InboxResult>(`/api/support?unread=${unreadOnly ? 1 : 0}&q=${encodeURIComponent(search)}&status=${statusFilter}&priority=${priorityFilter}&category=${encodeURIComponent(category)}&assignment=${assignment}&page=${page}`),
    { refreshInterval: 5000, revalidateOnFocus: true },
  )
  const { data: cachedDetail, error: detailError, isLoading: detailLoading, mutate: refreshDetail } = useSWR<DetailResult>(
    id ? ['support-ticket', user?.id, id] : null,
    () => supportRequest<DetailResult>(`/api/support?id=${encodeURIComponent(id as string)}`),
    { revalidateOnFocus: true, refreshInterval: 15000 },
  )

  const detail = detailError ? undefined : cachedDetail

  // Effects run after the complete transcript has been rendered. GET is read-only.
  useEffect(() => {
    if (!canManageSupport || !id || detailError || detail?.conversation.id !== id) return
    const ids = detail.messages.filter(m => !m.is_internal && m.sender_role === 'member' && !m.read_by_support && m.body.toLowerCase().includes(messageSearch.trim().toLowerCase())).map(m => m.id)
    let active = true
    if (!ids.length) { setReceiptFailed(false); return }
    let timer: ReturnType<typeof setTimeout> | undefined
    const acknowledge = async () => {
      for (let i = 0; active && i < ids.length; i += 100) {
        await supportRequest('/api/support', {method:'POST',body:JSON.stringify({
          action:'staff-read',conversationId:id,messageIds:ids.slice(i,i+100),
        })})
      }
      if (active) setReceiptFailed(false)
      if (active && ids.length) await Promise.all([refreshInbox(), refreshDetail(), mutate(['admin-support-unread',user?.id]), mutate(['command-overview',user?.id])])
    }
    const send = () => { void acknowledge().catch(() => { if (active) { setReceiptFailed(true); timer = setTimeout(send, 15000) } }) }
    send()
    return () => { active = false; clearTimeout(timer) }
  }, [canManageSupport,id,detail,detailError,messageSearch,refreshInbox,refreshDetail,mutate,user?.id])

  useEffect(() => {
    if (!user) return
    return subscribeToInbox(supabase, user.id, () => {
      void refreshInbox().catch(()=>undefined)
      if(id) void refreshDetail().catch(()=>undefined)
    })
  }, [user,id,refreshInbox,refreshDetail])

  const updateTicket = async (updates: { status?: Status; priority?: Priority; assignSelf?: boolean; handling?: string }) => {
    if (!id || !canManageSupport) return
    if ((updates.status === 'closed' || updates.status === 'resolved' || updates.handling) && !window.confirm('Confirm this change to the member’s support case?')) return
    setWorking(true)
    setActionError('')
    try {
      await supportRequest('/api/support', {
        method: 'PATCH',
        body: JSON.stringify({ conversationId: id, ...updates }),
      })
      await Promise.all([refreshInbox(), refreshDetail()])
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Ticket update failed.')
    } finally {
      setWorking(false)
    }
  }

  async function escalate() {
    if (!id || working || !canManageSupport || !window.confirm('Escalate this case to urgent human support?')) return
    setWorking(true);setActionError('')
    try {
      const result = await supabase.rpc('escalate_support_case',{p_ticket:id})
      if (result.error) throw result.error
      if (!result.data) setActionError('The case is already escalated or is no longer open.')
      await Promise.all([refreshInbox(),refreshDetail()])
    } catch {setActionError('Escalation could not be confirmed. Check the case before retrying.')}
    finally {setWorking(false)}
  }
  const replyAttempt = useRef<{intent: string; key: string} | null>(null)
  const replySending = useRef(false)
  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!id || !reply.trim() || working || replySending.current) return
    replySending.current = true
    const intent = JSON.stringify([user?.id, id, note, reply.trim()])
    setWorking(true)
    setActionError('')
    try {
      if (replyAttempt.current?.intent !== intent) replyAttempt.current = {intent, key: crypto.randomUUID()}
      const receipt = await supportRequest<{ message?: { id?: string } }>('/api/support', {
        method: 'POST',
        body: JSON.stringify({ action: note ? 'note' : 'reply', requestId:replyAttempt.current?.key, conversationId: id, message: reply.trim() }),
      })
      if (!receipt.message?.id || (!note && receipt.message.id !== replyAttempt.current.key)) throw new Error('Reply not confirmed')
      replyAttempt.current = null
      typingState.stop()
      setReply('')
      void Promise.all([refreshDetail(), refreshInbox()]).catch(() => undefined)
    } catch {
      setActionError('Reply not confirmed. Refresh the conversation or retry with the same text.')
    } finally {
      replySending.current = false
      setWorking(false)
    }
  }

  const sendTestEmail = async () => {
    setTestSending(true)
    setTestMessage('')
    try {
      const result = await supportRequest<{ message: string }>('/api/support-test-email', { method: 'POST', body: '{}' })
      setTestMessage(result.message)
    } catch (error) {
      setTestMessage(error instanceof Error ? error.message : 'The Gmail connection test failed.')
    } finally {
      setTestSending(false)
    }
  }

  const syncMailbox = async () => {
    if (syncing || gmailStatus?.sync.isRunning) return
    setSyncing(true)
    setSyncMessage('')
    try {
      const { result } = await supportRequest<{ result: SyncResult }>('/api/support-gmail', { method: 'POST', body: '{}' })
      setSyncMessage(`${result.imported} new message${result.imported === 1 ? '' : 's'} imported${result.nextPagePending ? '. More messages remain; sync again to continue.' : '.'}`)
      await Promise.all([refreshGmailStatus(), refreshInbox(), id ? refreshDetail() : Promise.resolve(undefined)])
    } catch (error) {
      setSyncMessage(error instanceof Error ? error.message : 'Gmail inbox sync failed.')
    } finally {
      setSyncing(false)
    }
  }

  const retryNotifications = async () => {
    if (!id || working) return
    setWorking(true)
    setActionError('')
    try {
      const result = await supportRequest<{ result: { sent: number; failed: number } }>('/api/support', {
        method: 'POST',
        body: JSON.stringify({ action: 'retry', conversationId: id }),
      })
      if (result.result.failed) setActionError('Email delivery is still failing. The saved conversation is available here.')
      await Promise.all([refreshDetail(), refreshInbox()])
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Notification retry failed.')
    } finally {
      setWorking(false)
    }
  }

  const conversations = inboxError ? [] : inboxData?.conversations ?? []
  const ticket = detail?.conversation
  const isTicketVisibleOnMobile = Boolean(id)

  return (
    <AdminLayout staffName={user?.email?.split('@')[0] || 'Support team'} staffRole="Support operations">
      <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-[1500px] flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b6e16]">Member care</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Support inbox</h1>
            <p className="mt-1 text-sm text-slate-500">Private member conversations, handled by your team.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              <ShieldCheck size={14} className="text-emerald-700" aria-hidden="true" />
              Staff-only workspace
            </div>
            <button type="button" onClick={() => void syncMailbox()} disabled={!canManageSupport || syncing || gmailStatus?.sync.isRunning || !gmailStatus?.connection.senderMatches} className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#0504AA]/20 bg-white px-3 text-xs font-semibold text-[#0504AA] hover:bg-blue-50 disabled:opacity-50">
              <RotateCw size={14} className={syncing || gmailStatus?.sync.isRunning ? 'animate-spin' : ''} aria-hidden="true" />
              {syncing || gmailStatus?.sync.isRunning ? 'Syncing inbox' : 'Sync inbox'}
            </button>
            <button type="button" onClick={() => void sendTestEmail()} disabled={!canManageSupport || testSending} className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#0504AA]/20 bg-white px-3 text-xs font-semibold text-[#0504AA] hover:bg-blue-50 disabled:opacity-50">
              {testSending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
              Send test email
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <p>{gmailStatus?.connection.senderMatches === false ? 'Configured sender and authorized Gmail account do not match.' : gmailStatus?.connection.senderMatches ? `Gmail connected · ${gmailStatus.connection.accountEmail}` : gmailError?'Gmail status unavailable.':!canManageSupport?'Mailbox controls require support management access.':'Checking Gmail connection…'}</p>
          <p>{gmailStatus?.sync.lastSyncedAt ? `Last synced ${formatDate(gmailStatus.sync.lastSyncedAt)}` : gmailStatus?'Inbox has not been synced yet':''}</p>
        </div>
        {(syncMessage || gmailStatus?.sync.lastError || testMessage) && <p role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{syncMessage || gmailStatus?.sync.lastError || testMessage}</p>}

        {(role === 'ADMIN' || role === 'SUPER_ADMIN') && <Link to="/admin/ai-training">Manage support knowledge and FAQs →</Link>}
        <div className="grid min-h-[620px] flex-1 grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[255px_minmax(0,1fr)_215px]">
          <section className={`${isTicketVisibleOnMobile ? 'hidden lg:flex' : 'flex'} min-h-0 flex-col border-r border-slate-200`} aria-label="Support conversation inbox">
            <div className="border-b border-slate-100 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-slate-900"><Inbox size={17} className="text-[#0504AA]" aria-hidden="true" /> Conversations</div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{conversations.length}</span>
              </div>
              {unreadOnly && <Link to="/admin/support" className="text-xs underline">Unread conversations · Show all</Link>}
              <label className="mt-4 flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-[#0504AA] focus-within:ring-2 focus-within:ring-blue-100">
                <Search size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                <span className="sr-only">Search tickets</span>
                <input value={search} onChange={event => {setPage(0);setSearch(event.target.value)}} placeholder="Search subject or ticket" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
              </label>
              <button type="button" aria-pressed={search === 'Membership eligibility'} onClick={() => { setPage(0); setSearch(search === 'Membership eligibility' ? '' : 'Membership eligibility') }} className="mt-2 rounded-lg border px-3 py-2 text-xs font-semibold text-[#0504AA]">Membership inquiries</button>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <select aria-label="Complaint category" className="min-w-0 rounded border p-2 text-xs" value={category} onChange={e=>{setPage(0);setCategory(e.target.value)}}>
                  <option value="all">All categories</option>{complaintCategories.map(c=><option key={c}>{c}</option>)}</select>
                <select aria-label="Case assignment" className="min-w-0 rounded border p-2 text-xs" value={assignment} onChange={e=>{setPage(0);setAssignment(e.target.value)}}>
                  <option value="all">All assignments</option><option value="mine">Assigned to me</option><option value="unassigned">Unassigned</option></select>
                <label className="relative">
                  <span className="sr-only">Filter by status</span>
                  <select value={statusFilter} onChange={event => {setPage(0);setStatusFilter(event.target.value)}} className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs text-slate-600 outline-none focus:border-[#0504AA]">
                    <option value="all">All statuses</option><option value="active">All open conversations</option><option value="escalated">Escalated to human support</option>
                    <option value="open">Open</option>
                    <option value="pending_support">Pending · support</option>
                    <option value="pending_member">Pending · member</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select><ChevronDown size={13} className="pointer-events-none absolute right-2 top-3 text-slate-400" aria-hidden="true" />
                </label>
                <label className="relative">
                  <span className="sr-only">Filter by priority</span>
                  <select value={priorityFilter} onChange={event => {setPage(0);setPriorityFilter(event.target.value)}} className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs text-slate-600 outline-none focus:border-[#0504AA]">
                    <option value="all">All priorities</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select><ChevronDown size={13} className="pointer-events-none absolute right-2 top-3 text-slate-400" aria-hidden="true" />
                </label>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {inboxLoading && <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500"><Loader2 className="animate-spin" size={16} /> Loading conversations</div>}
              {inboxError && <div role="alert" className="m-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{inboxError.message} <button className="underline" onClick={() => void refreshInbox()}>Retry inbox</button></div>}
              {!inboxLoading && !inboxError && conversations.length === 0 && <div className="p-8 text-center"><MessageSquare className="mx-auto text-slate-300" size={25} aria-hidden="true" /><p className="mt-3 text-sm font-medium text-slate-700">No conversations found</p><p className="mt-1 text-xs text-slate-500">Try changing your search or filters.</p></div>}
              {conversations.map(conversation => (
                <Link key={conversation.id} to={`/admin/support/${conversation.id}${unreadOnly ? '?unread=1' : statusFilter==='active'?'?active=1':''}`} className={`block w-full border-b border-slate-100 px-4 py-4 text-left transition hover:bg-slate-50 ${id === conversation.id ? 'bg-blue-50/60' : ''}`} aria-current={id === conversation.id ? 'page' : undefined}>
                  <div className="flex items-start justify-between gap-2"><p className="truncate text-sm font-semibold text-slate-900">{conversation.subject}</p>{conversation.unreadCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0504AA] px-1.5 text-[10px] font-bold text-white">{conversation.unreadCount}</span>}</div>
                  <p className="mt-1 text-xs font-medium">{conversation.memberName || conversation.user_id} · {conversation.id}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{conversation.preview || 'No messages yet'}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${getStatusStyle(conversation.status)}`}>{statusLabel[conversation.status]}</span><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${getPriorityStyle(conversation.priority)}`}>{priorityLabel[conversation.priority]}</span><time className="ml-auto text-[10px] text-slate-400">{formatDate(conversation.last_message_at || conversation.created_at)}</time></div>
                </Link>
              ))}
              {(page > 0 || inboxData?.hasMore) && <div className="flex justify-between p-3 text-sm"><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous</button><button disabled={!inboxData?.hasMore} onClick={()=>setPage(p=>p+1)}>Next</button></div>}
            </div>
          </section>

          <section className={`${isTicketVisibleOnMobile ? 'flex' : 'hidden lg:flex'} min-w-0 flex-col bg-[#fafbfd]`} aria-label="Selected support conversation">
            {!id && <div className="hidden flex-1 flex-col items-center justify-center p-8 text-center lg:flex"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0504AA]"><MessageSquare size={25} aria-hidden="true" /></div><h2 className="mt-4 text-base font-semibold text-slate-900">Select a conversation</h2><p className="mt-1 max-w-xs text-sm text-slate-500">Choose a member message from the inbox to review and respond.</p></div>}
            {id && <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3"><button type="button" onClick={() => navigate('/admin/support')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Back to conversations"><ArrowLeft size={18} /></button><div className="min-w-0"><p className="truncate text-xs text-slate-500">Ticket {id.slice(0, 8).toUpperCase()} · {detail?.member.name || 'Member'}</p><h2 className="truncate text-base font-semibold text-slate-950">{ticket?.subject || 'Support conversation'}</h2></div></div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs">{ticket?.human_requested ? "Human requested · " : ""}Email: {detail?.notification || "No delivery status"}</span><button className="text-xs font-bold text-[#0504AA]" disabled={working || !ticket || !canManageSupport} onClick={() => void updateTicket({assignSelf:true})}>{ticket?.assigned_to === user?.id ? "Assigned to you" : "Assign to me"}</button><button disabled={working || typeof ticket?.human_requested !== 'boolean' || !canManageSupport} onClick={()=>void updateTicket({handling:ticket?.human_requested || ticket?.assigned_to ? 'ai':'human'})}>{ticket?.human_requested || ticket?.assigned_to ? 'Return to AI':'Take over'}</button><label className="relative"><span className="sr-only">Ticket status</span><select disabled={working || !ticket || !canManageSupport} value={ticket?.status || 'open'} onChange={event => void updateTicket({ status: event.target.value as Status })} className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 outline-none disabled:opacity-60"><option value="open">Open</option><option value="pending_support">Pending · support</option><option value="pending_member">Pending · member</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-3 text-slate-400" aria-hidden="true" /></label>
                  <label className="relative"><span className="sr-only">Ticket priority</span><select disabled={working || !ticket || !canManageSupport} value={ticket?.priority || 'normal'} onChange={event => void updateTicket({ priority: event.target.value as Priority })} className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 outline-none disabled:opacity-60"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select><ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-3 text-slate-400" aria-hidden="true" /></label>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-3 text-xs text-slate-500 sm:px-6"><div className="flex min-w-0 items-center gap-2"><Mail size={14} className="shrink-0" aria-hidden="true" /><span className="truncate">{[detail?.member.email, ...(detail?.member.accountRefs || [])].filter(Boolean).join(" · ") || "Member details unavailable"}</span></div><button type="button" onClick={() => void retryNotifications()} disabled={working || !canManageSupport} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium text-[#0504AA] hover:bg-blue-50 disabled:opacity-50"><RotateCw size={13} aria-hidden="true" /> Retry email</button></div>
              {receiptFailed && <p role="status" className="px-5 py-2 text-sm">Read status could not be confirmed. We’ll retry automatically.</p>}
              <label className="grid gap-1 border-b bg-white px-5 py-3 text-xs font-semibold text-slate-600">Find in this conversation<input type="search" className="rounded-lg border px-3 py-2" value={messageSearch} onChange={e=>setMessageSearch(e.target.value)} placeholder="Search messages and staff notes" /></label>
              <div className="min-h-[220px] flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {detail && messageSearch.trim() && !detail.messages.some(m=>m.body.toLowerCase().includes(messageSearch.trim().toLowerCase())) && <p>No matching messages.</p>}
                {detailLoading && <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin" /> Loading ticket</div>}
                {detailError && <div role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{detailError.message} <button className="underline" onClick={() => void refreshDetail()}>Retry conversation</button></div>}
                {detail?.messages.filter(message => !message.is_internal && message.body.toLowerCase().includes(messageSearch.trim().toLowerCase())).map(message => {
                  const isStaff = message.sender_role !== 'member'
                  return <div key={message.id} className={`flex ${isStaff ? 'justify-end' : 'justify-start'}`}><article className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-sm ${isStaff ? 'rounded-br-md bg-[#0504AA] text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'}`}><div className={`mb-1.5 flex items-center gap-2 text-[11px] ${isStaff ? 'text-blue-100' : 'text-slate-400'}`}><span className="font-semibold">{message.is_internal ? 'Internal staff note' : message.sender_role === 'system' ? 'EVERMONT assistant / system' : isStaff ? 'Evermont Support' : (detail.member.name || 'Member')}</span><time>{formatDate(message.created_at)}</time>{message.sender_role === 'support' && !message.is_internal && <span>{message.read_by_member ? 'Read by member' : 'Saved to conversation'}</span>}</div><p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>{message.sender_role==='system' && (role==='ADMIN'||role==='SUPER_ADMIN') && <button type="button" className="mt-2 text-xs underline" onClick={async()=>{const suggestion=window.prompt('Suggest a correction for editorial review. Do not include member details.')?.trim();if(!suggestion)return;const r=await supabase.from('support_ai_feedback').insert({message_id:message.id,suggestion});setActionError(r.error?'Feedback could not be saved.':'Suggestion saved for editorial review.')}}>Flag this answer</button>}</article></div>
                })}
                {detail && detail.messages.filter(message => !message.is_internal).length === 0 && <p className="text-sm text-slate-500">No messages have been sent in this ticket.</p>}
              </div>
              <div className="border-t border-slate-200 bg-white p-4 sm:px-6">
                {actionError && <div role="alert" className="mb-3 flex items-start gap-2 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800"><AlertCircle size={14} className="mt-0.5 shrink-0" />{actionError}</div>}
                {canManageSupport && <form onSubmit={sendReply}>
                  <label htmlFor="support-reply" className="mb-2 block text-xs font-semibold text-slate-700">{note ? 'Internal note · staff only' : 'Reply to member'}</label><label className="my-2 flex gap-2 text-sm"><input type="checkbox" checked={note} onChange={e => setNote(e.target.checked)} /> Internal note</label>
                  <textarea disabled={working} id="support-reply" value={reply} onChange={event => { setReply(event.target.value); if (!note) typingState.typing() }} maxLength={4000} rows={3} placeholder="Write a clear, helpful response…" className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 outline-none placeholder:text-slate-400 focus:border-[#0504AA] focus:ring-2 focus:ring-blue-100" />
                  {typingState.otherTyping && !note && <p role="status" className="mt-2 text-xs text-[#0504AA]">Member is typing…</p>}
                  <div className="mt-2 flex items-center justify-between gap-3"><p className="text-[11px] text-slate-400">Never request a password, PIN, CVV, or one-time code.</p><button type="submit" disabled={working || !ticket || !reply.trim()} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#0504AA] px-4 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50">{working ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {note ? 'Save note' : 'Send reply'}</button></div>
                </form>}
              </div>
            </>}
          </section>
          {detail && !detailError && <aside aria-label="Case details" className="min-w-0 space-y-4 border-t bg-white p-4 lg:col-start-2 xl:col-start-auto xl:border-l xl:border-t-0">
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#0504AA]">Case details</h2>
            <dl className="space-y-3 break-words text-sm">{Object.entries({
              Member:detail.member.name||'Name unavailable', Email:detail.member.email||'Unavailable',
              Accounts:detail.member.accountRefs?.join(', ')||'Unavailable',
              Category:complaintCategories.find(c=>detail.conversation.subject.startsWith(c+': '))||'Unclassified',
              Status:statusLabel[detail.conversation.status], Assignment:detail.conversation.assigned_to===user?.id?'Assigned to you':detail.conversation.assigned_to||'Unassigned',
              Reference:detail.conversation.id
            }).map(([label,value])=><div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd>{value}</dd></div>)}</dl>
            {(role==='ADMIN'||role==='SUPER_ADMIN') && <button disabled={working} onClick={async()=>{const agent=window.prompt('Authorized staff user ID, or leave blank to return to the support team');if(agent===null)return;setWorking(true);try{const r=await supabase.rpc('reassign_support_case',{p_ticket:id,p_agent:agent.trim()||null});if(r.error)throw r.error;await Promise.all([refreshDetail(),refreshInbox()])}catch{setActionError('Reassignment failed. Verify the staff ID and case status.')}finally{setWorking(false)}}}>Reassign case</button>}
            {canManageSupport && !['closed','resolved'].includes(detail.conversation.status) && <button type="button" disabled={working} onClick={()=>void escalate()} className="rounded-lg border p-2 text-sm">Escalate to urgent support</button>}
            {canManageSupport && <section className="border-t pt-3"><h3 className="text-sm font-bold">Private staff notes</h3>{detail.messages.some(m=>m.is_internal)?<ul className="space-y-2">{detail.messages.filter(m=>m.is_internal && m.body.toLowerCase().includes(messageSearch.trim().toLowerCase())).map(m=><li key={m.id} className="break-words rounded-lg bg-amber-50 p-2 text-sm"><time className="block text-xs">{formatDate(m.created_at)}</time>{m.body}</li>)}</ul>:<p className="text-xs text-slate-500">No private notes.</p>}</section>}
          </aside>}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500"><CheckCheck size={13} className="text-emerald-700" aria-hidden="true" /><span>Conversation records are stored securely in the member support system.</span><span className="ml-auto hidden items-center gap-1 sm:inline-flex"><Clock3 size={12} /> Inbox refreshes automatically</span></div>
      </div>
    </AdminLayout>
  )
}
