-- REVIEW ONLY. Coordinate with the installed submission, Gmail and outbox triggers.
-- Run in a disposable fixture. A successful HTTP status check alone cannot
-- serialize an insert against a concurrent role revocation or case closure.
begin;
create function public.guard_open_support_reply() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform from public.support_conversations c where c.id=new.conversation_id
    and c.status in ('open','pending_member','pending_support') for share;
  if not found then raise exception 'Case no longer accepts replies' using errcode='23514'; end if;
  perform from public.admin_roles r where r.user_id=new.sender_id
    and r.role in ('SUPER_ADMIN','ADMIN','SUPPORT') for share;
  if not found then raise insufficient_privilege; end if;
  return new;
end $$;
revoke all on function public.guard_open_support_reply() from public,anon,authenticated,service_role;
create trigger guard_open_support_reply after insert on public.support_messages
  for each row when (new.sender_role='support' and not new.is_internal)
  execute function public.guard_open_support_reply();
rollback;
