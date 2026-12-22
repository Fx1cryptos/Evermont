-- Review only. Require a separate inspection of ALL message triggers, publication and consumers.
-- Never install beside the older unversioned service-only draft.
begin;
do $$
begin
  if to_regprocedure('public.add_internal_support_note(uuid,uuid,text)') is not null then
    raise exception 'Existing note writer requires explicit reconciliation';
  end if;
  -- Conservative gate: a trigger body may be safe but is not proof of a guarded trigger.
  if exists(select from pg_trigger where tgrelid='public.support_messages'::regclass and not tgisinternal
    and tgenabled<>'D' and tgtype & 4 = 4 and pg_get_triggerdef(oid) not like '%WHEN ((NOT new.is_internal)) EXECUTE FUNCTION %'
    and pg_get_triggerdef(oid) not like '% WHEN (((new.sender_role = ''member''::text) AND (NOT new.is_internal))) EXECUTE FUNCTION %') then
    raise exception 'Inspect and isolate message insert triggers before enabling notes';
  end if;
end $$;
create function public.add_internal_support_note(p_ticket uuid,p_request uuid,p_body text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); saved uuid;
begin
  if actor is null or not public.is_support_note_staff() then raise exception 'Staff required' using errcode='42501'; end if;
  if p_request is null or coalesce(length(btrim(p_body)),0) not between 1 and 4000 then raise exception 'Invalid note'; end if;
  perform 1 from public.support_conversations where id=p_ticket for key share;
  if not found then raise exception 'Case unavailable'; end if;
  insert into public.support_messages(id,conversation_id,sender_id,sender_role,is_internal,body,read_by_support,read_by_member)
    values(p_request,p_ticket,actor,'support',true,btrim(p_body),true,true)
    on conflict(id) do nothing returning id into saved;
  if saved is null then
    select id into strict saved from public.support_messages where id=p_request and conversation_id=p_ticket
      and is_internal and sender_role='support' and sender_id=actor and body=btrim(p_body);
  end if;
  return saved;
end $$;
revoke all on function public.add_internal_support_note(uuid,uuid,text) from public,anon,service_role,authenticated;
grant execute on function public.add_internal_support_note(uuid,uuid,text) to authenticated;
commit;
