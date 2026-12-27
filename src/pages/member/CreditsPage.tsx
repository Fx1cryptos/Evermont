import { useState } from 'react'
import useSWR from 'swr'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

export function CreditsPage() {
  const {user}=useAuth()
  const [page,setPage]=useState(0)
  const {data,error,isLoading,mutate}=useSWR(user ? ['evermont-credits',user.id,page] : null, async ([,owner,index])=>{
    const [total, result] = await Promise.all([
      supabase.rpc('evermont_credit_total'),
      supabase.from('evermont_credit_entries').select('request_id,operation,units,created_at')
        .eq('member_id',owner).order('created_at',{ascending:false}).order('request_id').range(index*20,index*20+20),
    ])
    if (total.error || typeof total.data !== 'string' || result.error || !result.data) throw Error('Credits unavailable')
    return {total:total.data,history:result.data.slice(0,20),more:result.data.length>20}
  })
  return <PortalShell title="Evermont Credits" eyebrow="Membership benefits">
    <section className="max-w-3xl rounded-2xl border bg-white p-5 sm:p-8">
      <h2 className="text-xl font-bold text-[#0504AA]">Internal credits</h2>
      <p className="my-3 text-sm text-slate-600">Evermont Credits are internal units. They are not deposits and cannot be withdrawn or used for external payments.</p>
      {error ? <p role="alert">Credits are unavailable. <button type="button" className="underline" onClick={()=>void mutate()}>Retry</button></p>
        : isLoading ? <p role="status">Loading credits…</p> : data && <>
          <p className="text-3xl font-semibold text-[#0504AA]">{BigInt(data.total).toLocaleString()} credits</p>
          <h3 className="mt-6 font-semibold">Credit activity</h3>
          {!data.history.length ? <p className="mt-2">No activity on this page.</p> : <ul className="mt-2 divide-y">{data.history.map(entry=>
            <li key={entry.request_id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span className="capitalize">{entry.operation} · <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time></span>
              <strong>{entry.units>0?'+':''}{entry.units.toLocaleString()}</strong>
            </li>
          )}</ul>}
        </>}
      {(page>0||(!error&&data?.more)) && <nav className="mt-4 flex gap-4 text-sm" aria-label="Credit activity pages">
        <button type="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
        <span>Page {page+1}</span>
        <button type="button" disabled={Boolean(error)||!data?.more} onClick={()=>setPage(page+1)}>Next</button>
      </nav>}
    </section>
  </PortalShell>
}
