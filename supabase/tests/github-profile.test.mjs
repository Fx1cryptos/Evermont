import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('GitHub profile RPC uses only the caller, preserves profiles and cannot grant privileges', async () => {
  const db=new PGlite()
  try {
    const schema=readFileSync('supabase/schema.sql','utf8')
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
      create table auth.identities(user_id uuid references auth.users(id),provider text);
      ${schema.slice(schema.indexOf('create table if not exists public.profiles'),schema.indexOf('create table if not exists public.accounts'))}
      alter table public.profiles enable row level security;
      ${schema.match(/create policy "profiles_self_read"[\s\S]*?;/)[0]}
      grant select on public.profiles to authenticated;`)
    await db.exec(readFileSync('supabase/migrations/20261128190000_github_member_profile.sql','utf8'))
    const [member,other,unverified,password]=Array.from({length:4},()=>crypto.randomUUID())
    for (const id of [member,other,unverified,password]) {
      await db.query('insert into auth.users values ($1,$2,$3,$4)',[id,id+'@example.invalid',id===unverified?null:new Date(),{role:'SUPER_ADMIN',id:other,first_name:'New'}])
      if(id!==password)await db.query("insert into auth.identities values ($1,'github')",[id])
    }
    await db.query("insert into profiles (id,email,first_name,last_name) values ($1,'original@example.invalid','Existing','Member')",[other])
    const call=()=>db.query('select public.ensure_github_member_profile() as complete')
    async function as(id,role){
      await db.exec('reset role')
      await db.query("select set_config('test.uid',$1,false)",[id])
      await db.exec('set role '+role)
    }
    await as(member,'anon'); await assert.rejects(call)
    await as('','authenticated'); await assert.rejects(call)
    for (const id of [unverified,password]) { await as(id,'authenticated'); await assert.rejects(call) }
    await as(member,'authenticated')
    assert.equal((await call()).rows[0].complete,false)
    assert.equal((await call()).rows[0].complete,false)
    assert.deepEqual((await db.query('select id,email,first_name from profiles')).rows,[{id:member,email:member+'@example.invalid',first_name:'New'}])
    await assert.rejects(db.query('select public.ensure_github_member_profile($1)',[other]))
    await as(other,'authenticated')
    assert.equal((await call()).rows[0].complete,true)
    assert.equal((await db.query('select email from profiles')).rows[0].email,'original@example.invalid')
    await db.exec('reset role')
    assert.equal((await db.query('select count(*)::int as n from admin_roles')).rows[0].n,0)
    assert.equal((await db.query('select count(*)::int as n from profiles')).rows[0].n,2)
  } finally { await db.close() }
})

test('confirmed password/invite onboarding is idempotent, caller-only and preserves profiles created by earlier triggers',async()=>{
 const db=new PGlite(),member=crypto.randomUUID(),other=crypto.randomUUID()
 try {
  await db.exec(`create role authenticated; create role anon; create schema auth;
   create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
   create table auth.users(id uuid,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
   create table auth.identities(user_id uuid,provider text);
   create table profiles(id uuid primary key,email text,first_name text,last_name text,phone text);
   alter table profiles enable row level security;`)
  await db.exec(readFileSync('supabase/migrations/20261128211000_confirmed_email_profile.sql','utf8'))
  await db.query("insert into auth.users values($1,'test@example.invalid',null,'{}'),($2,'other@example.invalid',now(),'{}')",[member,other])
  await db.query("insert into auth.identities values($1,'email'),($2,'email')",[member,other])
  await db.query("select set_config('test.uid',$1,false)",[member])
  const call=()=>db.query('select ensure_confirmed_email_profile()')
  await db.exec('set role anon');await assert.rejects(call)
  await db.exec('set role authenticated');await assert.rejects(call)
  await db.exec('reset role');await db.query('update auth.users set email_confirmed_at=now() where id=$1',[member])
  await db.exec('set role authenticated');await call()
  await db.exec("reset role;update profiles set first_name='Existing';set role authenticated");await call()
  await db.exec('reset role');assert.deepEqual((await db.query('select id,first_name from profiles')).rows,[{id:member,first_name:'Existing'}])
 }finally{await db.close()}
})
