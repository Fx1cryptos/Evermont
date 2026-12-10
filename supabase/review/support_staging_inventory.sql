-- Read-only metadata inventory. Connect only to approved staging; no member rows returned.
begin read only;
select version from supabase_migrations.schema_migrations order by version;
select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname like 'support_%';
select table_name, column_name, data_type,
       has_column_privilege('authenticated',format('public.%I', table_name),column_name,'INSERT') as member_insert
from information_schema.columns where table_schema='public' and table_name like 'support_%' order by table_name, ordinal_position;
select tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname='public' and tablename like 'support_%';
select p.oid::regprocedure, p.prosecdef, p.proacl, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('submit_member_support_message','claim_support_assistant','complete_support_assistant');
select tablename,indexdef from pg_indexes where schemaname='public' and tablename like 'support_%';
select event_object_table,trigger_name,action_statement from information_schema.triggers
where event_object_schema='public' and event_object_table like 'support_%';
rollback;
