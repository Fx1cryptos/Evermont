import React, { useState } from 'react'
import { MessageCircle, RotateCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useSupportNotifications } from '@/hooks/useSupportNotifications'
import type { MemberSupportNotice } from '@/services/supportService'

const formatDate = (value:string) => {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : 'Date unavailable'
}

export const SupportMessagePanel:React.FC = () => {
  const {user} = useAuth()
  const navigate = useNavigate()
  const {messages,unreadCount,loading,error,refresh,markRead} = useSupportNotifications(user?.id)
  const [open,setOpen] = useState(false)
  const [working,setWorking] = useState<string|null>(null)
  const [receiptError,setReceiptError] = useState(false)

  const openConversation = async(message:MemberSupportNotice) => {
    if (working) return
    setReceiptError(false)
    if (!message.read_by_member) {
      setWorking(message.id)
      const saved = await markRead(message)
      setWorking(null)
      if (!saved) { setReceiptError(true); return }
    }
    navigate(`/support/${encodeURIComponent(message.conversation_id)}`)
  }

  return <section className="private-surface p-5" aria-labelledby="support-messages-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="private-overline">Private correspondence</p><h2 id="support-messages-title" className="private-heading">Support messages</h2></div>
      <button type="button" className="relative inline-flex size-11 items-center justify-center rounded-xl border border-slate-200 text-[#0504AA] hover:bg-blue-50" aria-expanded={open} aria-controls="support-message-panel" aria-label={unreadCount === null ? 'Support messages, unread count unavailable' : `Support messages, ${unreadCount} unread`} onClick={()=>setOpen(value=>!value)}>
        <MessageCircle className="size-5" aria-hidden="true" />
        {unreadCount !== null && unreadCount > 0 && <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-[#0504AA] px-1.5 py-0.5 text-center text-[11px] font-bold leading-4 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
    </div>
    <p className="mt-2 text-sm text-slate-600">Messages from the Evermont support team appear here. Private staff notes are not shown.</p>
    {open && <div id="support-message-panel" className="mt-4 rounded-xl border border-slate-200 bg-white" aria-live="polite">
      <div className="flex items-center justify-between border-b px-4 py-3"><h3 className="font-semibold text-[#07142D]">Recent messages</h3><button type="button" onClick={()=>void refresh()} className="inline-flex items-center gap-1 text-xs font-semibold text-[#0504AA]" aria-label="Refresh support messages"><RotateCw size={13} /> Refresh</button></div>
      {error && <p role="alert" className="p-4 text-sm text-red-700">Support messages and unread count are unavailable. <button className="font-semibold underline" onClick={()=>void refresh()}>Retry</button></p>}
      {!error && loading && !messages.length && <p role="status" className="p-4 text-sm text-slate-500">Loading messages…</p>}
      {!error && !loading && !messages.length && <p className="p-4 text-sm text-slate-500">No support replies yet.</p>}
      {receiptError && <p role="alert" className="px-4 pt-3 text-sm text-red-700">The read receipt could not be saved. Retry opening the message.</p>}
      <ul className="divide-y divide-slate-100">{messages.map(message=><li key={message.id} className="p-4">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#07142D]">{message.subject}</p><p className="mt-1 line-clamp-2 break-words text-sm text-slate-600">{message.body}</p><time className="mt-2 block text-xs text-slate-500" dateTime={message.created_at}>{formatDate(message.created_at)}</time></div>{!message.read_by_member && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold uppercase text-[#0504AA]">Unread</span>}</div>
        <button type="button" disabled={working !== null} onClick={()=>void openConversation(message)} className="mt-3 text-sm font-semibold text-[#0504AA] underline disabled:opacity-50">{working===message.id?'Saving read receipt…':'Open conversation'}</button>
      </li>)}</ul>
    </div>}
  </section>
}
