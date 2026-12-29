import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAuth } from '@/contexts/AuthContext'
import { supportRequest } from '@/services/adminSupportRequest'

type Job = {
  id: string; conversation_id: string | null; message_id: string | null
  status: string; event_type: string; created_at: string; updated_at: string
  locked_at: string | null; attempt_count: number; last_error: string | null
  available_at: string; sent_at: string | null
}
const date = (value: string) => new Date(value).toLocaleString()
const statuses = ['pending', 'processing', 'sent', 'failed']
const events = ['support_message', 'support_handoff', 'support_reply', 'support_staff_alert']

export function NotificationQueuePage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('all')
  const [event, setEvent] = useState('all')
  const [page, setPage] = useState(0)
  const { data, error, mutate } = useSWR(user ? ['notification-queue',user.id,status,event,page] : null,
    () => supportRequest<{jobs: Job[]; more: boolean}>(`/api/automation-health?view=queue&status=${status}&event=${event}&page=${page}`))
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  async function requestRetry(job: Job) {
    if (busy || !window.confirm('Make this failed notification eligible for the next worker run?')) return
    setBusy(true);setNotice('')
    try {
      const result = await supabase.rpc('request_support_job_retry',{p_job:job.id,p_attempt:job.attempt_count})
      if (result.error) throw result.error
      setNotice(result.data === true ? 'Retry scheduled. Delivery is not yet confirmed.' : 'The job changed or is already eligible.')
      await mutate()
    } catch { setNotice('Could not confirm job status. Refresh the queue before retrying.') }
    finally {setBusy(false)}
  }
  return <AdminLayout><main className="mx-auto max-w-5xl space-y-5">
    <header className="private-hero p-6"><p className="private-overline">Support operations</p><h1 className="text-3xl font-serif">Notification queue</h1>
      <p className="mt-2">Track delivery attempts separately from the member conversation.</p></header>
    <div className="flex flex-wrap items-end gap-4">
      <label>Status<select className="block rounded border p-2" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="all">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Notification type<select className="block rounded border p-2" value={event} onChange={e=>{setEvent(e.target.value);setPage(0)}}><option value="all">All types</option>{events.map(e=><option key={e} value={e}>{e.replace(/_/g,' ')}</option>)}</select></label>
      <button className="rounded border p-2" onClick={()=>void mutate()}>Refresh</button>
    </div>
    <p role="status">{notice}</p>
    {error ? <p role="alert">{error.message}</p> : !data ? <p role="status">Loading notifications…</p> :
      <>{!data.jobs.length && <p>No notifications on this page.</p>}
        {data.jobs.map(job=><details key={job.id} className="private-surface break-words p-4">
          <summary className="cursor-pointer">{job.status} · {job.event_type.replace(/_/g,' ')} · {date(job.created_at)}</summary>
          <dl className="mt-3 space-y-1 text-sm">
            <dt>Job reference</dt><dd>{job.id}</dd>
            {job.message_id && <><dt>Message reference</dt><dd>{job.message_id}</dd></>}
            <dt>Attempts</dt><dd>{job.attempt_count}</dd><dt>Last updated</dt><dd>{date(job.updated_at)}</dd>
            {job.locked_at && <><dt>Claimed at</dt><dd>{date(job.locked_at)}</dd></>}
            {job.sent_at && <><dt>Marked sent</dt><dd>{date(job.sent_at)}</dd></>}
            {['pending','failed'].includes(job.status) && job.attempt_count < 6 && <><dt>Eligible from</dt><dd>{date(job.available_at)}</dd></>}
            {job.last_error && <><dt>Last error</dt><dd>{job.last_error}</dd></>}
          </dl>
          {job.status==='failed' && job.attempt_count>0 && job.attempt_count<6 && !job.locked_at && !job.sent_at && Date.parse(job.available_at)>Date.now() &&
            <button type="button" className="mr-4 rounded border p-2" disabled={busy} onClick={()=>void requestRetry(job)}>Schedule retry now</button>}
          {job.conversation_id && <Link className="mt-3 inline-block underline" to={'/admin/support/'+job.conversation_id}>Open conversation</Link>}
        </details>)}</>}
    <nav aria-label="Queue pages" className="flex gap-4"><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1}</span><button disabled={!data?.more || !!error} onClick={()=>setPage(page+1)}>Next</button></nav>
  </main></AdminLayout>
}
