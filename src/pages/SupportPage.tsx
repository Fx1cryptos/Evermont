import { memberRequest } from '@/lib/memberRequest'
import { watchSupport } from '@/lib/supportRealtime'
import { supabase } from '@/lib/supabase'
import { CONTACT_EMAIL } from '@/components/site/ContactChannels'
import { complaintCategories, complaintSubject, type ComplaintCategory } from '../../shared/supportCategories'
import React, { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import useSWR from 'swr'
import { MessageCircle, Headphones } from 'lucide-react'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { ROUTES } from '@/constants/routes'
import { submissionFailure, supportService, type SupportStatus } from '@/services/supportService'

const labels: Record<SupportStatus, string> = {
  open: 'Open',
  pending_member: 'Waiting on you',
  pending_support: 'Awaiting Human Support',
  resolved: 'Resolved',
  closed: 'Closed',
}
export const SupportPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { user } = useAuth()
  return <MemberInbox key={user?.id} embedded={embedded} />
}

const MemberInbox: React.FC<{embedded:boolean}> = ({embedded}) => {
  const {user}=useAuth()
  const navigate = useNavigate()
  const attempt = useRef<{ draft: string; key: string } | null>(null)
  const sending = useRef(false)
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [params] = useSearchParams()
  const recovery = params.get('chat') === 'recovery'
  const [category, setCategory] = useState<ComplaintCategory>(recovery ? 'Account Access' : 'General Enquiry')
  const [human, setHuman] = useState(params.get("chat") !== "ai")
  const [subject, setSubject] = useState(recovery ? 'Sign-in email recovery' : '')
  const [body, setBody] = useState(recovery ? 'I no longer have access to my old inbox. Please start an independent identity review for my sign-in email.' : '')
  const [creating, setCreating] = useState(false)
  const [showForm, setShowForm] = useState(["ai", "1", "recovery"].includes(params.get("chat") ?? ""))
  useEffect(() => {
    const mode = params.get('chat')
    if (mode === '1' || mode === 'ai') { setHuman(mode === '1'); setShowForm(true) }
  }, [params])
  const [error, setError] = useState('')
  const inbox = useSWR(
    user ? ['support-list', user.id] : null,
    async ([, owner]) => {
      const result = await supportService.listConversations(owner)
      if (result.error) throw Error('We could not load your conversations.')
      return result.data
    },
    { refreshInterval: 15000 },
  )
  const owner = user?.id
  const refresh = inbox.mutate
  const conversationKey = (inbox.data ?? []).map(row=>row.id).join(',')
  useEffect(() => {
    if (owner) return watchSupport(supabase,{owner,tickets:conversationKey ? conversationKey.split(',') : []},() => { void refresh().catch(() => undefined) })
  },[conversationKey,owner,refresh])
  const rows = inbox.data || []
  const matches = rows.filter((row) => (status === 'all' || status === row.status || (status === 'unread' && row.unread?.[0]?.count)) &&
    [row.subject, row.id, row.support_messages?.[0]?.body].some(value => value?.toLowerCase().includes(search.trim().toLowerCase())))
  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (sending.current || creating || !user || (human && !subject.trim()) || !body.trim()) return
    sending.current = true
    const title = human ? complaintSubject(category, subject) : 'Question: Portal guidance'
    const draft = JSON.stringify([user.id, title, body])
    setCreating(true)
    setError('')
    try {
      if (attempt.current?.draft !== draft) attempt.current = { draft, key: crypto.randomUUID() }
      const key = attempt.current.key
      const result = await memberRequest(user.id, authorization => supportService.submit(key, null, title, body, authorization))
      if (result.error) throw result.error
      if (typeof result.data !== 'string') throw new Error()
      navigate(`${ROUTES.SUPPORT}/${result.data}`, {state:{received:true}})
    } catch (error) {
      setError(submissionFailure(error))
    } finally {
      sending.current = false
      setCreating(false)
    }
  }
  const inboxContent = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#07142D] p-6 text-white">
        <p className="max-w-xl text-blue-100">
          <strong className="mb-2 block text-2xl font-semibold text-white">Your private inbox</strong>Ask a
          question, follow a request, or reach your member support team.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={creating} aria-pressed={showForm && human} onClick={() => { setHuman(true); setShowForm(true) }} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#0504AA]"><Headphones size={16} /> Chat with EVERMONT Support</button>
          <button type="button" disabled={creating || recovery} aria-pressed={showForm && !human} onClick={() => { setHuman(false); setShowForm(true) }} className="inline-flex items-center gap-2 rounded-xl border border-[#C9A227] px-4 py-3 text-sm font-semibold"><MessageCircle size={16} /> Ask EVERMONT AI</button>
        </div>
      </div>
      {showForm && (
        <form
          onSubmit={create}
          className="mt-6 rounded-2xl border border-[#C9A227]/50 bg-white p-6 shadow-sm"
        >
          {recovery && <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">This request opens a private case with staff. Never share passwords, verification codes, links or identity documents here. Approval does not change your sign-in address. You must still verify the new inbox through the secure email process.</p>}
          <h2 className="private-heading">{human ? 'Message a support agent' : 'Ask EVERMONT AI'}</h2>
          <p className="mt-1 text-sm text-slate-600">{human ? 'Your message goes directly to the member support inbox.' : 'Get guidance on using the member portal. For account balances, disputed payments or personal issues, contact a support agent.'}</p>
          {!human && <div className="mt-4 flex flex-wrap gap-2">{['Where can I find statements?', 'How do I check activation?'].map(prompt => <button type="button" key={prompt} disabled={creating} onClick={() => setBody(prompt)} className="rounded-full border px-3 py-2 text-sm text-[#0504AA]">{prompt}</button>)}</div>}
          <div className="mt-4 grid gap-4">
            {human && <label>Complaint category
              <select value={category} disabled={creating} onChange={e => setCategory(e.target.value as ComplaintCategory)} className="block w-full rounded-xl border p-3">
                {complaintCategories.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>}
            {human && <input
              disabled={creating}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              maxLength={100}
              placeholder="Subject"
              aria-label="Subject"
              className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#0504AA]"
            />}
            <textarea
              disabled={creating}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              maxLength={4000}
              placeholder="How can we help?"
              aria-label="First message"
              rows={5}
              className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#0504AA]"
            />
            <button
              disabled={creating || (human && !subject.trim()) || !body.trim()}
              className="member-action member-action--primary"
            >
              {creating ? 'Sending…' : human ? 'Send to Support' : 'Send to EVERMONT AI'}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="mt-7 grid gap-3">
        <label className="font-semibold" htmlFor="thread-search">
          Conversations
        </label>
        <input
          id="thread-search"
          type="search"
          className="rounded-xl border bg-white px-4 py-3"
          placeholder="Search subject, ID or latest message"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Filter conversations" className="rounded-xl border bg-white px-4 py-3" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="all">All conversations</option>
          <option value="unread">Unread</option>
          {Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        {inbox.error ? (
          <button className="p-4 text-left" onClick={() => void inbox.mutate()}>
            We could not load your conversations. Retry
          </button>
        ) : inbox.isLoading ? (
          <p>Loading conversations…</p>
        ) : rows.length && !matches.length ? (
          <p>No conversations match your search.</p>
        ) : matches.length ? (
          matches.map((row) => (
            <Link
              key={row.id}
              to={`${ROUTES.SUPPORT}/${row.id}`}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#C9A227]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 break-words">
                  <h2 className="font-semibold text-[#101533]">{row.subject}</h2>
                  <p className="line-clamp-1 break-all text-sm text-slate-600">
                    {row.support_messages?.[0]?.body}
                  </p>
                  {Boolean(row.unread?.[0]?.count) && (
                    <small className="font-bold text-[#0504AA]">{row.unread?.[0]?.count} unread</small>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    Updated {new Date(row.updated_at).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-[#0504AA]/10 px-3 py-1 text-xs font-semibold text-[#0504AA]">
                  {labels[row.status] || 'Open'}
                </span>
              </div>
            </Link>
          ))
        ) : (
          !error && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <MessageCircle className="mx-auto size-9 text-[#C9A227]" />
              <h2 className="mt-4 text-xl font-semibold text-[#0504AA]">Your support inbox is ready</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
                Start a private conversation and our support team will help you with your member experience.
              </p>
            </div>
          )
        )}
      </section>
      <p className="mt-5 text-sm text-slate-600">For general membership questions, <a className="font-semibold text-[#0504AA] underline" href={`mailto:${CONTACT_EMAIL}`}>Chat Us by email</a>. Keep private account details in your secure conversation.</p>
    </>
  )
  return embedded ? inboxContent : <PortalShell title="Private Messaging Centre" eyebrow="Member services">{inboxContent}</PortalShell>
}
export default SupportPage
