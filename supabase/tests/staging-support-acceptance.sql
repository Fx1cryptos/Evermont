-- Read-only assertions for ONE dedicated synthetic staging case after the two-session exercise.
-- psql -X -v ON_ERROR_STOP=1 -v ticket=... -v member=... -v staff=... -f ...
-- New member case -> handoff -> staff takeover -> AI return. Exchange one public reply,
-- open both transcripts and add one staff note. Do not reuse an existing case.
begin read only;
select set_config('test.case_id', :'ticket', true) is not null,
       set_config('test.member_id', :'member', true) is not null,
       set_config('test.staff_id', :'staff', true) is not null;
do $$
declare
  ticket uuid := current_setting('test.case_id')::uuid;
  member_id uuid := current_setting('test.member_id')::uuid;
  staff_id uuid := current_setting('test.staff_id')::uuid;
begin
  if member_id=staff_id or not exists(select from public.support_conversations
      where id=ticket and user_id=member_id and status='open' and assigned_to is null
        and not human_requested and assistant_resumed) then
    raise exception 'Unexpected ownership or routing state';
  end if;
  if not (select count(*)=3 and
      array_agg(actor order by revision)=array[member_id,staff_id,staff_id] and
      array_agg(resulting_status order by revision)=array['pending_support','pending_support','open'] and
      bool_and(changed_at is not null and nullif(btrim(reason),'') is not null and stage='pending')
      from public.support_case_history where conversation_id=ticket) then
    raise exception 'Routing history incomplete';
  end if;
  if not (select count(*) filter(where sender_id=member_id and sender_role='member' and not is_internal and read_by_support)=1
      and count(*) filter(where sender_id=staff_id and not is_internal and read_by_member)=1
      and count(*) filter(where sender_id=staff_id and is_internal)=1
      and count(*) filter(where sender_id in (member_id,staff_id))=3
      from public.support_messages where conversation_id=ticket) then
    raise exception 'Check message persistence, duplicates and receipts';
  end if;
  if exists(select from public.support_notification_outbox o join public.support_messages m on m.id=o.message_id
            where m.conversation_id=ticket and m.is_internal) then
    raise exception 'Private note queued for notification';
  end if;
end $$;
rollback;
