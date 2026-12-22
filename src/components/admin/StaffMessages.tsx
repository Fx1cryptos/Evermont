import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessagesSquare, PenLine, Send, X } from 'lucide-react'
import useSWR from 'swr'
import { supabase } from '@/lib/supabase'
import { subscribeToInbox } from '@/lib/supportRealtime'
import { lookupRecipient, refreshSupport, supportRequest, type Recipient } from '@/services/adminSupportRequest'

type Preview = {
  id:string; memberName:string | null; subject:string; preview:string; previewAt:string | null
  unreadCount:number; status:string; assigned_to:string | null
}
const field = 'mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-base text-slate-900'
const action = 'inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#080A9F] px-4 text-sm font-semibold text-white disabled:opacity-50'

export function StaffMessages({staffId,canStart}:{staffId:string;canStart:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open,setOpen] = useState(false)
  const [compose,setCompose] = useState(false)
  const navigate = useNavigate()
  const counts = useSWR(['admin-support-unread',staffId],
    () => supportRequest<{unread:number;waiting:number|null}>('/api/support?summary=unread'), {refreshInterval:10000})
  const inbox = useSWR(open ? ['support-panel',staffId] : null,
    () => supportRequest<{conversations:Preview[]}>('/api/support'), {refreshInterval:10000})
  const [connected,setConnected] = useState(false)
  useEffect(() => subscribeToInbox(supabase,import.meta.env.VITE_SUPPORT_STAFF_TOPIC,() => {
    void refreshSupport(staffId)
  }, setConnected), [staffId])
  const unread = counts.error ? undefined : counts.data?.unread
  return <>
    <button type="button" aria-haspopup="dialog" aria-expanded={open}
      aria-label={`Messages, ${unread == null ? 'unread count unavailable' : `${unread} unread`}`}
      onClick={() => {setOpen(true); dialog.current?.showModal()}}
      className="relative grid size-11 place-items-center rounded-full bg-slate-100 text-[#07143D] hover:bg-amber-100">
      <MessagesSquare aria-hidden="true" />
      {unread != null && unread > 0 && <span aria-live="polite" className="absolute -right-1 -top-1 rounded-full bg-[#080A9F] px-1.5 text-xs font-bold text-white">{unread}</span>}
    </button>
    <dialog ref={dialog} aria-labelledby="staff-messages-title" onClose={() => setOpen(false)}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-md overflow-y-auto bg-white p-0 text-[#07143D] shadow-xl backdrop:bg-slate-950/40">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-[#C9A44C] bg-[#07143D] p-4 text-white">
        <div><p className="text-xs uppercase tracking-widest text-[#C9A44C]">Member services</p>
          <h2 id="staff-messages-title" className="text-xl font-semibold">{compose ? 'New Message' : 'Messages'}</h2></div>
        <button aria-label="Close messages" className="p-3" onClick={() => dialog.current?.close()}><X /></button>
      </div>
      {canStart && <div hidden={!compose}><Compose onBack={() => setCompose(false)} onSent={id => {
        setCompose(false); dialog.current?.close(); void refreshSupport(staffId); navigate('/admin/support/'+id)
      }} /></div>}
      {!compose && <div className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/admin/support" onClick={() => dialog.current?.close()} className="py-3 font-semibold underline">Full Support Inbox</Link>
          {canStart && <button className={action} onClick={() => setCompose(true)}><PenLine size={16}/>New Message</button>}
        </div>
        <p className="text-xs" role="status">{connected ? 'Private channel connected' : 'Live updates unavailable · Refreshing periodically'}</p>
        <p className="my-3 text-sm" role="status">{unread == null ? 'Unread count unavailable' : `${unread} unread`} · {counts.error || counts.data?.waiting == null ? 'Handoff count unavailable' : `${counts.data.waiting} waiting for staff`}</p>
        {(counts.error || inbox.error) && <p role="alert" className="bg-amber-50 p-3">{inbox.error ? 'Conversations unavailable.' : 'Counts unavailable.'} <button className="underline" onClick={() => void refreshSupport(staffId)}>Retry</button></p>}
        {!inbox.error && (inbox.isLoading ? <p role="status">Loading conversations…</p> : inbox.data?.conversations.length ?
          <ul className="divide-y">{inbox.data.conversations.map(row => <li key={row.id}>
            <Link className={`block break-words rounded-lg p-3 hover:bg-slate-100 ${row.unreadCount ? 'bg-blue-50' : ''}`} to={'/admin/support/'+row.id} onClick={() => dialog.current?.close()}>
              <span className="block font-semibold">{row.memberName || 'Member name unavailable'} · {row.unreadCount ? `${row.unreadCount} unread` : 'Read'}</span>
              <span className="block">{row.subject}</span><span className="line-clamp-2 text-sm text-slate-600">{row.preview || 'No visible messages'}</span>
              {row.previewAt && <time className="text-xs" dateTime={row.previewAt}>{new Date(row.previewAt).toLocaleString()}</time>}
              <span className="block text-xs capitalize">{row.status.replace(/_/g,' ')} · {row.assigned_to === staffId ? 'Assigned to me' : row.assigned_to ? 'Assigned' : 'Unassigned'}</span>
            </Link></li>)}</ul> : inbox.data && <p>No conversations yet.</p>)}
      </div>}
    </dialog>
  </>
}

function Compose({onBack,onSent}:{onBack:()=>void;onSent:(id:string)=>void}) {
  const [email,setEmail] = useState('')
  const [member,setMember] = useState<Recipient>()
  const [subject,setSubject] = useState('')
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const attempt = useRef<{intent:string;id:string}>()
  const sending = useRef(false)
  async function submit(event:FormEvent) {
    event.preventDefault()
    if (sending.current) return
    sending.current = true; setBusy(true); setError('')
    try {
      if (!member) {setMember(await lookupRecipient(email.trim())); return}
      const intent = JSON.stringify([member.member_id,subject.trim(),message.trim()])
      if (attempt.current?.intent !== intent) attempt.current = {intent,id:crypto.randomUUID()}
      const requestId = attempt.current.id
      const saved = await supportRequest<{message:{id:string};conversationId:string}>('/api/support',{
        method:'POST',body:JSON.stringify({action:'start',email,memberId:member.member_id,subject,message,requestId}),
      })
      if (!saved.conversationId || saved.message?.id !== requestId) throw Error()
      attempt.current = undefined; setMember(undefined); setEmail(''); setSubject(''); setMessage(''); onSent(saved.conversationId)
    } catch {
      setError(member ? 'Delivery not confirmed. Your draft is here. Retry with the same text.' : 'No verified match confirmed. Check the address and retry.')
    } finally {sending.current = false; setBusy(false)}
  }
  return <form onSubmit={submit} className="space-y-4 p-5">
    <button type="button" disabled={busy} onClick={onBack} className="underline">Back to messages</button>
    <fieldset disabled={busy} className="space-y-4">
      <label className="block">Member email<input type="email" required maxLength={254} className={field} value={email} onChange={e => {setEmail(e.target.value);setMember(undefined);setError('')}}/></label>
      {member && <><p role="status">Verified: {[member.first_name,member.last_name].filter(Boolean).join(' ') || member.email}</p>
        <label className="block">Subject<input required maxLength={120} className={field} value={subject} onChange={e => setSubject(e.target.value)}/></label>
        <label className="block">Message<textarea required rows={6} maxLength={4000} value={message} className={field} onChange={e => setMessage(e.target.value)}/></label>
        <p className="text-xs">{message.length} / 4,000 · Visible to this member</p></>}
      {error && <p role="alert">{error}</p>}
      <button disabled={!!member && (!subject.trim() || !message.trim())} className={action}><Send size={16}/>{busy ? 'Working…' : member ? 'Send message' : 'Verify member'}</button>
    </fieldset>
  </form>
}
