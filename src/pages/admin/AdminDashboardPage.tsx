import { Link } from 'react-router-dom'
import useSWR from 'swr'
import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { useAuth } from '@/contexts/AuthContext'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { SITE_POSITIONING, SITE_TAGLINE, SITE_TAGLINE_SECOND } from '@/config/site'
import { formatCurrencyTotal } from '@/lib/adminMoney'
import { adminDashboardService, type Summary } from '@/services/adminDashboardService'

const indicators = {members:'Registered members', active:'Active members', suspended:'Suspended members',accounts:'Institution accounts',openSupport:'Open support conversations',pending:'Pending ledger entries',requests:'Pending service requests',complaints:'Unresolved complaints',unread:'Unread member messages'}
function money(rows:Summary['deposits']|undefined, empty:string) {
  if (!rows) return 'Unavailable'
  if (!rows.length) return empty
  return rows.map(formatCurrencyTotal).join(' · ')
}
export function AdminDashboardPage(){
  const {user} = useAuth()
  const {role} = useAdminAuth()
  const enabled = role==='SUPER_ADMIN'
  const {data,error,isLoading,mutate} = useSWR(enabled && user ? ['command-overview',user.id] : null, ([,owner])=>adminDashboardService.getMetrics(owner),{refreshInterval:60000})
  return <AdminLayout><div className="mx-auto max-w-7xl space-y-6">
    <header className="rounded-2xl bg-[#07142D] p-6 text-white sm:p-9"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C9A227]"><ShieldCheck size={18}/>{SITE_POSITIONING}</div><h1 className="mt-4 text-3xl font-bold">Administration command center</h1><p className="mt-2">{SITE_TAGLINE}</p><p className="text-sm text-slate-300">{SITE_TAGLINE_SECOND}</p></header>
    {enabled ? <>
    <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Institutional overview</h2><button className="rounded-lg border bg-white px-3 py-2 text-sm" onClick={()=>void mutate()}>Refresh</button></div>
    <p className="text-sm text-slate-600">Routing number pending · ACH and wire transfers disabled</p>
    {error && <p role="alert">The overview could not be loaded. Refresh to retry.</p>}
    <div className="grid gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">{Object.entries(indicators).map(([key,label])=><div key={key} className="relative rounded-xl border bg-white p-4"><p className="text-sm text-slate-600">{(key==='unread' || key==='openSupport') ? <Link className="text-[#0504AA] underline after:absolute after:inset-0" to={key==='unread'?'/admin/support?unread=1':'/admin/support?active=1'}>{label}</Link> : label}</p><strong className="mt-2 block text-xl text-[#0504AA]">{isLoading?'Loading…':!error && data?.counts[key]!=null?data.counts[key]?.toLocaleString():'Unavailable'}</strong></div>)}</div>
    <div className="grid gap-4 md:grid-cols-2">{(['checking','savings','deposits','withdrawals'] as const).map(k=><section key={k} className="rounded-xl bg-slate-900 p-5 text-white"><h3 className="capitalize">{k==='checking'||k==='savings' ? k+' account balances' : 'Gross posted '+k}</h3><p className="my-2 break-words text-2xl font-bold text-[#C9A227]">{isLoading?'Loading…':money(error?null:data?.[k],k==='checking'||k==='savings'?'No matching accounts':'No completed postings')}</p><small>{k==='checking'||k==='savings'?'Recorded institutional balances by currency. Excludes linked external accounts.':'Completed ledger postings by currency. Excludes reversal entries.'}</small></section>)}</div>
    <section className="rounded-xl border bg-white p-5"><h2 className="font-bold">Recorded transactions</h2><p className="text-sm text-slate-600">Counts from the transaction register. Ledger postings are reported separately.</p><dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{(['Completed','Pending','Failed','Reversed'] as const).map(status=><div key={status}><dt>{status}</dt><dd className="font-bold">{isLoading?'Loading…':(!error && data?.counts['transactions'+status]!=null?data.counts['transactions'+status]?.toLocaleString():'Unavailable')}</dd></div>)}</dl></section>
    <section className="space-y-3 rounded-xl border bg-white p-5"><h2 className="font-bold">Ledger activity by posting status</h2><p className="text-sm text-slate-600">Select a status to inspect its entries.</p>{(['pending','completed','failed','reversed'] as const).map(k=>{
      const n=error?null:data?.counts[k]
      if(n==null) return <p key={k} className="capitalize">{k}: {isLoading?'Loading…':'Unavailable'}</p>
      const max=Math.max(1,...['pending','completed','failed','reversed'].map(key=>data?.counts[key]??0))
      return <Link key={k} to={'/admin/transactions?status='+k} className="grid grid-cols-[5rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm"><span className="capitalize">{k}</span><span className="rounded-full bg-slate-100"><span className="block h-2 rounded-full bg-[#0504AA]" style={{width:(100*n/max)+'%'}}/></span><strong>{n.toLocaleString()}</strong></Link>
    })}</section>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-bold">Recent member ledger activity</h2>
        {error || !data ? <p>{isLoading ? 'Loading…' : 'Unavailable'}</p>
          : data.recent === null ? <p>Unavailable</p>
          : data.recent.length ? <ul className="divide-y">{data.recent.map(r=><li key={r.id} className="flex flex-wrap justify-between gap-1 py-2 text-sm"><span>{r.entry_type || r.action} · {r.status}</span><time>{new Date((r.created_at || r.timestamp)!).toLocaleString()}</time></li>)}</ul>
          : <p>No recent member ledger activity.</p>}
      </section>
      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-bold">Security watch · recent staff/support events</h2>
        {error || !data ? <p>{isLoading ? 'Loading…' : 'Unavailable'}</p>
          : data.alerts === null ? <p>Unavailable</p>
          : data.alerts.length ? <ul className="divide-y">{data.alerts.map(event=><li key={event.id} className="flex flex-wrap justify-between gap-1 py-2 text-sm"><span>{event.kind} · {event.priority}</span><time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time></li>)}</ul>
          : <p>No recent staff/support events.</p>}
      </section>
    </div>
    </>:<p>Signed in as {role}. Institutional reports and financial controls require Super Admin access.</p>}
    <div className="flex flex-wrap gap-3">{(enabled?[['Member directory','members'],['Financial operations','transactions'],['Audit history','audit-logs']]:[]).concat(role && ['SUPER_ADMIN','ADMIN','OPERATIONS','SUPPORT'].includes(role)?[['Support inbox','support']]:[]).concat(role==='ADMIN'||enabled?[['AI training','ai-training'],['Notification queue','notification-queue'],['Automation health','automation']]:[],[['Role and permissions','roles'],['Security settings','security']]).map(([label,path])=><Link key={path} className="inline-flex items-center gap-3 rounded-lg bg-[#0504AA] px-4 py-3 text-sm font-medium text-white" to={'/admin/'+path}>{label}<ArrowUpRight size={16}/></Link>)}</div>
    </div></AdminLayout>
}
