import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseTopic, defaultRouting} from '../api/_lib/supportProviders.ts'
test('missing model, provider timeout, invalid result and valid selected topic', async t => {
  const orig = process.env.GEMINI_MODEL
  delete process.env.GEMINI_MODEL
  t.after(()=>{ if (orig !== undefined) process.env.GEMINI_MODEL=orig })
  const fetch = t.mock.method(globalThis,'fetch',async()=>{ throw new Error('timeout') })
  const ask = settings=>chooseTopic(settings,[['statements']],[{topic:'statements',answer:'Approved reference'}])
  assert.equal(await ask(defaultRouting),null)
  assert.equal(fetch.mock.callCount(),0)
  const settings={...defaultRouting,primary_provider:'ollama',models:{ollama:'local'}}
  assert.equal(await ask(settings),null)
  fetch.mock.mockImplementation(async()=>Response.json({message:{content:'unapproved'}}))
  assert.equal(await ask(settings),null)
  fetch.mock.mockImplementation(async()=>Response.json({message:{content:'statements'}}))
  assert.equal(await ask(settings),'statements')
})

test('preview cannot fall back to a different project',async()=>{
  const {supportStagingRef} = await import('../shared/supportStaging.mjs')
  assert.throws(()=>supportStagingRef({VERCEL_ENV:'preview'}))
  const ref='buwormipuvioeqowwseq', url='https://'+ref+'.supabase.co'
  const env={VERCEL_ENV:'preview',STAGING_SUPABASE_PROJECT_REF:ref,SUPABASE_URL:url,VITE_SUPABASE_URL:url}
  assert.equal(supportStagingRef(env),ref)
  assert.throws(()=>supportStagingRef({...env,SUPABASE_URL:'https://other.supabase.co'}))
})

test('transcript reads handle a server page cap and discard partial results on error',async()=>{
  const {supportPages} = await import('../shared/supportPages.ts')
  const rows = [1,2,3]
  assert.deepEqual((await supportPages(start=>Promise.resolve({data:rows.slice(start,start+1),error:null}))).data,rows)
  assert.equal((await supportPages(start=>Promise.resolve(start ? {data:null,error:'offline'} : {data:[1],error:null}))).data,null)
})
