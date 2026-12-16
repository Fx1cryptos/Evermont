-- Metadata only. Run before and after approval in the explicitly selected environment.
begin read only;
select c.relname,pg_get_userbyid(c.relowner) as owner,c.relrowsecurity,c.relforcerowsecurity,r.rolname,
  has_table_privilege(r.oid,c.oid,'TRUNCATE') as can_truncate,
  has_table_privilege(r.oid,c.oid,'DELETE') as can_delete,
  has_any_column_privilege(r.oid,c.oid,'SELECT') as reads,
  has_any_column_privilege(r.oid,c.oid,'INSERT') as inserts,
  has_any_column_privilege(r.oid,c.oid,'UPDATE') as updates
from pg_class c cross join pg_roles r where c.relnamespace='public'::regnamespace and c.relkind in ('r','p')
  and r.rolname in ('anon','authenticated','service_role') order by 1,5;
select table_name,column_name,privilege_type,grantee from information_schema.column_privileges
 where table_schema='public' and grantee in ('PUBLIC','anon','authenticated') and privilege_type in ('UPDATE','INSERT') order by 1,2;
select pg_get_userbyid(defaclrole) as creator,defaclnamespace::regnamespace,defaclobjtype,defaclacl from pg_default_acl;
select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check from pg_policies
 where schemaname='public' or (schemaname='realtime' and tablename='messages') order by 1,2,3;
select p.oid::regprocedure as signature,pg_get_userbyid(p.proowner) as owner,p.prosecdef,
  exists(select from unnest(p.proconfig) x where x like 'search_path=%') as fixed_path,
  has_function_privilege('anon',p.oid,'EXECUTE') as anon_exec,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as client_exec,
  has_function_privilege('service_role',p.oid,'EXECUTE') as backend_exec,
  md5(pg_get_functiondef(p.oid)) as definition_hash
from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f' order by 1;
select evtname,evtenabled,pg_get_userbyid(evtowner) as owner,evtfoid::regprocedure from pg_event_trigger where evtname='ensure_rls';
select tgrelid::regclass,tgname,tgenabled,tgfoid::regprocedure,md5(pg_get_triggerdef(oid)) as definition_hash from pg_trigger
 where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace);
select count(*) as ambiguous_roles from (select user_id from public.admin_roles group by user_id having count(*)>1) x;
rollback;
