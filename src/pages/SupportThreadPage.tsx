import {memberRequest} from '@/lib/memberRequest'
import {useVisibleReceipts} from '@/hooks/useVisibleReceipts'
import {useCallback} from 'react'
import {useSWRConfig} from 'swr'
import { watchSupport } from '@/lib/supportRealtime'
import { isHumanComplaint } from '../../shared/supportCategories'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, Send, Headphones } from 'lucide-react'
import useSWR from 'swr'
import { PortalShell } from '@/components/member/PortalShell'
import { useSupportTyping } from '@/hooks/useSupportTyping'
import { useAuth } from '@/contexts/AuthContext'
import { ROUTES } from '@/constants/routes'
import { supabase } from '@/lib/supabase'
import { submissionFailure, memberAction, supportService } from '@/services/supportService'

function Thread({ owner, id }: { owner: string; id: string }) {
  const typingState = useSupportTyping(id, true)
  const location = useLocation()
  const attempt = useRef<{ draft: string; key: string } | null>(null)
  const sending = useRef(false)
  const [draft, setDraft] = useState<string>(
    typeof location.state?.draft === 'string' ? location.state.draft : '',
  )
  const [receiptError,setReceiptError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(
    location.state?.firstMessageFailed
      ? 'Conversation created. Your first message could not be confirmed; please send it here.'
      : location.state?.received ? 'Your support request has been received.' : '',
  )
  const { data, error, mutate } = useSWR(
    ['member-thread', owner, id],
    async () => {
      const conversation = await supportService.getConversation(owner, id)
      if (!conversation.data || conversation.error) throw Error('This conversation is unavailable.')
      const messages = await supportService.listMessages(owner, id)
      if (messages.error) throw Error('Messages could not be loaded.')
      return { conversation: conversation.data, messages: messages.data }
    },
    { refreshInterval: 15000 },
  )
  useEffect(() => watchSupport(supabase, {owner, ticket:id}, () => {
    void mutate().catch(() => undefined)
  }), [owner, id, mutate])
  const { mutate: refresh } = useSWRConfig()
  const transcript = useVisibleReceipts(error || data, "", useCallback(async ids => {
    if (!await memberAction(id, 'read', ids, owner)) {
      setReceiptError(true)
      throw Error('Receipt unavailable')
    }
    setReceiptError(false)
    await Promise.all([mutate(), refresh(['member-unread', owner]), refresh(['support-list', owner])])
  }, [id, owner, mutate, refresh]))
  const closed = ['resolved', 'closed'].includes(data?.conversation.status || '')
  const assistantMode = data && data.conversation.status === 'open' && !data.conversation.assigned_to &&
    !isHumanComplaint(data.conversation.subject)
  const pendingAnswer = assistantMode && data?.messages[data.messages.length - 1]?.sender_role === 'member'
  async function retryAssistant() {
    setBusy(true)
    const ok = await memberAction(id, 'assistant', undefined, owner)
    setNotice(ok ? 'Assistant reply saved.' : 'No new reply confirmed. Your message is saved. Retry or request a human.')
    setBusy(false)
    void mutate().catch(() => undefined)
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim() || sending.current || busy || closed) return
    sending.current = true
    setBusy(true)
    try {
      if (attempt.current?.draft !== draft) attempt.current = { draft, key: crypto.randomUUID() }
      const requestId = attempt.current.key
      const result = await memberRequest(owner, authorization => supportService.submit(requestId, id, null, draft, authorization))
      if (result.error) throw result.error
      if (result.data !== id) throw new Error('Message not confirmed')
      attempt.current = null
      typingState.stop()
      setDraft('')
      setNotice('Message saved.')
      void mutate().catch(() => undefined)
    } catch (error) {
      setNotice(submissionFailure(error))
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  async function handoff() {
    setBusy(true)
    const ok = await memberAction(id, 'handoff', undefined, owner)
    setNotice(
      ok
        ? 'Your request for a human agent is saved.'
        : 'Handoff could not be confirmed. You can still send a message to the team.',
    )
    setBusy(false)
    if (ok) {
      void mutate().catch(() => undefined)
      void memberAction(id, 'notify', undefined, owner)
    }
  }
  return (
    <PortalShell title={data?.conversation.subject || 'Conversation'} eyebrow="Private correspondence">
      <Link
        to={ROUTES.SUPPORT}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#0504AA]"
      >
        <ArrowLeft size={16} /> All conversations
      </Link>
      <section className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-4 bg-[#07142D] p-5 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#C9A227]">Member services</p>
            <h2 className="mt-1 text-xl font-semibold">{assistantMode ? 'EVERMONT AI' : 'Secure conversation'}</h2>{data && <p className="mt-2 break-all text-sm text-blue-100">Ticket ID: {data.conversation.id} · {closed ? "Resolved" : data.conversation.status === "pending_support" ? "Awaiting Human Support" : data.messages[data.messages.length-1]?.sender_role === "system" ? "AI Responded" : data.messages.some(m=>m.sender_role === "support") ? "In Progress" : "Open"}</p>}
          </div>
          {data && <p className="text-sm">{closed ? 'Conversation closed' : assistantMode ? 'EVERMONT AI Support' : 'Human support'}</p>}
          {assistantMode && (
            <button
              className="flex items-center gap-2 rounded-xl border border-white/40 px-3 py-2 text-sm"
              onClick={() => void handoff()}
              disabled={busy}
            >
              <Headphones size={16} /> Request a human
            </button>
          )}
        </header>
        {receiptError && <p role="status" className="px-4 py-2 text-sm text-amber-900">Read status could not be saved. Retrying while messages are visible.</p>}
        <div role="log" aria-label="Conversation history" aria-live="polite" ref={transcript} className="space-y-4 bg-slate-50 p-4 sm:p-7">
          {error ? (
            <button onClick={() => void mutate()}>Unable to load this thread. Retry</button>
          ) : !data ? (
            'Loading messages…'
          ) : !data.messages.length ? (
            'No messages yet.'
          ) : (
            data.messages.map((m) => (
              <article
                key={m.id} data-unread={m.sender_role !== 'member' && !m.read_by_member ? m.id : undefined}
                className={
                  'w-fit max-w-[90%] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl px-4 py-3 text-sm shadow-sm ' +
                  (m.sender_role === 'member'
                    ? 'ml-auto bg-[#0504AA] text-white'
                    : 'border bg-white text-[#07142D]')
                }
              >
                <strong className="block text-xs">
                  {m.sender_role === 'member'
                    ? 'You'
                    : m.sender_role === 'system'
                      ? m.body.startsWith('EVERMONT AI Support: ')
                        ? 'EVERMONT AI Support · AI-generated'
                        : 'System notice'
                      : 'EVERMONT Support'}
                </strong>
                <p className="my-1">
                  {m.sender_role === 'system' ? m.body.replace(/^EVERMONT AI Support: /, '') : m.body}
                </p>
                <time dateTime={m.created_at} className="text-xs opacity-75">{new Date(m.created_at).toLocaleString()}</time>{m.sender_role !== 'member' && <span className="ml-2 text-xs">{m.read_by_member?'Read':'Unread'}</span>}{m.sender_role === 'member' && <span className="ml-2 text-xs opacity-75">{m.read_by_support ? 'Seen by support' : 'Saved to conversation'}</span>}
              </article>
            ))
          )}
        </div>
        {pendingAnswer && <div role="status" className="flex flex-wrap items-center gap-3 border-t bg-blue-50 px-5 py-3 text-sm">Waiting for EVERMONT AI. Your question is saved.
          <button type="button" disabled={busy} className="font-semibold underline" onClick={() => void retryAssistant()}>{busy ? 'Checking…' : 'Check for a reply'}</button>
        </div>}
        {notice && (
          <p role="status" className="px-5 py-2 text-sm">
            {notice}
          </p>
        )}
        {closed ? (
          <p className="p-5 text-sm">
            This conversation is closed. <Link to="/support?chat=1" className="font-semibold underline">Start a new conversation</Link>
          </p>
        ) : (
          data && (
            <form onSubmit={send} className="grid gap-3 border-t p-4">
              <label className="text-sm font-semibold" htmlFor="reply">
                {assistantMode ? 'Message EVERMONT AI' : 'Message the support team'}
              </label>
              <textarea
                disabled={busy}
                id="reply"
                className="rounded-xl border p-3"
                value={draft}
                onChange={(e) => { setDraft(e.target.value); typingState.typing() }}
                maxLength={4000}
                rows={3}
                required
              />
              {typingState.otherTyping && <p role="status" className="text-xs text-[#0504AA]">Support is typing…</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <small>Never share passwords, PINs or sign-in codes.</small>
                <button
                  disabled={busy || !draft.trim()}
                  className="member-action member-action--primary"
                >
                  <Send size={15} /> {busy ? 'Working…' : 'Send message'}
                </button>
              </div>
            </form>
          )
        )}
      </section>
    </PortalShell>
  )
}
export function SupportThreadPage() {
  const { user } = useAuth()
  const { id } = useParams()
  return user && id ? <Thread key={user.id + id} owner={user.id} id={id} /> : null
}
export default SupportThreadPage
