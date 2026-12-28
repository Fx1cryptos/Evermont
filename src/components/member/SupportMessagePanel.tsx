import React, { useState } from 'react'
import { MessageCircle, RotateCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useSupportNotifications } from '@/hooks/useSupportNotifications'


const formatDate = (value:string) => {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : 'Date unavailable'
}

export const SupportMessagePanel:React.FC = () => {
  const {user} = useAuth()
  const {messages,unreadCount,loading,error,refresh} = useSupportNotifications(user?.id)
  const [expanded,setExpanded] = useState(false)
  const [open,setOpen] = useState(true)
  return <section className="private-surface p-5" aria-labelledby="support-messages-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="private-overline">Private correspondence</p><h2 id="support-messages-title" className="private-heading">Support messages</h2></div>
      <button type="button" className="relative inline-flex size-11 items-center justify-center rounded-xl border border-slate-200 text-[#0504AA] hover:bg-blue-50" aria-expanded={open} aria-controls="support-message-panel" aria-label={unreadCount === null ? 'Support messages, unread count unavailable' : `Support messages, ${unreadCount} unread`} onClick={()=>setOpen(value=>!value)}>
        <MessageCircle className="size-5" aria-hidden="true" />
        {unreadCount !== null && unreadCount > 0 && <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-[#0504AA] px-1.5 py-0.5 text-center text-[11px] font-bold leading-4 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
    </div>
    <p className="mt-2 text-sm text-slate-600">Replies to your private conversations.</p>
    <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
      <Link className="rounded-xl bg-[#0504AA] px-4 py-3 text-white" to="/support?chat=1">Message support</Link>
      <Link className="px-2 py-3 text-[#0504AA] underline" to="/support">All conversations</Link>
    </div>
    {open && <div id="support-message-panel" className="mt-4 rounded-xl border border-slate-200 bg-white" aria-live="polite">
      <div className="flex items-center justify-between border-b px-4 py-3"><h3 className="font-semibold text-[#07142D]">Recent messages</h3><button type="button" onClick={()=>void refresh()} className="inline-flex items-center gap-1 text-xs font-semibold text-[#0504AA]" aria-label="Refresh support messages"><RotateCw size={13} /> Refresh</button></div>
      {error && <p role="alert" className="p-4 text-sm text-red-700">Support messages and unread count are unavailable. <button className="font-semibold underline" onClick={()=>void refresh()}>Retry</button></p>}
      {!error && loading && !messages.length && <p role="status" className="p-4 text-sm text-slate-500">Loading messages…</p>}
      {!error && !loading && !messages.length && <p className="p-4 text-sm text-slate-500">No support replies yet.</p>}
      <ul className="divide-y divide-slate-100">{(expanded ? messages : messages.slice(0,3)).map(message=><li key={message.id} className="p-4">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="private-overline">{message.sender_role==='support'?'Evermont Support':message.body.startsWith('EVERMONT AI Support: ')?'Evermont AI':'System notice'}</p><p className="truncate text-sm font-semibold text-[#07142D]">{message.subject}</p><p className="mt-1 line-clamp-2 break-words text-sm text-slate-600">{message.sender_role==='system'?message.body.replace(/^EVERMONT AI Support: /,''):message.body}</p><time className="mt-2 block text-xs text-slate-500" dateTime={message.created_at}>{formatDate(message.created_at)}</time></div>{!message.read_by_member && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold uppercase text-[#0504AA]">Unread</span>}</div>
        <Link to={'/support/'+encodeURIComponent(message.conversation_id)} className="mt-3 inline-block text-sm font-semibold text-[#0504AA] underline">Open conversation<span className="sr-only">: {message.subject}</span></Link>
      </li>)}</ul>
      {messages.length > 3 && <button type="button" className="w-full border-t p-3 text-sm font-semibold text-[#0504AA]" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>
        {expanded ? 'Show fewer replies' : 'Show more replies'}
      </button>}
    </div>}
  </section>
}
