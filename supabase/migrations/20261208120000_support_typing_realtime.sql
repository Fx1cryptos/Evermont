-- Private, ephemeral typing broadcasts are restricted to conversation owners
-- and authenticated support viewers. Payloads contain only a boolean typing flag.
-- Review after existing support RLS and realtime configuration; do not apply to
-- production until the separately authorized migration preflight is complete.

alter table realtime.messages enable row level security;

drop policy if exists support_typing_read on realtime.messages;
create policy support_typing_read on realtime.messages
for select to authenticated
using (
  realtime.topic() ~ '^support-typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  and realtime.messages.extension = 'broadcast'
  and realtime.messages.event = 'typing'
  and realtime.messages.payload = jsonb_build_object('typing', realtime.messages.payload->'typing')
  and jsonb_typeof(realtime.messages.payload->'typing') = 'boolean'
  and exists (
    select 1 from public.support_conversations c
    where c.id = substring(realtime.topic() from 16)::uuid
      and (c.user_id = (select auth.uid()) or (select public.is_support_view_staff()))
  )
);

-- A restrictive companion keeps any pre-existing permissive Realtime policy
-- from widening access to a support typing topic. Other application topics
-- continue to follow their existing policies.
drop policy if exists support_typing_read_boundary on realtime.messages;
create policy support_typing_read_boundary on realtime.messages as restrictive
for select to authenticated
using (
  realtime.topic() not like 'support-typing:%'
  or (
    realtime.topic() ~ '^support-typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and realtime.messages.extension = 'broadcast'
    and realtime.messages.event = 'typing'
    and realtime.messages.payload = jsonb_build_object('typing', realtime.messages.payload->'typing')
    and jsonb_typeof(realtime.messages.payload->'typing') = 'boolean'
    and exists (
      select 1 from public.support_conversations c
      where c.id = substring(realtime.topic() from 16)::uuid
        and (c.user_id = (select auth.uid()) or (select public.is_support_view_staff()))
    )
  )
);

drop policy if exists support_typing_send on realtime.messages;
create policy support_typing_send on realtime.messages
for insert to authenticated
with check (
  realtime.topic() ~ '^support-typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  and exists (
    select 1 from public.support_conversations c
    where c.id = substring(realtime.topic() from 16)::uuid
      and (c.user_id = (select auth.uid()) or (select public.is_support_view_staff()))
  )
  and realtime.messages.extension = 'broadcast'
  and realtime.messages.event = 'typing'
  and realtime.messages.payload = jsonb_build_object('typing', realtime.messages.payload->'typing')
  and jsonb_typeof(realtime.messages.payload->'typing') = 'boolean'
);

drop policy if exists support_typing_send_boundary on realtime.messages;
create policy support_typing_send_boundary on realtime.messages as restrictive
for insert to authenticated
with check (
  realtime.topic() not like 'support-typing:%'
  or (
    realtime.topic() ~ '^support-typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and exists (
      select 1 from public.support_conversations c
      where c.id = substring(realtime.topic() from 16)::uuid
        and (c.user_id = (select auth.uid()) or (select public.is_support_view_staff()))
    )
    and realtime.messages.extension = 'broadcast'
    and realtime.messages.event = 'typing'
    and realtime.messages.payload = jsonb_build_object('typing', realtime.messages.payload->'typing')
    and jsonb_typeof(realtime.messages.payload->'typing') = 'boolean'
  )
);
