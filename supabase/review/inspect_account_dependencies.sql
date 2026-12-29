-- For Supabase AI / database owner review. No member rows, identifiers,
-- function bodies or policy expressions returned. Inspect dynamic SQL separately.
begin transaction read only;
set local search_path = pg_catalog;
select c.relrowsecurity, c.relforcerowsecurity, a.attname,
       format_type(a.atttypid,a.atttypmod), a.attnotnull, a.atthasdef
from pg_class c join pg_attribute a on a.attrelid=c.oid
where c.oid='public.accounts'::regclass and a.attnum>0 and not a.attisdropped;
select conrelid::regclass, conname, contype, conkey, confrelid::regclass, confkey, convalidated
from pg_constraint where conrelid='public.accounts'::regclass or confrelid='public.accounts'::regclass;
select tgname,tgenabled,tgfoid::regprocedure,tgtype,tgattr
from pg_trigger where tgrelid='public.accounts'::regclass and not tgisinternal;
select distinct r.ev_class::regclass as dependent_relation
from pg_depend d join pg_rewrite r on d.classid='pg_rewrite'::regclass and d.objid=r.oid
where d.refclassid='pg_class'::regclass and d.refobjid='public.accounts'::regclass;
select p.oid::regprocedure, pg_get_userbyid(p.proowner),p.prosecdef,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_exec,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as member_exec
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname not in ('pg_catalog','information_schema')
  and p.prosrc ~* '(account_number|accounts|service_requests|require_financial_operator)';
select table_schema,table_name,column_name from information_schema.columns
where column_name ~* '(account_number|account_no|account_last4|routing_number)';
select schemaname,tablename,policyname,permissive,roles,cmd from pg_policies
where schemaname='public' and tablename in ('accounts','service_requests','beneficiaries','ledger_entries','transactions');
select to_regclass('public.audit_logs') is not null as audit_present,
       to_regclass('public.service_requests') is not null as requests_present;
rollback;
