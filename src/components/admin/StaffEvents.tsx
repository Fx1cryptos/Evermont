import { useEffect } from 'react'
import useSWR from 'swr'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { adminDashboardService } from '@/services/adminDashboardService'
import { supabase } from '@/lib/supabase'

export function StaffEvents({staff}:{staff:string}) {
  const {canViewSecurity} = useAdminAuth()
  const enabled = Boolean(staff && canViewSecurity)
  const {data,error,isLoading,mutate} = useSWR(
    enabled ? ['command-overview',staff] : null,
    ([,owner]) => adminDashboardService.getMetrics(owner),
    {refreshInterval:60000},
  )

  // Realtime payloads only invalidate the authorized read; they are never
  // rendered directly. Polling remains available if the realtime transport fails.
  useEffect(() => {
    if (!enabled) return
    let channel: ReturnType<typeof supabase.channel> | undefined
    try {
      channel = supabase.channel('staff-events-' + staff + '-' + crypto.randomUUID())
        .on('postgres_changes', {
          event:'INSERT',schema:'public',table:'support_staff_events',
        }, () => { void mutate() })
        .subscribe()
    } catch {
      // The authenticated SWR request and 60-second refresh remain authoritative.
    }
    return () => {
      if (channel) void supabase.removeChannel(channel)
    }
  }, [enabled,staff,mutate])

  if (!enabled) return null

  return (
    <section aria-labelledby="staff-events-heading" className="mb-4 rounded-xl border bg-white p-4">
      <h2 id="staff-events-heading" className="font-bold">Recent staff/support events</h2>
      {isLoading && !data
        ? <p role="status" className="mt-2 text-sm text-slate-600">Loading recent events…</p>
        : error
          ? <p role="alert" className="mt-2 text-sm text-red-700">Security watch is unavailable. Refresh to retry.</p>
          : !data || data.alerts === null
            ? <p role="status" className="mt-2 text-sm text-slate-600">Security watch is unavailable.</p>
            : data.alerts.length === 0
              ? <p className="mt-2 text-sm text-slate-600">No recent staff/support events.</p>
              : (
                <ul className="mt-2 divide-y">
                  {data.alerts.map(event => (
                    <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                      <span><strong>{event.kind}</strong> · {event.priority}</span>
                      <time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time>
                    </li>
                  ))}
                </ul>
              )}
    </section>
  )
}
