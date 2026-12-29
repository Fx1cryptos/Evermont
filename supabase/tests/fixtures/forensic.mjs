import { readFileSync } from 'node:fs'
export const [admin,member,other,session,approval,account]=Array.from({length:6},()=>crypto.randomUUID())
export const tickets=Array.from({length:200},()=>crypto.randomUUID())
export const cutover=readFileSync('supabase/review/identifier_cutover.sql','utf8')
export const login='set session authorization reviewer;'
export const caller=(id=admin,aal='aal2')=>`reset role; set test.uid='${id}'; set request.jwt.claims='{"session_id":"${session}","aal":"${aal}"}'; set role authenticated;`
export const open=(i,type='checking')=>`select * from public.open_authorized_account('${tickets[i]}','${member}','${type}','USD');`
// Minimal reported shape. Named login and JWTs are local test identities only.
export const setup=`
create role reviewer superuser login;
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
grant usage on schema auth to authenticated;
create table profiles(id uuid primary key);
insert into profiles values('${admin}'),('${member}'),('${other}');
create table admin_roles(user_id uuid,role text);
insert into admin_roles values('${admin}','SUPER_ADMIN');
create table accounts(id uuid primary key default gen_random_uuid(),user_id uuid references profiles,
 account_number text not null unique,account_type text not null,status text,balance numeric,currency text,
 created_at timestamptz default now(),updated_at timestamptz default '2024-01-01');
create function touch() returns trigger language plpgsql as $$begin new.updated_at=clock_timestamp(); return new; end$$;
create trigger accounts_updated_at before update on accounts for each row execute function touch();
insert into accounts(id,user_id,account_number,account_type,status,balance,currency) values
 ('${account}','${member}','100000000001','checking','active',42.01,'USD'),
 (gen_random_uuid(),'${other}','100000000002','savings','inactive',5,'USD'),
 (gen_random_uuid(),'${other}','100000000003','money_market','frozen',0,'USD');
create table ledger(account_id uuid references accounts,amount numeric);
insert into ledger select id,balance from accounts;
alter table accounts enable row level security;
grant select,select(account_number) on accounts to authenticated;
grant all on accounts to service_role;
create policy owner_read on accounts for select to authenticated using(user_id=auth.uid());
create table service_requests(service_type text,status text default 'pending',note text);
insert into service_requests(service_type) values ('ach'),('wire'),('check_deposit');
alter table service_requests enable row level security;
grant insert on service_requests to authenticated;
grant all on service_requests to service_role;
create policy pending on service_requests for insert to authenticated with check(status='pending');
${readFileSync('supabase/review/identifier_authority.sql','utf8')}
insert into evermont_identifiers.authorizations(evidence_id,actor_id,approved_by,expires_at,login_oid,retired_count)
 values('${approval}','${admin}','${other}',now()+interval '1 hour','reviewer'::regrole,2);
insert into evermont_identifiers.retired_inventory values
 ('100000000000','${account}','${approval}'),('100000000009','${account}','${approval}');
insert into evermont_identifiers.authorizations(evidence_id,actor_id,approved_by,expires_at,session_id,member_id,account_type,currency)
 select id,'${admin}','${other}',now()+interval '1 hour','${session}','${member}','checking','USD'
 from unnest(array['${tickets.join("','")}']::uuid[]) as id;
`
