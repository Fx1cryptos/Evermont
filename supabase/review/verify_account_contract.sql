-- Read-only PostgreSQL 15+ inventory. Run as an authorized catalog reader.
-- No member rows, sequence values, account mappings or raw function bodies.
-- Keep all output private. Reconcile the fingerprints with reviewed source.
begin transaction isolation level repeatable read read only;
set local search_path = pg_catalog;
select current_setting('server_version_num') as version, n, to_regclass(n) is not null as present
from unnest(array['public.accounts','public.account_number_sequence','public.audit_logs',
 'public.ledger_entries','public.transactions','public.service_requests',
 'public.beneficiaries','evermont_identifiers.reservations']) n;

select c.oid::regclass,pg_get_userbyid(c.relowner) as owner,c.relrowsecurity,c.relforcerowsecurity,
 a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attgenerated,a.attidentity,
 a.atthasdef,encode(sha256(convert_to(pg_get_expr(d.adbin,d.adrelid),'UTF8')),'hex') default_hash,
 case when pg_get_expr(d.adbin,d.adrelid) ~ '^nextval\(' then 'sequence'
      when d.oid is not null then 'review privately' end as default_kind,c.relacl,a.attacl
from pg_class c join pg_attribute a on a.attrelid=c.oid
left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
where c.relnamespace='public'::regnamespace and c.relname in ('accounts','service_requests','audit_logs')
and a.attnum>0 and not a.attisdropped order by c.oid,a.attnum;

select t.tgrelid::regclass,t.tgname,t.tgenabled,t.tgtype,t.tgattr,
 t.tgfoid::regprocedure,t.tgqual is not null as conditional,
 encode(sha256(convert_to(pg_get_triggerdef(t.oid),'UTF8')),'hex') as definition_hash
from pg_trigger t join pg_class c on c.oid=t.tgrelid
where c.relnamespace='public'::regnamespace and c.relname in ('accounts','audit_logs','service_requests')
and not t.tgisinternal order by t.tgrelid,t.tgname;

select conrelid::regclass,conname,contype,conkey,confrelid::regclass,confkey,convalidated,
 encode(sha256(convert_to(pg_get_constraintdef(oid),'UTF8')),'hex') as definition_hash
from pg_constraint where conrelid in ('public.accounts'::regclass,to_regclass('public.audit_logs'),to_regclass('public.service_requests'))
 or confrelid='public.accounts'::regclass;
select indrelid::regclass,indexrelid::regclass,indkey,indisunique,indisvalid,indisprimary,indpred is not null as partial
from pg_index where indrelid in ('public.accounts'::regclass,to_regclass('public.audit_logs'),to_regclass('public.service_requests'));
select seqrelid::regclass,seqtypid::regtype,seqincrement,seqcycle,seqcache from pg_sequence
 where seqrelid=to_regclass('public.account_number_sequence');
select classid::regclass,objid,objsubid,refclassid::regclass,refobjid,refobjsubid,deptype
from pg_depend where refclassid='pg_class'::regclass and refobjid in
 ('public.accounts'::regclass,to_regclass('public.account_number_sequence'));
select distinct r.ev_class::regclass as dependent_view
from pg_depend d join pg_rewrite r on d.classid='pg_rewrite'::regclass and d.objid=r.oid
where d.refclassid='pg_class'::regclass and d.refobjid='public.accounts'::regclass;

select p.oid::regprocedure,pg_get_function_identity_arguments(p.oid),pg_get_function_result(p.oid),
 pg_get_userbyid(p.proowner) as owner,o.rolbypassrls,o.rolsuper,p.prosecdef,p.proacl,
 exists(select from unnest(p.proconfig) x where x like 'search_path=%') as path_set,
 encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') as definition_hash,
 (select jsonb_object_agg(r.rolname,has_function_privilege(r.oid,p.oid,'EXECUTE'))
  from pg_roles r where r.rolname in ('anon','authenticated','service_role')) as execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_roles o on o.oid=p.proowner
where p.prokind in ('f','p') and n.nspname not in ('pg_catalog','information_schema')
 and (p.proname ~* '(account|financial|transfer|payment|wire|ach_|audit|funding|balance)'
 or p.prosrc ~* '(account_number|accounts|service_requests|require_financial_operator|audit_logs)'
 or p.oid in (select tgfoid from pg_trigger where tgrelid in
 ('public.accounts'::regclass,to_regclass('public.service_requests'),to_regclass('public.audit_logs'))));

select r.rolname,r.rolbypassrls,c.oid::regclass,a.attname,
 has_column_privilege(r.oid,c.oid,a.attnum,'SELECT') as can_read,
 has_column_privilege(r.oid,c.oid,a.attnum,'INSERT') as can_insert,
 has_column_privilege(r.oid,c.oid,a.attnum,'UPDATE') as can_update,
 has_table_privilege(r.oid,c.oid,'DELETE') as can_delete
from pg_roles r cross join pg_class c join pg_attribute a on a.attrelid=c.oid
where c.relnamespace='public'::regnamespace and c.relname in ('accounts','audit_logs','service_requests')
and a.attnum>0 and not a.attisdropped and r.rolname in ('anon','authenticated','service_role');
select schemaname,tablename,policyname,roles,cmd,permissive,
 encode(sha256(convert_to(qual,'UTF8')),'hex') using_hash,
 encode(sha256(convert_to(with_check,'UTF8')),'hex') check_hash
from pg_policies where schemaname='public' and tablename in
 ('accounts','audit_logs','beneficiaries','transactions','ledger_entries','service_requests');
select table_schema,table_name,column_name from information_schema.columns
where column_name ~* '(account_number|account_no|account_last4|account_suffix|routing_number)';
-- Exact bodies, trigger WHEN clauses, policy expressions, constraint literals,
-- defaults and dynamic SQL must be compared privately in the operator console.
-- A hash or name alone cannot prove authorization, absence of other rail
-- processors, identity of the target, or completeness of retired identifiers.
-- Include missing signatures and unexpected overloads. Effective access includes
-- inherited ACLs; authorization logic still needs private definition review.
with expected(signature) as (values
  ('public.balance_review(text)'),('public.pending_balance_reviews(integer)'),
  ('public.admin_pending_funding_intents(uuid)'),('public.balance_detail(uuid,integer)'),('public.member_pending_funding_summary()'))
select signature, p.oid::regprocedure installed, p.oid=to_regprocedure(signature) exact_match,
  pg_get_userbyid(p.proowner) owner_name,p.prosecdef,
  pg_get_function_result(p.oid) result_type,
  encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') definition_hash,
  exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner)))
    where grantee=0 and privilege_type='EXECUTE') public_execute,
  r.rolname,has_function_privilege(r.oid,p.oid,'EXECUTE') effective_execute
from expected left join pg_proc p on p.pronamespace='public'::regnamespace
  and p.proname=split_part(split_part(signature,'.',2),'(',1) and p.prokind='f'
cross join pg_roles r where r.rolname in ('anon','authenticated','service_role');
rollback;
