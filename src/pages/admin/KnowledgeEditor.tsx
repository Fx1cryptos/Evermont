import { useState } from 'react'
import useSWR from 'swr'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import {verifyStaffFactor} from '@/lib/staffVerification'
import { supportRequest } from '@/services/adminSupportRequest'
type Article = { topic:string; category?:string; keywords:string; answer:string; published:boolean }
import { membershipGuide } from '../../../shared/membership'
const blank:Article = {topic:'', category:'FAQ', keywords:'', answer:'', published:false}
export function KnowledgeEditor({expanded=false,initialAnswer=''}:{expanded?:boolean;initialAnswer?:string}) {
  const {user}=useAuth()
  const [code,setCode]=useState('')
  const [query,setQuery]=useState(''),[sample,setSample]=useState(''),[preview,setPreview]=useState('')

  const [draft,setDraft]=useState({...blank,answer:initialAnswer}), [notice,setNotice]=useState(''), [busy,setBusy]=useState(false)
  const {data,error,mutate}=useSWR(user?['support-knowledge-editor',user.id]:null,async()=>{
    const r=await supabase.from('support_knowledge_articles').select('topic,category,keywords,answer,published').order('topic')
    if(r.error) throw r.error
    return r.data as Article[]
  })
  const {data:history,error:historyError,mutate:refreshHistory}=useSWR(user && draft.topic?['knowledge-history',user.id,draft.topic]:null,async()=>{
    const r=await supabase.from('support_ai_revisions').select('id,value,editor,created_at').eq('kind','support_knowledge_articles').eq('item',draft.topic).order('id',{ascending:false}).limit(50)
    if(r.error)throw r.error
    return r.data
  })
  return <details open={expanded} className="rounded-xl bg-white p-4"><summary>Support knowledge and FAQs</summary>
    {error && <p role="alert">Articles unavailable.</p>}
    <label>Search articles <input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <select aria-label="Choose article" value={data?.some(a=>a.topic===draft.topic)?draft.topic:''} onChange={e=>setDraft(data?.find(a=>a.topic===e.target.value)??blank)}>
      <option value="">New article</option>{data?.filter(a=>[a.topic,a.category,a.keywords,a.answer].join(' ').toLowerCase().includes(query.toLowerCase())).map(a=><option key={a.topic}>{a.topic}</option>)}</select>
    {data && !data.some(a => a.topic === membershipGuide.topic) && <button type="button" className="ml-2 underline" onClick={() => setDraft({...membershipGuide, published:false})}>Start membership FAQ draft</button>}
    {data && !data.some(a=>a.topic==="digital_assets") && <button type="button" className="ml-2 underline" onClick={()=>setDraft({topic:"digital_assets",keywords:"digital assets,crypto markets,watchlist",answer:"Open Digital Assets in the member menu. Markets displays public USD quotes. Use the watchlist to follow selected markets. No wallet, real trades or withdrawals are available. For account concerns, request human support.",published:false})}>Start digital assets FAQ draft</button>}
    <form className="grid gap-2" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true)
      try {if(draft.published||data?.some(a=>a.topic===draft.topic&&a.published)) await verifyStaffFactor(code);const r=await supabase.from('support_knowledge_articles').upsert(draft,{onConflict:'topic'});if(r.error)throw r.error;setNotice('Article saved.');setCode('');await Promise.all([mutate(),refreshHistory()])}catch(e){setNotice(e instanceof Error?e.message:'Save could not be confirmed.')}finally{setBusy(false)}
    }}>
      <label>Topic ID <input required pattern="[a-z][a-z0-9_-]{0,39}" value={draft.topic} onChange={e=>setDraft({...draft,topic:e.target.value})}/></label>
      <label>Category <input maxLength={80} required value={draft.category??'FAQ'} onChange={e=>setDraft({...draft,category:e.target.value})}/></label>
      <label>Import approved text (.txt, up to 1,800 characters) <input type="file" accept=".txt,text/plain" onChange={async e=>{const file=e.target.files?.[0];if(!file)return
       try{if(file.size>7200||!file.name.toLowerCase().endsWith('.txt'))throw Error();const text=(await file.text()).trim();if(!text||text.length>1800)throw Error()
       setDraft(d=>({...d,answer:text,published:false}));setNotice('Imported into the editor. Review before saving.')}catch{setNotice('Choose a plain text file of up to 1,800 characters.')}}}/></label>
      <label>Search terms (comma separated) <input required maxLength={500} value={draft.keywords} onChange={e=>setDraft({...draft,keywords:e.target.value})}/></label>
      <label>Approved answer <textarea required maxLength={1800} value={draft.answer} onChange={e=>setDraft({...draft,answer:e.target.value})}/></label>
      <label><input type="checkbox" checked={draft.published} onChange={e=>setDraft({...draft,published:e.target.checked})}/> Published</label>
      <label>Publication authenticator code, if required <input autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e=>setCode(e.target.value)}/></label>
      <button disabled={busy}>Save article</button><output>{notice}</output>
    </form>
    <label>Sample question <input maxLength={500} value={sample} onChange={e=>setSample(e.target.value)} /></label>
    <button disabled={busy||!sample.trim()||!draft.topic} onClick={async()=>{setBusy(true);try{const r=await supportRequest<{answer:string}>('/api/ai-center',{method:'POST',body:JSON.stringify({...draft,sample})});setPreview(r.answer)}catch{setPreview('Preview unavailable.')}finally{setBusy(false)}}}>Test current draft</button><output>{preview}</output>
    <h3>Article history</h3>{historyError?<p>History unavailable.</p>:history?.map(r=><button key={r.id} className="block underline" onClick={()=>{setDraft({...r.value,published:false});setPreview('');setNotice('Revision loaded into the editor. Review and save to restore.')}}>Restore revision {r.id} · {new Date(r.created_at).toLocaleString()}</button>)}
    </details>
}
