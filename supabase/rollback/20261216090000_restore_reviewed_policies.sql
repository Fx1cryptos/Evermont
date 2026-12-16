-- psql only. Pre-change owner-reviewed restore file is essential: the real production ACLs
-- and policy predicates are not in this repository. Never infer them from local fixtures.
-- File must have no transaction control, data statements or broad legacy staff ALL policy.
\set ON_ERROR_STOP on
\if :{?reviewed_restore_file}
begin;
\i :reviewed_restore_file
do $$
declare t regclass;
begin
  foreach t in array array['public.security_events'::regclass,'public.admin_roles'::regclass,
    'public.product_applications'::regclass,'public.card_applications'::regclass,'public.verification_documents'::regclass,
    'public.profiles'::regclass,'public.support_conversations'::regclass,'public.support_messages'::regclass] loop
    if not (select relrowsecurity from pg_class where oid=t) or has_table_privilege('anon',t,'TRUNCATE')
      or has_table_privilege('authenticated',t,'TRUNCATE') then raise exception 'Unsafe restore on %',t; end if;
  end loop;
  if exists(select from pg_policies where schemaname='public' and tablename='support_conversations'
    and policyname='support_conversations_staff_all') then raise exception 'Legacy policy must remain disabled'; end if;
end $$;
commit;
\else
\echo 'No rollback executed: supply a separately approved reviewed_restore_file.'
\endif
