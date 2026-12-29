import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import useSWR from 'swr'
import { useAuth } from '@/contexts/AuthContext'
import { supportRequest } from '@/services/adminSupportRequest'
import { AdminLayout } from '@/components/admin/AdminLayout'

const reports = {
  accounts:{title:'Institution account register',cols:['account_type','balance','currency','status','created_at']},
  register:{title:'Transaction register',cols:['created_at','reference_id','account_ref','direction','amount','status']},
  members: {title:'Member directory',cols:['first_name','last_name','email','created_at']},
  transactions:{title:'Financial operations · ledger postings',cols:['created_at','account_ref','reference_id','entry_type','category','amount','status']},
  requests:{title:'Service requests',cols:['created_at','service_type','status']},
  credits:{title:'Internal credit operations',cols:['created_at','operation','units','reason','staff_id']},
  conversations:{title:'Support history',cols:['last_message_at','subject','status']},
  audit:{title:'Administrative audit history',cols:['timestamp','staff_id','action','resource_type','status']},
}
type Row = {id:string;accounts?:{currency:string}} & Record<string,unknown>
export type Report = keyof typeof reports
export function ReportTable({view,member}:{view:Report;member?:string}) {
  const {user}=useAuth()
  const [params,setParams]=useSearchParams()
  const activity=view==='transactions'||view==='register'
  const status=activity && !member ? params.get('status')||'' : ''
  const [accountStatus,setAccountStatus]=useState('')
  const [q,search]=useState(''),[kind,filter]=useState(''),[page,setPage]=useState(0)
  const url='/api/admin-center?'+new URLSearchParams({view,page:String(page),kind,status,...(view==='members' && accountStatus?{accountStatus}:{}),...(q?{action:'search'}:{}),...(member?{member}:{})})
  const {data,error,isLoading,mutate}=useSWR(user ? ['operations-report',user.id,url,q]:null,()=>supportRequest<{rows:Row[];more:boolean}>(url,q?{method:'POST',body:JSON.stringify({term:q})}:{}))
  const {title,cols}=reports[view]
  const format=(r:Row,c:string)=>{
    const v=r[c]
    if(v==null) return 'Unavailable'
    if(c==='amount') return r.accounts?.currency ? String(v)+' '+r.accounts.currency:'Currency unavailable'
    if(['timestamp','created_at','last_message_at'].includes(c)) return new Date(String(v)).toLocaleString('en-US',{timeZone:'UTC',timeZoneName:'short'})
    return String(v)
  }
  return <section className="min-w-0 space-y-4 rounded-xl border bg-white p-4 sm:p-6"><h2 className="text-xl font-bold text-[#07142D]">{title}</h2>
    {view==='members' && <label className="block text-sm">Bank account status
      <select className="ml-2 rounded border p-2" value={accountStatus} onChange={e=>{setAccountStatus(e.target.value);setPage(0)}}>
        <option value="">All accounts</option><option value="active">Active</option>
        <option value="inactive">Inactive</option><option value="frozen">Frozen</option>
      </select>
    </label>}
    {view==='transactions' && <label className="block text-sm">Ledger activity <select className="ml-2 rounded border p-2" value={kind} onChange={e=>{filter(e.target.value);setPage(0)}}>{['','deposit','withdrawal','transfer'].map(k=><option key={k} value={k}>{k||'All entries'}</option>)}</select></label>}
    {activity && !member && <label className="block text-sm">Record status <select value={status} onChange={e=>{setPage(0);setParams(e.target.value?{status:e.target.value}:{})}} className="ml-2 rounded border p-2">{['','pending','completed','failed','reversed'].map(v=><option key={v} value={v}>{v||'All statuses'}</option>)}</select></label>}
    {(view==='members' ||activity) && <label className="block text-sm">{view==='members'?'Search by name, email or member ID':'Find exact transaction reference'}<input type="search" className="mt-1 block w-full rounded-lg border p-2" maxLength={100} value={q} onChange={e=>{search(e.target.value);setPage(0)}}/></label>}
    {error?<p role="alert">Report unavailable. <button className="underline" onClick={()=>void mutate()}>Retry</button></p>:isLoading?<p role="status">Loading records…</p>:!data?.rows.length?<p>No matching records.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{cols.map(c=><th key={c} className="whitespace-nowrap p-3 capitalize">{c.replace(/_/g,' ')}</th>)}{(view==='members'||view==='accounts'||view==='conversations')&&<th>Details</th>}</tr></thead><tbody>{data.rows.map(r=><tr className="border-b" key={r.id}>{cols.map(c=><td key={c} className="p-3">{format(r,c)}</td>)}{(view==='members'||view==='accounts'||view==='conversations')&&<td><Link className="text-[#0504AA] underline" to={'/admin/'+(view==='members'?'members':view==='accounts'?'accounts':'support')+'/'+r.id}>Open</Link></td>}</tr>)}</tbody></table></div>}
    {(page>0||data?.more)&&<div className="flex items-center gap-4 text-sm"><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1}</span><button disabled={!data?.more} onClick={()=>setPage(page+1)}>Next</button></div>}
  </section>
}
export function OperationsReport({view}:{view:Report}){
  return <AdminLayout>{(view==='transactions'||view==='register') && <nav aria-label="Financial reports" className="mb-4 flex gap-4 text-[#0504AA] underline"><Link to="/admin/register">Transaction register</Link><Link to="/admin/transactions">Ledger postings</Link></nav>}<ReportTable key={view} view={view}/></AdminLayout>
}
