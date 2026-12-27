import {useState} from 'react'
import {Link} from 'react-router-dom'
import useSWR from 'swr'
import {AdminLayout} from '@/components/admin/AdminLayout'
import {useAdminAuth} from '@/contexts/AdminAuthContext'
import {useAuth} from '@/contexts/AuthContext'
import {supabase} from '@/lib/supabase'
import {supportRequest} from '@/services/adminSupportRequest'
import {verifyStaffFactor} from '@/lib/staffVerification'
import {KnowledgeEditor} from './KnowledgeEditor'

export function AITrainingPage(){
 const {role}=useAdminAuth()
 return <AdminLayout>{role==='SUPER_ADMIN'||role==='ADMIN'?<Training/>:<p role="alert">Administrator access required.</p>}</AdminLayout>
}
type Settings={primary_provider:string;fallback_provider:string;instructions:string;escalation_terms:string;min_matches:number;models:Record<string,string>;response_style:string;enabled_categories:string}
function Training(){
 const {user}=useAuth()
 const [reference,setReference]=useState('')
 const [settings,setSettings]=useState<Settings|null>(null),[code,setCode]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 const {data,error,mutate}=useSWR(user?['training-center',user.id]:null,async()=>{
  const [health,config,usage,feedback,waiting]=await Promise.all([
   supportRequest<{providers:{provider:string;model:string|null;configured:boolean}[]}>('/api/ai-center'),
   supabase.from('support_ai_settings').select('primary_provider,fallback_provider,instructions,escalation_terms,min_matches,models,response_style,enabled_categories').single(),
   supabase.from('support_ai_usage').select('id,provider,model,result,duration_ms,tokens,created_at').order('id',{ascending:false}).limit(30),
   supabase.from('support_ai_feedback').select('message_id,suggestion,created_at,support_messages(conversation_id)').is('reviewed_at',null).order('created_at',{ascending:false}).limit(30),
   supabase.from('support_conversations').select('id,subject').eq('human_requested',true).eq('status','pending_support').order('last_message_at',{ascending:false}).limit(30)])
  if(config.error||usage.error||feedback.error||waiting.error)throw Error('Training records unavailable.')
  return {providers:health.providers,config:config.data as Settings,usage:usage.data,feedback:feedback.data,waiting:waiting.data}
 })
 const draft=settings??data?.config
 async function save(){
  if(!draft||busy)return
  setBusy(true);setNotice('')
  try{
   await verifyStaffFactor(code)
   const r=await supabase.from('support_ai_settings').update(draft).eq('singleton',true).select('singleton').single()
   if(r.error)throw Error('Configuration was not saved.')
   setCode('');setSettings(null);await mutate();setNotice('Routing configuration saved.')
  }catch(e){setNotice(e instanceof Error?e.message:'Unable to save.')}finally{setBusy(false)}
 }
 return <main className="mx-auto max-w-5xl space-y-5">
  <header className="private-hero p-6"><p>Support administration</p><h1 className="text-3xl font-serif">AI training center</h1><p>Review reference answers, test a draft, and manage routing to human support.</p></header>
  <KnowledgeEditor key={reference} expanded initialAnswer={reference}/>
  <section className="private-surface p-5 space-y-3"><h2 className="font-bold">Provider settings</h2>
   {error?<p role="alert">Configuration unavailable. <button onClick={()=>void mutate()}>Retry</button></p>:!data?<p>Loading configuration…</p>:<>
   {data.providers.map(p=><p key={p.provider}>{p.provider}: {p.configured?'Configured · '+p.model:'Not configured'}</p>)}
   {draft&&<form className="grid gap-2" onSubmit={e=>{e.preventDefault();void save()}}>
    {(['primary_provider','fallback_provider'] as const).map(k=><label key={k}>{k==='primary_provider'?'Primary provider':'Fallback provider'} <select value={draft[k]} onChange={e=>setSettings({...draft,[k]:e.target.value})}>{['off',...data.providers.map(p=>p.provider)].map(p=><option key={p}>{p}</option>)}</select></label>)}
    {data.providers.map(p=><label key={p.provider}>{p.provider} model <input maxLength={100} pattern="[A-Za-z0-9._:/\-]+" placeholder="Server default" value={draft.models?.[p.provider]??''} onChange={e=>setSettings({...draft,models:{...draft.models,[p.provider]:e.target.value}})}/></label>)}
    <label>Response style <select value={draft.response_style} onChange={e=>setSettings({...draft,response_style:e.target.value})}><option value="direct">Direct guidance</option><option value="courteous">Courtesy introduction and approved guidance</option></select></label>
    <label>Topic-selection instructions <textarea maxLength={600} value={draft.instructions} onChange={e=>setSettings({...draft,instructions:e.target.value})}/></label>
    <label>Enabled article categories (comma separated, blank for all) <input maxLength={500} value={draft.enabled_categories} onChange={e=>setSettings({...draft,enabled_categories:e.target.value})}/></label>
    <label>Additional human escalation terms <input maxLength={500} value={draft.escalation_terms} onChange={e=>setSettings({...draft,escalation_terms:e.target.value})}/></label>
    <label>Minimum matching search terms <input type="number" min={1} max={5} required value={draft.min_matches} onChange={e=>setSettings({...draft,min_matches:Number(e.target.value)})}/></label>
    <label>Authenticator code, if required <input autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e=>setCode(e.target.value)}/></label>
    <button disabled={busy||!settings}>Save configuration</button><output>{notice}</output></form>}
   <h3 className="font-semibold">Recent provider attempts</h3>{data.usage.length?data.usage.map(u=><p key={u.id}>{u.provider} · {u.model} · {u.result} · {u.duration_ms} ms · {u.tokens??'Unavailable'} tokens</p>):<p>No provider attempts recorded.</p>}
   <h3 className="font-semibold">Conversations awaiting human support</h3>{data.waiting.length?data.waiting.map(t=><Link key={t.id} className="block underline" to={'/admin/support/'+t.id}>{t.subject}</Link>):<p>No cases awaiting human support.</p>}
   <h3 className="font-semibold">Suggestions awaiting editorial review</h3>{data.feedback.length?data.feedback.map(f=><div key={f.message_id}><p>{f.suggestion}</p><button onClick={()=>{setReference(f.suggestion);window.scrollTo(0,0)}}>Use suggestion in a draft FAQ</button> <button onClick={async()=>{const r=await supabase.rpc('review_ai_feedback',{p_message:f.message_id});if(r.error)setNotice('Review was not saved.');else await mutate()}}>Mark reviewed</button></div>):<p>No suggestions recorded.</p>}
   </>}
  </section><Link to="/admin/support">Review support conversations →</Link></main>
}
