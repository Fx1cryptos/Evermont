import {MemberCreditsPanel} from './MemberCreditsPanel'
import {Link,useParams} from 'react-router-dom'
import useSWR from 'swr'
import {AdminLayout} from '@/components/admin/AdminLayout'
import {ReportTable} from './OperationsReport'
import {useAdminAuth} from '@/contexts/AdminAuthContext'
import {useAuth} from '@/contexts/AuthContext'
import {supportRequest} from '@/services/adminSupportRequest'

type Member={id:string;emailVerified:boolean|null;first_name:string;last_name:string;email:string;created_at:string}
export function MemberDetailPage(){
  const {role}=useAdminAuth(), {user}=useAuth(), {id}=useParams()
  const allowed=role==='SUPER_ADMIN'
  const {data,error,isLoading,mutate}=useSWR(allowed && user && id ? ['directory-member',user.id,id] : null,
    ([,,member])=>supportRequest<{rows:Member[]}>('/api/admin-center?view=members&member='+encodeURIComponent(member)))
  const member=data?.rows.find(row=>row.id===id)
  return <AdminLayout>{!allowed ? <p role="alert">Member directory permission required.</p> : <div className="min-w-0 space-y-5">
    <Link className="text-[#080A9F] underline" to="/admin/members">Member directory</Link>
    <h1 className="text-2xl font-bold text-[#07143D]">Member details</h1>
    {error ? <p role="alert">Member details unavailable. <button className="underline" onClick={()=>void mutate()}>Retry</button></p> :
      isLoading ? <p role="status">Loading member details…</p> : !member ? <p>No matching member.</p> :
      <><section className="private-surface break-words p-5"><h2>{[member.first_name,member.last_name].filter(Boolean).join(' ') || 'Member'}</h2>
        <p>{member.email}</p>
        <p>Sign-in email: {member.emailVerified == null ? 'Verification unavailable' : member.emailVerified ? 'Verified' : 'Not verified'}</p>
        <p>Member ID: {member.id}</p><p>Joined: {new Date(member.created_at).toLocaleDateString()}</p></section>
        <p className="private-surface p-5" role="status">Sign-in email recovery decisions are unavailable. Keep the identity review case open. Never request passwords or verification codes.</p>
        <MemberCreditsPanel key={member.id} member={member.id}/>
        {(['credits','accounts','transactions','requests','conversations'] as const).map(view=><ReportTable key={member.id+view} view={view} member={member.id}/>)}</>}
  </div>}</AdminLayout>
}
