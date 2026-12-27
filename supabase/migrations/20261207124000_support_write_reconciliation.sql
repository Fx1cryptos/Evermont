-- Forward reconciliation. Requires the verified Gmail, idempotent submission,
-- staff-role, RLS and outbox definitions. Never replay the migration ledger.
begin;
set local lock_timeout = '5s';

do $$
begin
  if exists (select from pg_class where oid in ('public.support_conversations'::regclass,
      'public.support_messages'::regclass) and not relrowsecurity)
    or has_table_privilege('authenticated','public.support_messages','INSERT')
    or has_table_privilege('authenticated','public.support_conversations','INSERT')
    or has_any_column_privilege('anon','public.support_conversations','INSERT')
    or has_any_column_privilege('anon','public.support_messages','INSERT')
    or not exists (select from pg_policies where schemaname='public' and tablename='support_messages'
      and policyname='support_open_member_posts' and permissive='RESTRICTIVE' and cmd='INSERT')
    or not exists (select from pg_policies where schemaname='public' and tablename='support_messages'
      and policyname='support_messages_member_insert' and cmd='INSERT')
    or not exists (select from pg_policies where schemaname='public' and tablename='support_conversations'
      and policyname='support_conversations_member_insert' and cmd='INSERT') then
    raise exception 'Unexpected support grants or RLS; compare installed definitions before proceeding';
  end if;
end $$;
grant insert(user_id,subject) on public.support_conversations to authenticated;
grant insert(conversation_id,sender_id,sender_role,body,is_internal,client_request_id)
  on public.support_messages to authenticated;

-- Both transcript pagination and latest-visible-message lookup have this prefix.
create index if not exists support_messages_chronological
  on public.support_messages(conversation_id,created_at,id);

-- Only the server may supply an actor, after verifying the bearer with Supabase Auth.
-- Recheck the staff role at write time. No browser UPDATE privilege is necessary.
create function public.mark_staff_support_read(p_actor uuid,p_ticket uuid,p_messages uuid[])
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
  if not exists(select from public.admin_roles where user_id=p_actor and role in ('SUPER_ADMIN','ADMIN','SUPPORT'))
    then raise insufficient_privilege; end if;
  if p_ticket is null or coalesce(cardinality(p_messages),0) not between 1 and 100
     or array_position(p_messages,null::uuid) is not null then raise invalid_parameter_value; end if;
  update public.support_messages set read_by_support=true where conversation_id=p_ticket
    and id=any(p_messages) and sender_role='member' and not is_internal and not read_by_support;
  get diagnostics n=row_count;
  return n;
end $$;
revoke all on function public.mark_staff_support_read(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.mark_staff_support_read(uuid,uuid,uuid[]) to service_role;

-- Restore the November Gmail enqueue contract. A queue write failure aborts
-- submission; provider delivery is separate and retries the same committed job.
create or replace function public.enqueue_support_message_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_conversations
  set last_message_at = new.created_at,
      updated_at = new.created_at
  where id = new.conversation_id;

  if new.is_internal = false and new.source <> 'gmail' then
    if lower(new.sender_role) = 'member' then
      insert into public.support_notification_outbox (
        conversation_id, message_id, event_type, dedupe_key, payload
      ) values (
        new.conversation_id, new.id, 'support_message',
        'support-message:' || new.id::text, '{}'::jsonb
      ) on conflict (dedupe_key) do nothing;
    elsif lower(new.sender_role) = 'support' then
      insert into public.support_notification_outbox (
        conversation_id, message_id, event_type, dedupe_key, payload
      ) values (
        new.conversation_id, new.id, 'support_reply',
        'support-reply:' || new.id::text, '{}'::jsonb
      ) on conflict (dedupe_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.enqueue_support_message_notification() from public, anon, authenticated;

drop trigger if exists enqueue_support_message_notification on public.support_messages;
create trigger enqueue_support_message_notification
after insert on public.support_messages
for each row execute function public.enqueue_support_message_notification();
commit;
