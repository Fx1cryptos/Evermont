-- Optional bridge ONLY for the exact leased assistant implementation in
-- member_support.sql + support_knowledge.sql. Quiesce all traffic until the
-- boundaries and case-stage proposals are installed. No historical backfill.
begin;
set local search_path=pg_catalog;
set local lock_timeout='5s';
lock table public.support_conversations, public.support_messages in access exclusive mode;
do $preflight$
begin
  if to_regprocedure('public.record_support_turn(uuid,uuid,text)') is not null
    or to_regprocedure('public.claim_support_assistant(uuid,uuid,uuid)') is not null
    or to_regprocedure('public.complete_support_assistant(uuid,uuid,uuid,text)') is not null
    then raise exception 'Unexpected support routing version'; end if;
  if not exists(select from pg_proc where oid=to_regprocedure('public.on_human_support_reply()')
    and proowner=current_user::regrole and encode(sha256(convert_to(prosrc,'UTF8')),'hex')='f4cee22547702f07568bfd1d4bfdc91caa5e659b5ac8add79413c8ef7d04f05e')
    then raise exception 'Unreviewed owner or definition: on_human_support_reply'; end if;
  if not exists(select from pg_proc where oid=to_regprocedure('public.route_support_member_turn()')
    and proowner=current_user::regrole and encode(sha256(convert_to(prosrc,'UTF8')),'hex')='39568e1bd1e3b9044dbde93d599d8de7c1a763df588091fe13d286bf4e9ce0b5')
    then raise exception 'Unreviewed owner or definition: route_support_member_turn'; end if;
  if not exists(select from pg_proc where oid=to_regprocedure('public.claim_support_assistant(uuid,uuid,uuid,uuid)')
    and proowner=current_user::regrole and encode(sha256(convert_to(prosrc,'UTF8')),'hex')='09d1166988a6648fc2f5b5a953dbd6b6889f6ad9864cbfe5634d9eb092757cf2')
    then raise exception 'Unreviewed owner or definition: claim_support_assistant'; end if;
  if not exists(select from pg_proc where oid=to_regprocedure('public.complete_support_assistant(uuid,uuid,uuid,uuid,text)')
    and proowner=current_user::regrole and encode(sha256(convert_to(prosrc,'UTF8')),'hex')='1b4fe06ca972d04ce73d484743c6d5f66753ac981a4f7af6d99e2d8cbb350e24')
    then raise exception 'Unreviewed owner or definition: complete_support_assistant'; end if;

end $preflight$;

-- Only verified trigger functions and the leased service routines call this.
-- An assistant limit or empty completion is an automated action, never a user.
create function public.record_support_turn(ticket uuid, principal uuid, source text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare c public.support_conversations; prior text; next_stage text; target text; rev bigint;
begin
  select * into strict c from public.support_conversations where id=ticket for update;
  if c.status::text in ('closed','resolved','resolved_successfully') then raise exception 'Conversation is closed'; end if;
  if source='Staff reply' then
    if not exists(select from public.admin_roles where user_id=principal
        group by user_id having count(*)=1 and bool_and(role in ('ADMIN','SUPPORT','SUPER_ADMIN')))
      then raise exception 'Verified staff required'; end if;
    target:='pending_member';
  elsif source='Member turn' and principal=c.user_id then
    target:='pending_support';
  elsif source in ('Assistant limit','Assistant handoff') and principal is null then
    target:='pending_support';
  else raise exception 'Invalid support actor'; end if;
  if c.status=target and c.human_requested then return; end if;
  select stage into prior from public.support_case_history where revision=c.case_revision and conversation_id=ticket;
  prior:=coalesce(prior,c.status::text);
  next_stage:=case when prior in ('reviewing','undergoing_verification') then prior else 'pending' end;
  insert into public.support_case_history(conversation_id,actor,actor_kind,previous_stage,stage,
    previous_status,resulting_status,previous_assignee,resulting_assignee,previous_human,resulting_human,
    previous_resumed,resulting_resumed,reason)
  values(ticket,principal,case when principal is null then 'assistant' else 'user' end,prior,next_stage,
    c.status,target,c.assigned_to,c.assigned_to,c.human_requested,true,c.assistant_resumed,c.assistant_resumed,source)
    returning revision into rev;
  update public.support_conversations set human_requested=true,status=target,case_revision=rev,
    updated_at=clock_timestamp() where id=ticket;
end $$;
revoke all on function public.record_support_turn(uuid,uuid,text) from public,anon,authenticated,service_role;

create or replace function public.on_human_support_reply() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.sender_role='support' and not new.is_internal then
    perform public.record_support_turn(new.conversation_id,new.sender_id,'Staff reply');
  end if;
  return new;
end; $$;
revoke all on function public.on_human_support_reply() from public,anon,authenticated,service_role;

create or replace function public.route_support_member_turn() returns trigger language plpgsql security definer set search_path='' as $$
declare ticket public.support_conversations%rowtype;
begin
 select * into strict ticket from public.support_conversations where id=new.conversation_id for update;
 if ticket.status::text in ('closed','resolved','resolved_successfully') then raise exception 'Conversation is closed'; end if;
 if not ticket.assistant_resumed and not ticket.human_requested and ticket.assigned_to is null
    and ticket.subject ~ '^(Account Access|Transactions|Cards|Beneficiaries|Statements|Account Activation|General Enquiry): ' then
   perform public.record_support_turn(ticket.id,new.sender_id,'Member turn');
 elsif ticket.human_requested or ticket.assigned_to is not null then
   perform public.record_support_turn(ticket.id,new.sender_id,'Member turn');
 end if;
 return new;
end; $$;
revoke all on function public.route_support_member_turn() from public,anon,authenticated,service_role;

create or replace function public.claim_support_assistant(p_ticket uuid,p_member uuid,p_message uuid,p_lease uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed bigint; turn public.support_messages%rowtype;
begin
 if p_lease is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_member::text,0));
 select handling_floor into changed from public.support_conversations where id=p_ticket and user_id=p_member
   and not human_requested and assigned_to is null and status::text not in ('closed','resolved','resolved_successfully') for update;
 if not found then return false; end if;
 select * into turn from public.support_messages where conversation_id=p_ticket and not is_internal
   order by turn_number desc nulls last limit 1;
 if turn.id is distinct from p_message or turn.sender_role <> 'member' or turn.sender_id is distinct from p_member
   or coalesce(turn.turn_number,0) <= changed or turn.assistant_claimed_at > clock_timestamp()-interval '1 minute' then return false; end if;
 if turn.assistant_attempts >= 3 or
    (select count(*) from public.support_messages where sender_id=p_member and assistant_claimed_at>now()-interval '1 hour')>=12 then
   perform public.record_support_turn(p_ticket,null,'Assistant limit');
   return false;
 end if;
 update public.support_messages set assistant_claimed_at=clock_timestamp(),assistant_attempts=assistant_attempts+1,
   assistant_lease=p_lease where id=p_message;
 return true;
end; $$;
revoke all on function public.claim_support_assistant(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.claim_support_assistant(uuid,uuid,uuid,uuid) to service_role;

create or replace function public.complete_support_assistant(p_ticket uuid,p_member uuid,p_message uuid,p_lease uuid,p_body text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed bigint; turn public.support_messages%rowtype;
begin
 select handling_floor into changed from public.support_conversations where id=p_ticket and user_id=p_member
   and not human_requested and assigned_to is null and status::text not in ('closed','resolved','resolved_successfully') for update;
 if not found then return false; end if;
 select * into turn from public.support_messages where conversation_id=p_ticket and not is_internal
   order by turn_number desc nulls last limit 1;
 if turn.id is distinct from p_message or turn.sender_role <> 'member' or turn.sender_id is distinct from p_member
   or p_lease is null or turn.assistant_lease is distinct from p_lease or coalesce(turn.turn_number,0) <= changed
   or turn.assistant_claimed_at <= clock_timestamp()-interval '1 minute' then return false; end if;
 if p_body is null then
   perform public.record_support_turn(p_ticket,null,'Assistant handoff');
   return true;
 end if;
 insert into public.support_messages(conversation_id,sender_role,body,is_internal,read_by_support,read_by_member,assistant_reply_to)
   values(p_ticket,'system','EVERMONT AI Support: '||p_body,false,true,false,p_message)
   on conflict(assistant_reply_to) where assistant_reply_to is not null do nothing;
 return found;
end; $$;
revoke all on function public.complete_support_assistant(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.complete_support_assistant(uuid,uuid,uuid,uuid,text) to service_role;
commit;
