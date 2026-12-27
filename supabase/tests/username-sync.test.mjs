import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
test('sync requires an enrolled existing member and confirmed target, preserves ownership and rejects case collisions',async()=>{
 const db=new PGlite(), [a,b]=[crypto.randomUUID(),crypto.randomUUID()]
 try{
 await db.exec("create role authenticated;create role anon;create schema auth;create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;create table auth.users(id uuid primary key,email text,email_change text,email_confirmed_at timestamptz);create table profiles(id uuid primary key,username text);create table admin_roles(user_id uuid);grant update,select on profiles to authenticated")
 await db.exec(readFileSync('supabase/migrations/20261208100000_verified_member_username.sql','utf8'))
 await db.query("insert into auth.users values ($1,'new@example.test','',now()),($2,'staff@example.test','',now())",[a,b])
 await db.query("insert into profiles values($1,'old'),($2,'NEW@example.test')",[a,b])
 const sync=async(id)=>{await db.query("select set_config('test.uid',$1,false)",[id]);await db.exec('set role authenticated');try{return (await db.query('select sync_confirmed_member_username() as ok')).rows[0].ok}finally{await db.exec('reset role')}}
 assert.equal(await sync(a),false)
 await db.query("insert into member_username_approvals values($1,'new@example.test'),($2,'staff@example.test')",[a,b])
 await db.query('insert into admin_roles values($1)',[b])
 assert.equal(await sync(b),false)
 await assert.rejects(sync(a),{code:'23505'})
 await db.query("update profiles set username='staff' where id=$1",[b])
 await db.query("update auth.users set email_change='pending@example.test' where id=$1",[a]);assert.equal(await sync(a),false)
 await db.query("update auth.users set email_change='' where id=$1",[a]);assert.equal(await sync(a),true);assert.equal(await sync(a),false)
 assert.equal((await db.query('select username from profiles where id=$1',[b])).rows[0].username,'staff')
 await db.exec('set role authenticated');await assert.rejects(db.query("update profiles set username='other' where id=$1",[b]),{code:'42501'})
 }finally{await db.close()}
})
