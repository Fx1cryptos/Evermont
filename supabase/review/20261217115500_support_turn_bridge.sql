-- Optional bridge ONLY for the exact leased assistant implementation in
-- member_support.sql + support_knowledge.sql. Quiesce all traffic until the
-- boundaries and case-stage proposals are installed. No historical backfill.
begin;
set local search_path=pg_catalog;
set local lock_timeout='5s';
lock table public.support_conversations, public.support_messages in access exclusive mode;
do $preflight$
declare f record; leased boolean; col text;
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

  -- Require the exact legacy profile before elevating any invoker. The owner
  -- must run this review; alternate grants or overloads require reconciliation.
  if (select count(*) from pg_proc where pronamespace='public'::regnamespace
      and proname in ('record_support_turn','on_human_support_reply','route_support_member_turn',
        'claim_support_assistant','complete_support_assistant')) <> 4 then
    raise exception 'Unexpected support routine overloads';
  end if;
  for f in select * from pg_proc where pronamespace='public'::regnamespace
    and proname in ('on_human_support_reply','route_support_member_turn','claim_support_assistant','complete_support_assistant')
  loop
    leased := f.proname in ('claim_support_assistant','complete_support_assistant');
    if f.prokind<>'f' or f.prolang<>(select oid from pg_language where lanname='plpgsql')
      or f.prosecdef<>(f.proname='route_support_member_turn') or f.proconfig is distinct from array['search_path=""']
      or f.provolatile<>'v' or f.proparallel<>'u' or f.proisstrict or f.proleakproof or f.proretset
      or f.pronargdefaults<>0 or f.provariadic<>0 or f.proargmodes is not null
      or f.prorettype<>(case when leased then 'boolean'::regtype else 'trigger'::regtype end)
      or f.proargnames is distinct from (case when f.proname='claim_support_assistant'
        then array['p_ticket','p_member','p_message','p_lease']
        when leased then array['p_ticket','p_member','p_message','p_lease','p_body'] end)
      then raise exception 'Unexpected security or signature: %',f.proname; end if;
    -- Only the original invoker trigger uses the PostgreSQL default PUBLIC ACL.
    if exists(select from aclexplode(coalesce(f.proacl,acldefault('f',f.proowner))) a
        where a.grantor<>f.proowner or a.is_grantable or
          not (a.grantee=f.proowner or (leased and a.grantee='service_role'::regrole)
            or (f.proname='on_human_support_reply' and a.grantee=0)))
       or not has_function_privilege(f.proowner,f.oid,'EXECUTE')
       or (leased and not has_function_privilege('service_role',f.oid,'EXECUTE'))
       or (f.proname<>'on_human_support_reply' and
           (has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE')))
      then raise exception 'Unexpected routing ACL: %',f.proname; end if;
    if not leased and ((select count(*) from pg_trigger where tgfoid=f.oid)<>1 or not exists(
      select from pg_trigger where tgfoid=f.oid and tgrelid='public.support_messages'::regclass
        and tgname=f.proname and tgenabled='O' and not tgisinternal and tgnargs=0 and tgconstraint=0
        and ((f.proname='on_human_support_reply' and tgtype=5 and tgqual is null)
          or (f.proname='route_support_member_turn' and tgtype=7 and
            pg_get_triggerdef(oid) like '% WHEN (((new.sender_role = ''member''::text) AND (NOT new.is_internal))) EXECUTE FUNCTION %'))))
      then raise exception 'Unexpected trigger binding: %',f.proname; end if;
  end loop;
  -- The journal and case_revision are created together by the subsequent
  -- case-stage step. Never activate this bridge alone or over a partial install.
  if to_regclass('public.support_case_history') is not null or exists(
      select from pg_attribute where attrelid='public.support_conversations'::regclass
      and attname='case_revision' and not attisdropped) then
    raise exception 'Existing case journal requires a separate upgrade review';
  end if;
  for f in select * from (values
    ('admin_roles','uuid','user_id'),('admin_roles','text','role'),('profiles','uuid','id'),
    ('support_conversations','uuid','id user_id assigned_to'),
    ('support_conversations','text','subject status'),
    ('support_conversations','boolean','human_requested assistant_resumed'),
    ('support_conversations','bigint','handling_floor turn_counter'),
    ('support_conversations','timestamptz','updated_at handling_changed_at'),
    ('support_messages','uuid','id conversation_id sender_id assistant_lease assistant_reply_to'),
    ('support_messages','text','sender_role body'),
    ('support_messages','boolean','is_internal read_by_member read_by_support'),
    ('support_messages','bigint','turn_number'),
    ('support_messages','smallint','assistant_attempts'),
    ('support_messages','timestamptz','assistant_claimed_at created_at')
  ) as deps(rel,typ,cols) loop
    foreach col in array string_to_array(f.cols,' ') loop
      if not exists(select from pg_attribute where attrelid=to_regclass('public.'||f.rel)
          and attname=col and not attisdropped and atttypid=f.typ::regtype
          and (col not in ('handling_floor','turn_counter','assistant_attempts','human_requested','assistant_resumed','is_internal')
               or (attnotnull and atthasdef))) then
        raise exception 'Missing or incompatible routing dependency: %.%',f.rel,col;
      end if;
    end loop;
  end loop;
  for f in select * from (values
    ('support_message_turn','(conversation_id, turn_number)'),
    ('support_assistant_one_reply','(assistant_reply_to) WHERE (assistant_reply_to IS NOT NULL)'),
    ('support_member_request_once','(sender_id, client_request_id) WHERE (client_request_id IS NOT NULL)')
  ) as deps(idx,keys) loop
    if not exists(select from pg_index where indexrelid=to_regclass('public.'||f.idx)
       and indrelid='public.support_messages'::regclass and indisvalid and indisready and indisunique and indimmediate
       and pg_get_indexdef(indexrelid)='CREATE UNIQUE INDEX '||f.idx||' ON public.support_messages USING btree '||f.keys)
      then raise exception 'Missing or incompatible index: %',f.idx; end if;
  end loop;
  if not exists(select from pg_trigger where tgrelid='public.support_messages'::regclass
    and tgfoid=to_regprocedure('public.number_support_turn()') and tgname='zz_number_support_turn'
    and tgtype=7 and tgenabled='O') or not exists(select from pg_trigger
    where tgrelid='public.support_conversations'::regclass and tgname='track_support_handling_change'
    and tgfoid=to_regprocedure('public.track_support_handling_change()') and tgtype=19 and tgenabled='O')
    then raise exception 'Missing turn numbering or handling fence'; end if;
  if (select count(*) from pg_trigger where tgrelid='public.support_messages'::regclass
    and tgtype=7 and tgenabled='O' and tgqual is null and tgnargs=0 and tgconstraint=0 and
      ((tgname='zz_number_support_turn' and tgfoid=to_regprocedure('public.number_support_turn()'))
        or (tgname='limit_member_chat_messages' and tgfoid=to_regprocedure('public.limit_member_chat_writes()'))))<>2
    then raise exception 'Unexpected numbering or limiter trigger; reconcile before enabling notes'; end if;
end $preflight$;

-- Keep the same functions, timing and order. Private notes must not move
-- the public turn counter, route the ticket or consume a member turn.
create or replace trigger zz_number_support_turn before insert on public.support_messages
 for each row when (not new.is_internal) execute function public.number_support_turn();
create or replace trigger limit_member_chat_messages before insert on public.support_messages
 for each row when (not new.is_internal) execute function public.limit_member_chat_writes();
create or replace trigger on_human_support_reply after insert on public.support_messages
 for each row when (not new.is_internal) execute function public.on_human_support_reply();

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
 if new.sender_role is distinct from 'member' or new.is_internal is not false then return new; end if;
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
