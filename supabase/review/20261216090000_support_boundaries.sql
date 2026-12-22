-- Review only. Requires existing member policies and invoker grants. No message trigger changes.
begin;
create or replace function public.is_support_view_staff() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
  select auth.uid() is not null and count(*)=1 and
    coalesce(bool_and(role in ('SUPER_ADMIN','ADMIN','SUPPORT','OPERATIONS')),false)
  from public.admin_roles where user_id=auth.uid();
$$;
create or replace function public.is_support_reply_staff() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
  select auth.uid() is not null and count(*)=1 and
    coalesce(bool_and(role in ('SUPER_ADMIN','ADMIN','SUPPORT')),false)
  from public.admin_roles where user_id=auth.uid();
$$;
create function public.is_support_note_staff() returns boolean
language sql stable security invoker set search_path=pg_catalog as $$ select public.is_support_reply_staff() $$;
create function public.can_manage_support_case_stage() returns boolean
language sql stable security invoker set search_path=pg_catalog as $$ select public.is_support_reply_staff() $$;
-- A staff role must not fall through a permissive member INSERT policy.
create function public.support_member_session() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
  select auth.uid() is not null and not exists(select from public.admin_roles where user_id=auth.uid());
$$;
revoke all on function public.is_support_view_staff(),public.is_support_reply_staff(),public.is_support_note_staff(),
  public.can_manage_support_case_stage(),public.support_member_session() from public,anon;
grant execute on function public.is_support_view_staff(),public.is_support_reply_staff(),public.is_support_note_staff(),
  public.can_manage_support_case_stage(),public.support_member_session() to authenticated;
alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;
drop policy if exists support_conversations_staff_all on public.support_conversations;
drop policy if exists support_messages_staff_all on public.support_messages;
drop policy if exists support_messages_staff_select on public.support_messages;
drop policy if exists support_messages_staff_insert on public.support_messages;
create policy conversation_staff_read on public.support_conversations for select to authenticated using (public.is_support_view_staff());
create policy conversation_read_limit on public.support_conversations as restrictive for select to authenticated
  using (public.is_support_view_staff() or (public.support_member_session() and user_id=auth.uid()));
create policy message_staff_read on public.support_messages for select to authenticated using (public.is_support_view_staff());
create policy message_read_limit on public.support_messages as restrictive for select to authenticated using (
  (not is_internal or public.is_support_note_staff()) and (public.is_support_view_staff() or
    (public.support_member_session() and exists(select from public.support_conversations c where c.id=conversation_id and c.user_id=auth.uid()))));
-- Retain just the columns used by the existing invoker. No UPDATE privilege is added.
do $$
declare t regclass; cols text;
begin
  foreach t in array array['public.support_messages'::regclass,'public.support_conversations'::regclass] loop
    select string_agg(quote_ident(attname),',') into cols from pg_attribute where attrelid=t and attnum>0 and not attisdropped;
    execute format('revoke insert,insert(%s) on %s from public,anon,authenticated',cols,t);
  end loop;
end $$;
grant insert(user_id,subject) on public.support_conversations to authenticated;
grant insert(conversation_id,sender_id,sender_role,body,is_internal,client_request_id) on public.support_messages to authenticated;
-- Staff initiation and replies use the existing server API. Only member submissions need direct insert.
create policy conversation_member_fields on public.support_conversations as restrictive for insert to authenticated
  with check (public.support_member_session() and user_id=auth.uid() and status='open' and assigned_to is null
    and priority='normal' and length(btrim(subject)) between 1 and 120);
create policy message_member_fields on public.support_messages as restrictive for insert to authenticated
  with check (public.support_member_session() and sender_id=auth.uid() and sender_role='member' and not is_internal
    and not read_by_support and length(btrim(body)) between 1 and 4000 and client_request_id is not null
    and exists(select from public.support_conversations c where c.id=conversation_id and c.user_id=auth.uid()
      and c.status not in ('closed','resolved','resolved_successfully')));
-- Receipts use the authenticated API. Check deployed invoker receipt RPC dependencies before approval.
create policy conversation_update_limit on public.support_conversations as restrictive for update to authenticated using(false) with check(false);
create policy message_update_limit on public.support_messages as restrictive for update to authenticated using(false) with check(false);
create policy conversation_delete_limit on public.support_conversations as restrictive for delete to authenticated using(false);
create policy message_delete_limit on public.support_messages as restrictive for delete to authenticated using(false);
revoke truncate,delete on public.support_conversations,public.support_messages from public,anon,authenticated;
commit;
