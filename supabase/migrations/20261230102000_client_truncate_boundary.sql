-- Forward-only: removes client TRUNCATE, not row-level DML. Review installed
-- policies, inherited grants, ownership and all non-client operators first.
begin;
set local lock_timeout = '5s';
do $$
declare name text; relation oid;
begin
 foreach name in array array['card_applications','product_applications','verification_documents','security_events']
 loop
  relation := pg_catalog.to_regclass(pg_catalog.format('public.%I',name));
  if relation is null or not exists(select 1 from pg_catalog.pg_class where oid=relation and relkind in ('r','p')) then
   raise exception 'Required table public.% unavailable; reconcile deployed schema',name;
  end if;
  execute pg_catalog.format('revoke truncate on table public.%I from public,anon,authenticated',name);
  if pg_catalog.has_table_privilege('anon',relation,'TRUNCATE')
    or pg_catalog.has_table_privilege('authenticated',relation,'TRUNCATE') then
   raise exception 'Inherited TRUNCATE on public.% remains; inspect roles',name;
  end if;
 end loop;
end $$;
commit;
