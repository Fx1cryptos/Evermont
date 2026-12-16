import { useState } from 'react'
import useSWR from 'swr'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { rpcFailure } from '@/lib/rpcFailure'
import { refreshSupport } from '@/services/adminSupportRequest'

const labels: Record<string,string> = {
  pending: 'Pending', reviewing: 'Reviewing', undergoing_verification: 'Undergoing Verification',
  resolved: 'Resolved', resolved_successfully: 'Resolved Successfully',
}

export function SupportCaseStage({id,status,editable=false}:{id:string;status:string;editable?:boolean}) {
  const {user} = useAuth()
  const [saving,setSaving] = useState(false)
  const [reason,setReason] = useState('')
  const [notice,setNotice] = useState('')
  const {data,error,mutate} = useSWR(user ? ['support-stage',user.id,id,status] : null,async()=>{
    const result = await supabase.rpc('support_case_stage',{p_id:id}).single<{revision:number;stage:string}>()
    if (result.error) throw result.error
    return result.data
  },{refreshInterval:15000,shouldRetryOnError:false})
  const legacy = <span>Case: {status.replace(/_/g,' ')}</span>
  if (error) return editable ? <span>Case updates unavailable. <button type="button" onClick={()=>void mutate().catch(()=>undefined)}>Retry</button></span> : legacy
  if (!data || !user) return legacy
  const current = labels[data.stage] ?? data.stage.replace(/_/g,' ')
  if (!editable) return <span>Case: {current}</span>
  async function update(stage:string) {
    if (!user || !data || saving || !labels[stage]) return
    if (!window.confirm(`Change this case to ${labels[stage]}?`)) return
    setSaving(true); setNotice('')
    try {
      const result = await supabase.rpc('set_support_case_stage',{
        p_id:id,p_revision:data.revision,p_status:status,p_stage:stage,p_reason:reason.trim() || null,
      })
      if (result.error || !result.data) throw result.error
      setReason('')
      setNotice('Case status saved.')
    } catch (failure) { setNotice(rpcFailure(failure)) }
    finally {
      await Promise.allSettled([mutate(),refreshSupport(user.id)])
      setSaving(false)
    }
  }
  return <span className="flex flex-wrap items-center gap-2">
    <input aria-label="Optional staff-only reason" placeholder="Reason (optional, staff only)" maxLength={500}
      className="min-w-0 rounded border p-2" value={reason} disabled={saving} onChange={e=>setReason(e.target.value)} />
    <label>Case status <select className="rounded border p-2 text-[#07143D]" disabled={saving}
      value={data.stage} onChange={e=>void update(e.target.value)}>
      {!labels[data.stage] && <option value={data.stage} disabled>{current}</option>}
      {Object.entries(labels).map(([value,text])=><option key={value} value={value}>{text}</option>)}
    </select></label><span role="status">{saving?'Saving…':notice}</span>
  </span>
}
