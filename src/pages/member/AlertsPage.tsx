import { SupportMessagePanel } from '@/components/member/SupportMessagePanel'
import React from 'react'
import { usePortalAlerts } from '@/hooks/useNotifications'
import { Bell, CheckCheck, Circle, Link as LinkIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { ROUTES } from '@/constants/routes'

export const AlertsPage: React.FC = () => {
  const { user, loading } = useAuth()
  if (loading) return <main role="status">Loading alerts…</main>
  if (!user) return <main className="p-8"><Link to={ROUTES.LOGIN}>Sign in</Link></main>
  return <PortalShell title="Alerts & notifications" eyebrow="Account messages"><div className="space-y-5"><SupportMessagePanel /><AlertList /></div></PortalShell>
}

function AlertList() {
  const { unavailable, notifications:rows, unreadCount, loading, error, retry, markAsRead, markAllAsRead, updating } = usePortalAlerts()
  if (unavailable) return <p role="status" className="private-surface p-5">Member notifications are unavailable. <Link className="underline" to={ROUTES.SUPPORT}>Check support messages</Link></p>
  if (loading) return <p role="status">Loading alerts…</p>
  return <div className="space-y-5 [overflow-wrap:anywhere]">
      {error && <p role="alert">{error} <button className="underline" onClick={retry}>Retry</button></p>}
      <section className="flex flex-col gap-4 rounded-2xl bg-[#07143D] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6"><div className="flex items-start gap-3"><span className="rounded-xl bg-white/10 p-3 text-[#C9A227]"><Bell className="size-5" aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#C9A227]">Member inbox</p><h2 className="mt-1 text-xl font-semibold">Your latest 20 account updates</h2><p className="mt-1 text-sm text-white/75">{unreadCount == null ? <>Unread count unavailable. <button className="underline" onClick={retry}>Retry</button></> : <>{unreadCount} unread {unreadCount === 1 ? 'notification' : 'notifications'}</>}</p></div></div><button type="button" onClick={() => void markAllAsRead()} disabled={!unreadCount || updating} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"><CheckCheck className="size-4" aria-hidden="true" />Mark all as read</button></section>
      {!error && rows.length === 0 && <section className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center"><Bell className="mx-auto size-7 text-[#C9A227]" aria-hidden="true" /><h2 className="mt-3 text-lg font-semibold text-[#080A9F]">You’re up to date</h2><p className="mt-2 text-sm text-slate-600">Your latest account updates will appear here.</p></section>}
      {rows.length > 0 && <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">{rows.map(row => <li key={row.id} className={`flex items-start gap-3 px-4 py-4 sm:px-5 ${row.read ? '' : 'bg-[#080A9F]/[.025]'}`}><span className={`mt-1 shrink-0 ${row.read ? 'text-slate-300' : 'text-[#C9A227]'}`} aria-label={row.read ? 'Read' : 'Unread'}><Circle className="size-2.5 fill-current" aria-hidden="true" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[#172033]">{row.title || 'Notification'}</p><p className="mt-1 text-sm leading-6 text-slate-600">{row.message}</p><p className="mt-2 text-xs text-slate-500">{row.createdAt ? new Date(row.createdAt).toLocaleString() : 'Date not returned'} · {row.read ? 'Read' : 'Unread'}</p>{row.actionUrl && /^\/(?![/\\])/.test(row.actionUrl) && <Link to={row.actionUrl} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#080A9F]"><LinkIcon className="size-3" aria-hidden="true" />View details</Link>}</div>{!row.read && <button type="button" onClick={() => void markAsRead(row.id)} disabled={updating} className="min-h-10 shrink-0 rounded-lg px-3 text-xs font-semibold text-[#080A9F] hover:bg-[#080A9F]/5 disabled:opacity-50">Mark read</button>}</li>)}</ul>}
    </div>

}
