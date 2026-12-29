-- Coordinate with the portal rollout: old unversioned clients must refresh.
begin;
set local lock_timeout = '5s';
create or replace function public.route_support_case(
  p_ticket uuid, p_expected timestamptz, p_action text, p_agent uuid
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_support_reply_staff() is not true
    or p_action is null or p_action not in ('escalate','reassign')
    or (p_action = 'reassign' and public.can_edit_support_knowledge() is not true)
  then raise insufficient_privilege; end if;

  -- Serialize the version comparison, existing role checks, audit and write.
  perform from public.support_conversations
    where id=p_ticket and updated_at=p_expected and status not in ('closed','resolved')
    for update;
  if not found then return false; end if;
  if p_action='reassign' then
    perform public.reassign_support_case(p_ticket,p_agent);
  elsif not public.escalate_support_case(p_ticket) then
    return false;
  end if;
  update public.support_conversations
    set updated_at=greatest(clock_timestamp(),p_expected + interval '1 microsecond')
    where id=p_ticket;
  return true;
end $$;
revoke all on function public.route_support_case(uuid,timestamptz,text,uuid),
  public.escalate_support_case(uuid),public.reassign_support_case(uuid,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.route_support_case(uuid,timestamptz,text,uuid) to authenticated;
commit;
