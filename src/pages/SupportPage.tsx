import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageCircle, Plus } from 'lucide-react'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { ROUTES } from '@/constants/routes'
import { supportService, type SupportConversation, type SupportStatus } from '@/services/supportService'

const labels: Record<SupportStatus, string> = { open: 'Open', pending_member: 'Waiting on you', pending_support: 'Pending Support', resolved: 'Resolved', closed: 'Closed' }
export const SupportPage: React.FC = () => {
  const { user } = useAuth(); const navigate = useNavigate(); const [rows, setRows] = useState<SupportConversation[]>([]); const [subject, setSubject] = useState(''); const [body, setBody] = useState(''); const [creating, setCreating] = useState(false); const pendingCreateRequest = useRef<{ messageId: string; subject: string; body: string } | null>(null); const [showForm, setShowForm] = useState(false); const [error, setError] = useState('')
  const load = useCallback(async () => { if (!user) return; const result = await supportService.listConversations(user.id); if (result.error) setError('We could not load your conversations.'); else setRows(result.data) }, [user])
  useEffect(() => { void load() }, [load])
  const [ai, setAi] = useState(false)
  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    const title = ai ? 'Question: Portal guidance' : subject.trim()
    if (creating || !user || !title || !body.trim()) return
    const previous = pendingCreateRequest.current
    const request = previous?.subject === title && previous.body === body.trim() ? previous :
      { messageId: crypto.randomUUID(), subject: title, body: body.trim() }
    pendingCreateRequest.current = request
    setCreating(true)
    setError('')
    try {
      const result = await supportService.submit(request.messageId, null, request.subject, request.body)
      if (!result.data) { setError('Delivery could not be confirmed. Your draft is here. Please retry.'); return }
      let assistantUnavailable = ''
      if (ai) {
        try { await supportService.askAssistant(result.data) } catch (error) {
          assistantUnavailable = error instanceof Error && ['The AI provider did not return a usable answer.', 'No AI provider is available.'].includes(error.message)
            ? error.message : 'No AI reply was confirmed.'
        }
      }
      navigate(`${ROUTES.SUPPORT}/${result.data}`, { state: { assistantUnavailable } })
    } finally { setCreating(false) }
  }
  return <PortalShell title="Member support" eyebrow="Help when you need it"><div className="mt-7 flex items-center justify-between gap-4"><p className="max-w-2xl text-slate-600">Private, secure conversations with the Evermont Private Bank & Trust Support team.</p><button disabled={creating} type="button" onClick={() => { setAi(true); setShowForm(true) }}>Ask EVERMONT AI</button><button disabled={creating} type="button" onClick={() => { setAi(false); setShowForm(true) }} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0504AA] px-4 py-3 text-sm font-semibold text-white shadow-sm"><Plus className="size-4" />Message a support agent</button></div>{showForm && <form onSubmit={create} className="mt-6 rounded-2xl border border-[#C9A227]/50 bg-white p-6 shadow-sm"><h2 className="text-lg font-semibold text-[#0504AA]">{ai ? 'Ask EVERMONT AI' : 'Message a support agent'}</h2><div className="mt-4 grid gap-4">{!ai && <input disabled={creating} value={subject} onChange={e => setSubject(e.target.value)} required maxLength={120} placeholder="Subject" aria-label="Subject" className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#0504AA]" />}<textarea disabled={creating} value={body} onChange={e => setBody(e.target.value)} required maxLength={4000} placeholder="How can we help?" aria-label="First message" rows={5} className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#0504AA]" /><button disabled={creating} className="w-fit rounded-xl bg-[#0504AA] px-5 py-3 font-semibold text-white disabled:opacity-60">{creating ? 'Starting...' : ai ? 'Ask EVERMONT AI' : 'Send to Support'}</button></div></form>}{error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}<section className="mt-7 grid gap-3">{rows.length ? rows.map(row => <Link key={row.id} to={`${ROUTES.SUPPORT}/${row.id}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#C9A227]"><div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold text-[#101533]">{row.subject}</h2><p className="mt-1 text-xs text-slate-500">Updated {new Date(row.updated_at).toLocaleString()}</p></div><span className="rounded-full bg-[#0504AA]/10 px-3 py-1 text-xs font-semibold text-[#0504AA]">{labels[row.status] || 'Open'}</span></div></Link>) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><MessageCircle className="mx-auto size-9 text-[#C9A227]" /><h2 className="mt-4 text-xl font-semibold text-[#0504AA]">Your support inbox is ready</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">Start a private conversation and our support team will help you with your member experience.</p></div>}</section></PortalShell>
}
export default SupportPage
