-- Apply only after comparing deployed policies, grants and publication configuration
-- with member_support.sql, support_knowledge.sql and the staff permission migration.
begin;
-- ALTER deliberately fails if the required restrictive policies were never installed.
-- PostgreSQL cannot change a policy between permissive/restrictive with ALTER.
do $$
begin
  if (select count(*) from pg_policies where schemaname='public'
      and ((tablename='support_conversations' and policyname='support_owner_boundary')
        or (tablename='support_messages' and policyname='support_visible_messages'))
      and permissive='RESTRICTIVE' and cmd='SELECT' and roles='{authenticated}') <> 2
    or exists(select 1 from pg_class where oid in ('public.support_messages'::regclass,
      'public.support_conversations'::regclass) and not relrowsecurity)
    or has_any_column_privilege('anon','public.support_messages','select')
    or has_any_column_privilege('anon','public.support_conversations','select')
  then raise exception 'Review support RLS and anonymous grants before enabling realtime'; end if;
end $$;

alter policy support_owner_boundary on public.support_conversations using (
  user_id=(select auth.uid()) or (select public.is_support_view_staff())
);
drop policy if exists support_conversations_staff_view on public.support_conversations;
create policy support_conversations_staff_view on public.support_conversations
  for select to authenticated using ((select public.is_support_view_staff()));

-- Notes remain unreadable on the direct JWT path, even to staff; their separately
-- authorized API fetches them. Keep the explicit owner predicate inside EXISTS.
alter policy support_visible_messages on public.support_messages using (
  not is_internal and ((select public.is_support_view_staff()) or exists (
    select 1 from public.support_conversations c where c.id=conversation_id and c.user_id=(select auth.uid())
  ))
);

do $$
declare relation_name text;
begin
  foreach relation_name in array array['support_conversations','support_messages'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename=relation_name) then
      execute format('alter publication supabase_realtime add table public.%I', relation_name);
    end if;
  end loop;
end $$;
commit;
