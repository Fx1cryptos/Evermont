import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('client TRUNCATE is removed without broadening or removing existing row-level grants',async()=>{
 const db=new PGlite()
 const migration=readFileSync('supabase/migrations/20261230102000_client_truncate_boundary.sql','utf8')
 const names=['card_applications','product_applications','verification_documents','security_events']
 try{
  await db.exec('create role anon; create role authenticated;')
  for(const table of names) await db.exec(`create table public.${table}(owner_id uuid);
    alter table public.${table} enable row level security;
    grant truncate on public.${table} to public,anon,authenticated;
    grant select on public.${table} to authenticated;`)
  await db.exec(migration)
  for(const table of names) {
   const [v]=(await db.query("select has_table_privilege('authenticated',$1,'TRUNCATE') t,has_table_privilege('authenticated',$1,'SELECT') s",['public.'+table])).rows
   assert.deepEqual(v,{t:false,s:true})
   await db.exec('set role authenticated')
   await assert.rejects(db.exec('truncate table public.'+table),{code:'42501'})
   assert.equal((await db.query('select * from public.'+table)).rows.length,0)
   await db.exec('reset role')
  }
 }finally{await db.close()}
})

test('migration fails atomically when an inherited privilege cannot be revoked directly',async()=>{
 const db=new PGlite()
 const migration=readFileSync('supabase/migrations/20261230102000_client_truncate_boundary.sql','utf8')
 try{
  await db.exec(`create role inherited; create role anon; create role authenticated;
   grant inherited to authenticated;
   create table public.card_applications(id int); create table public.product_applications(id int);
   create table public.verification_documents(id int); create table public.security_events(id int);
   grant truncate on public.card_applications to authenticated;
   grant truncate on public.security_events to inherited;`)
  await assert.rejects(db.exec(migration),/Inherited TRUNCATE/)
  await db.exec('rollback')
  assert.equal((await db.query("select has_table_privilege('authenticated','public.card_applications','TRUNCATE') ok")).rows[0].ok,true)
 }finally{await db.close()}
})
