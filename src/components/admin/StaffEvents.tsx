import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import useSWR, {useSWRConfig} from 'swr'
import {supabase} from '@/lib/supabase'

export function StaffEvents({staff}:{staff:string}){
 const {mutate:invalidate}=useSWRConfig()
 const [page,setPage]=useState(0),[errorMessage,setError]=useState('')
 const {data,error,mutate}=useSWR(['staff-events',staff,page],async()=>{
  const r=await supabase.from('support_staff_events').select('id,ticket,kind,priority,created_at,support_staff_receipts(event_id)').order('created_at',{ascending:false}).order('id').range(page*20,page*20+20)
  if(r.error)throw r.error
  return r.data
 },{refreshInterval:15000})
 useEffect(()=>{
  const channel=supabase.channel('staff-events-'+crypto.randomUUID()).on('postgres_changes',{schema:'public',table:'support_staff_events',event:'INSERT'},()=>{void Promise.all([mutate(),invalidate(['admin-support-unread',staff]),invalidate(['command-overview',staff])]).catch(()=>undefined)}).subscribe()
  return ()=>{void supabase.removeChannel(channel)}
 },[staff,mutate,invalidate])
 // This optional event feed is introduced by a later migration; hide it on older schemas.
 if(error?.code==='42P01'||error?.code==='PGRST205') return null
 return <details className="rounded-xl bg-white p-3"><summary>Staff notifications</summary>
 {error?<p role="alert">Notification history unavailable.</p>:!data?<p>Loading notifications…</p>:!data.length?<p>No notifications on this page.</p>:data.slice(0,20).map(r=><div key={r.id} className="flex flex-wrap gap-3 border-b py-2">
  <Link to={'/admin/support/'+r.ticket} className="underline">{r.kind} · {r.priority}</Link><time>{new Date(r.created_at).toLocaleString()}</time>
  {r.support_staff_receipts.length?'Read':<button onClick={async()=>{const saved=await supabase.from('support_staff_receipts').insert({event_id:r.id});if(saved.error&&saved.error.code!=='23505')setError('Receipt not saved.');else {setError('');await mutate()}}}>Mark read</button>}
 </div>)}<output>{errorMessage}</output><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous</button> <button disabled={!data||data.length<=20} onClick={()=>setPage(p=>p+1)}>Next</button></details>
}
