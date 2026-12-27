-- Add restrictive policies so a permissive legacy policy cannot broaden browser access.
-- Staff and delivery workers retain the existing server-authorized service paths.
begin;
alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;

create policy portal_support_ticket_owner_select
on public.support_conversations as restrictive for select to anon, authenticated
using (user_id=(select auth.uid()) or
  case when current_user='authenticated' then (select public.is_support_view_staff()) else false end);
create policy portal_support_ticket_owner_insert
on public.support_conversations as restrictive for insert to anon, authenticated
with check (user_id=(select auth.uid()) and assigned_to is null and status='open');

create policy portal_support_message_owner_select
on public.support_messages as restrictive for select to anon, authenticated
using (is_internal is false and (
  case when current_user='authenticated' then (select public.is_support_view_staff()) else false end
  or exists (
  select from public.support_conversations c
  where c.id=conversation_id and c.user_id=(select auth.uid())
)));
create policy portal_support_message_owner_insert
on public.support_messages as restrictive for insert to anon, authenticated
with check (
  sender_id=(select auth.uid()) and sender_role='member' and is_internal is false
  and exists (
    select from public.support_conversations c
    where c.id=conversation_id and c.user_id=(select auth.uid())
      and c.status not in ('resolved','closed')
  )
);
create policy portal_support_ticket_server_update
on public.support_conversations as restrictive for update to anon, authenticated
using (false) with check (false);
create policy portal_support_ticket_server_delete
on public.support_conversations as restrictive for delete to anon, authenticated using (false);
create policy portal_support_message_server_update
on public.support_messages as restrictive for update to anon, authenticated
using (false) with check (false);
create policy portal_support_message_server_delete
on public.support_messages as restrictive for delete to anon, authenticated using (false);
commit;
