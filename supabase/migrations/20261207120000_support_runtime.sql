-- Requires the existing support tables, staff permission and Gmail migrations, and Supabase Realtime publication.
-- One transaction: never expose the intermediate, unfenced assistant RPCs.
begin;
-- member_support
-- Review on the staging schema before applying. No changes to financial records.

alter table public.support_conversations add column if not exists human_requested boolean not null default false;
alter table public.support_messages add column if not exists assistant_reply_to uuid references public.support_messages(id);
alter table public.support_messages add column if not exists assistant_claimed_at timestamptz;
create unique index if not exists support_assistant_one_reply on public.support_messages(assistant_reply_to) where assistant_reply_to is not null;

-- One provider call per saved message, bounded per member. Browser inserts have column-only grants.
create or replace function public.claim_support_assistant(p_ticket uuid,p_member uuid,p_message uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_member::text,0));
  if (select count(*) from public.support_messages where sender_id=p_member and assistant_claimed_at > now()-interval '1 hour') >= 12 then return false; end if;
  update public.support_messages m set assistant_claimed_at=now() where m.id=p_message and m.sender_id=p_member
    and m.conversation_id=p_ticket and m.sender_role='member' and not m.is_internal and m.assistant_claimed_at is null
    and exists(select 1 from public.support_conversations where id=p_ticket and user_id=p_member and not human_requested and assigned_to is null and status not in ('closed','resolved'));
  return found;
end; $$;
revoke all on function public.claim_support_assistant(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_support_assistant(uuid,uuid,uuid) to service_role;

-- Service-only completion. Serialize with handoff/closure and recheck the member and source.
create or replace function public.complete_support_assistant(p_ticket uuid,p_member uuid,p_message uuid,p_body text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.support_conversations where id=p_ticket and user_id=p_member
    and not human_requested and assigned_to is null and status not in ('closed','resolved') for update;
  if not found then return false; end if;
  if not exists(select 1 from public.support_messages where id=p_message and conversation_id=p_ticket
     and sender_id=p_member and sender_role='member' and not is_internal and assistant_claimed_at is not null) then return false; end if;
  insert into public.support_messages(conversation_id,sender_role,body,is_internal,read_by_support,read_by_member,assistant_reply_to)
    values(p_ticket,'system','EVERMONT AI Support: ' || p_body,false,true,false,p_message)
    on conflict (assistant_reply_to) where assistant_reply_to is not null do nothing;
  return found;
end; $$;
revoke all on function public.complete_support_assistant(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.complete_support_assistant(uuid,uuid,uuid,text) to service_role;

-- Member chat reads use the member's JWT. Staff dashboards use the server role after authorization.
alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;
drop policy if exists support_owner_boundary on public.support_conversations;
create policy support_owner_boundary on public.support_conversations as restrictive for select to authenticated
using (user_id=(select auth.uid()));
drop policy if exists support_visible_messages on public.support_messages;
create policy support_visible_messages on public.support_messages as restrictive for select to authenticated
using (not is_internal and exists(select 1 from public.support_conversations c where c.id=conversation_id and c.user_id=(select auth.uid())));
revoke update,delete on public.support_messages, public.support_conversations from public,anon,authenticated;

-- This endpoint becomes available only together with the internal-note read boundary.
create or replace function public.add_internal_support_note(p_ticket uuid,p_staff uuid,p_body text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if not exists(select 1 from public.admin_roles where user_id=p_staff and role in ('ADMIN','SUPER_ADMIN','SUPPORT')) then
    raise exception 'Staff permission required';
  end if;
  insert into public.support_messages(conversation_id,sender_id,sender_role,is_internal,body,read_by_support)
    values(p_ticket,p_staff,'support',true,p_body,true) returning id into v_id;
  return v_id;
end; $$;
revoke all on function public.add_internal_support_note(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.add_internal_support_note(uuid,uuid,text) to service_role;

-- When a verified staff reply arrives (portal or Gmail), keep the ticket with humans.
create or replace function public.on_human_support_reply() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.sender_role='support' and not new.is_internal then
    update public.support_conversations set human_requested=true,
      status=case when status in ('closed','resolved') then status else 'pending_member' end where id=new.conversation_id;
  end if;
  return new;
end; $$;
drop trigger if exists on_human_support_reply on public.support_messages;
create trigger on_human_support_reply after insert on public.support_messages for each row execute function public.on_human_support_reply();

-- Reject replies to closed tickets even if a client calls PostgREST directly.
drop policy if exists support_open_member_posts on public.support_messages;
create policy support_open_member_posts on public.support_messages as restrictive for insert to authenticated
with check (exists (select 1 from public.support_conversations c where c.id=conversation_id and c.user_id=(select auth.uid()) and c.status not in ('resolved','closed')));
-- Serialize submissions per authenticated member; service/staff delivery is unaffected.
create or replace function public.limit_member_chat_writes() returns trigger
language plpgsql security invoker set search_path='' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then return new; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 19));
  if tg_table_name='support_messages' then
    if length(trim(new.body)) not between 1 and 4000 or
      (select count(*) from public.support_messages where sender_id=owner_id and created_at>now()-interval '1 minute')>=12
      then raise exception 'Message limit reached or invalid message'; end if;
  else
    if length(trim(new.subject)) not between 1 and 160 or
      (select count(*) from public.support_conversations where user_id=owner_id and created_at>now()-interval '1 hour')>=15
      then raise exception 'Conversation limit reached or invalid subject'; end if;
  end if;
  return new;
end; $$;
drop trigger if exists limit_member_chat_messages on public.support_messages;
create trigger limit_member_chat_messages before insert on public.support_messages for each row execute function public.limit_member_chat_writes();
drop trigger if exists limit_member_chat_tickets on public.support_conversations;
create trigger limit_member_chat_tickets before insert on public.support_conversations for each row execute function public.limit_member_chat_writes();

-- support_message_submission
-- Review on staging first. No existing financial or support rows are rewritten.

alter table public.support_messages add column if not exists client_request_id uuid;
create unique index if not exists support_member_request_once
  on public.support_messages(sender_id, client_request_id) where client_request_id is not null;
-- Supports both per-conversation unread counts and the staff dashboard total.
create index if not exists support_unread_member_by_ticket
  on public.support_messages(conversation_id)
  where sender_role = 'member' and read_by_support = false and is_internal = false;
grant insert(client_request_id) on public.support_messages to authenticated;

create or replace function public.submit_member_support_message(
  p_request uuid, p_ticket uuid, p_subject text, p_body text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  ticket_id uuid := p_ticket;
  previous record;
begin
  if owner_id is null or p_request is null or coalesce(length(trim(p_body)),0) not between 1 and 4000
    or (ticket_id is null and coalesce(length(trim(p_subject)),0) not between 1 and 120)
  then raise exception 'Invalid support submission'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || p_request::text, 0));
  select m.conversation_id,m.body,c.subject into previous
    from public.support_messages m join public.support_conversations c on c.id=m.conversation_id
    where m.sender_id=owner_id and m.client_request_id::text=p_request::text and c.user_id=owner_id;
  if found then
    if previous.body <> trim(p_body) or (ticket_id is not null and ticket_id <> previous.conversation_id)
      or (ticket_id is null and previous.subject <> trim(p_subject))
    then raise exception 'Support request identifier already used'; end if;
    return previous.conversation_id;
  end if;
  if ticket_id is null then
    insert into public.support_conversations(user_id,subject) values(owner_id,trim(p_subject)) returning id into ticket_id;
  elsif not exists(select 1 from public.support_conversations where id=ticket_id and user_id=owner_id and status not in ('resolved','closed')) then
    raise exception 'Support conversation unavailable';
  end if;
  insert into public.support_messages(conversation_id,sender_id,sender_role,body,is_internal,client_request_id)
    values(ticket_id,owner_id,'member',trim(p_body),false,p_request);
  return ticket_id;
end;
$$;
revoke all on function public.submit_member_support_message(uuid,uuid,text,text) from public,anon;
grant execute on function public.submit_member_support_message(uuid,uuid,text,text) to authenticated;

-- support_knowledge
-- Review on isolated staging after member_support.sql and the reply permissions migration.

alter table public.support_conversations add column if not exists assistant_resumed boolean not null default false;
-- The staff API writes using its separately authorized server role. Restrict direct
-- client INSERT columns so a caller cannot pre-set AI ownership or delivery fields.
revoke insert on public.support_conversations,public.support_messages from public,anon,authenticated;
grant insert(user_id,subject) on public.support_conversations to authenticated;
grant insert(conversation_id,sender_id,sender_role,body,is_internal,client_request_id) on public.support_messages to authenticated;
drop policy if exists support_conversations_staff_all on public.support_conversations;
create or replace function public.can_edit_support_knowledge() returns boolean language sql stable
 security definer set search_path='' as $$
 select exists(select 1 from public.admin_roles where user_id=(select auth.uid()) and role in ('ADMIN','SUPER_ADMIN'));
$$;
revoke all on function public.can_edit_support_knowledge() from public,anon;
grant execute on function public.can_edit_support_knowledge() to authenticated;
drop policy if exists support_notes_writer_visibility on public.support_messages;
create policy support_notes_writer_visibility on public.support_messages as restrictive for select to authenticated
 using (not is_internal or public.is_support_reply_staff());
create table if not exists public.support_knowledge_articles (
 topic text primary key check (topic ~ '^[a-z][a-z0-9_-]{0,39}$' and topic <> 'human'),
 keywords text not null check(length(trim(keywords)) between 1 and 500),
 answer text not null check(length(trim(answer)) between 1 and 1800),
 published boolean not null default false
);
alter table public.support_knowledge_articles enable row level security;
revoke all on public.support_knowledge_articles from public,anon,authenticated;
grant select,insert,update on public.support_knowledge_articles to authenticated;
grant select on public.support_knowledge_articles to service_role;
drop policy if exists support_knowledge_admin on public.support_knowledge_articles;
create policy support_knowledge_admin on public.support_knowledge_articles to authenticated
 using(public.can_edit_support_knowledge())
 with check(public.can_edit_support_knowledge());
insert into public.support_knowledge_articles(topic,keywords,answer,published) values
 ('activation','activation,activate','Open Activation to review your verification status and requirements.',true),
 ('security','security,profile','Open Profile & Security to manage sign-in settings. Never share a password or sign-in code in chat.',true),
 ('login','login,sign in,password reset','Use Member Sign In. Choose Forgot Password if you need a recovery link.',true),
 ('beneficiaries','beneficiar,recipient','Open Beneficiaries to view recipients linked to your membership.',true),
 ('transactions','transaction,history','Open Transaction History to review activity on your own accounts.',true),
 ('cards','card','Open Cards for available card services. Contact human support for a card issue.',true),
 ('statements','statement','Open Statements to view available documents.',true),
 ('transfers','transfer,payment','Open Transfers & Payments for available options. Contact human support to investigate a specific payment.',true),
 ('ticket_status','ticket status,complaint status','You can follow this ticket in Help & Support.',true),
 ('company','evermont,contact','EVERMONT Credit Union provides member support through Help & Support in the member portal.',true)
 on conflict(topic) do nothing;
-- Number new turns while holding the ticket lock. Old messages remain intact;
-- they are displayable, but cannot initiate an unfenced assistant job.
alter table public.support_conversations add column if not exists turn_counter bigint not null default 0,
  add column if not exists handling_floor bigint not null default 0;
alter table public.support_messages add column if not exists turn_number bigint;
create unique index if not exists support_message_turn on public.support_messages(conversation_id,turn_number);
create or replace function public.number_support_turn() returns trigger language plpgsql
security definer set search_path='' as $$
begin
 update public.support_conversations set turn_counter=turn_counter+1 where id=new.conversation_id
   returning turn_counter into strict new.turn_number;
 return new;
end; $$;
revoke all on function public.number_support_turn() from public,anon,authenticated;
drop trigger if exists zz_number_support_turn on public.support_messages;
create trigger zz_number_support_turn before insert on public.support_messages for each row
 execute function public.number_support_turn();
-- One job per committed false -> true transition. Repeating the UPDATE does
-- not fire the trigger; a later legitimate handoff of the same turn is a new event.
-- Gmail retries keep the original outbox id, independent of later transitions.
create or replace function public.notify_support_handoff() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 insert into public.support_notification_outbox(conversation_id,message_id,event_type,dedupe_key,payload)
 select new.id,m.id,'support_message','handoff:'||gen_random_uuid(),jsonb_build_object('handoff',true)
 from public.support_messages m where m.conversation_id=new.id and m.sender_role='member' and not m.is_internal
 order by m.turn_number desc nulls last,m.created_at desc,m.id desc limit 1 on conflict(dedupe_key) do nothing;
 return new;
end; $$;
drop trigger if exists support_handoff_notification on public.support_conversations;
create trigger support_handoff_notification after update of human_requested on public.support_conversations
 for each row when (new.human_requested and not old.human_requested and new.status='pending_support')
 execute function public.notify_support_handoff();
-- Keep the conversation INSERT open for its original RLS check. Its first member
-- turn routes the complaint in the atomic submit transaction below.
drop trigger if exists initialize_support_handling on public.support_conversations;
drop function if exists public.initialize_support_handling();
-- A late Gemini response cannot follow a newer turn, a handoff, or a resume.
alter table public.support_conversations add column if not exists handling_changed_at timestamptz;
create or replace function public.track_support_handling_change() returns trigger language plpgsql
 security invoker set search_path='' as $$
begin new.handling_floor=new.turn_counter; new.handling_changed_at=clock_timestamp(); return new; end; $$;
drop trigger if exists track_support_handling_change on public.support_conversations;
create trigger track_support_handling_change before update on public.support_conversations for each row
 when(old.assistant_resumed is distinct from new.assistant_resumed or old.human_requested is distinct from new.human_requested or old.assigned_to is distinct from new.assigned_to
      or (old.status in ('resolved','closed')) is distinct from (new.status in ('resolved','closed')))
 execute function public.track_support_handling_change();
-- Even a repeated explicit "return to AI" invalidates work started before that decision.
drop trigger if exists explicit_support_handling_decision on public.support_conversations;
create trigger explicit_support_handling_decision before update of assistant_resumed on public.support_conversations
 for each row execute function public.track_support_handling_change();
-- Retire unfenced entry points in the same transaction as installing their replacements.
drop function if exists public.claim_support_assistant(uuid,uuid,uuid);
drop function if exists public.complete_support_assistant(uuid,uuid,uuid,text);
alter table public.support_messages add column if not exists assistant_lease uuid,
 add column if not exists assistant_attempts smallint not null default 0;

create or replace function public.claim_support_assistant(p_ticket uuid,p_member uuid,p_message uuid,p_lease uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare changed bigint; turn public.support_messages%rowtype;
begin
 if p_lease is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_member::text,0));
 select handling_floor into changed from public.support_conversations where id=p_ticket and user_id=p_member
   and not human_requested and assigned_to is null and status not in ('closed','resolved') for update;
 if not found then return false; end if;
 select * into turn from public.support_messages where conversation_id=p_ticket and not is_internal
   order by turn_number desc nulls last limit 1;
 if turn.id is distinct from p_message or turn.sender_role <> 'member' or turn.sender_id is distinct from p_member
   or coalesce(turn.turn_number,0) <= changed or turn.assistant_claimed_at > clock_timestamp()-interval '1 minute' then return false; end if;
 if turn.assistant_attempts >= 3 or
    (select count(*) from public.support_messages where sender_id=p_member and assistant_claimed_at>now()-interval '1 hour')>=12 then
   update public.support_conversations set human_requested=true,status='pending_support' where id=p_ticket;
   return false;
 end if;
 update public.support_messages set assistant_claimed_at=clock_timestamp(),assistant_attempts=assistant_attempts+1,
   assistant_lease=p_lease where id=p_message;
 return true;
end; $$;

-- A NULL body means hand off. Both outcomes use the same lock and lease fence.
create or replace function public.complete_support_assistant(p_ticket uuid,p_member uuid,p_message uuid,p_lease uuid,p_body text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare changed bigint; turn public.support_messages%rowtype;
begin
 select handling_floor into changed from public.support_conversations where id=p_ticket and user_id=p_member
   and not human_requested and assigned_to is null and status not in ('closed','resolved') for update;
 if not found then return false; end if;
 select * into turn from public.support_messages where conversation_id=p_ticket and not is_internal
   order by turn_number desc nulls last limit 1;
 if turn.id is distinct from p_message or turn.sender_role <> 'member' or turn.sender_id is distinct from p_member
   or p_lease is null or turn.assistant_lease is distinct from p_lease or coalesce(turn.turn_number,0) <= changed
   or turn.assistant_claimed_at <= clock_timestamp()-interval '1 minute' then return false; end if;
 if p_body is null then
   update public.support_conversations set human_requested=true,status='pending_support' where id=p_ticket;
   return true;
 end if;
 insert into public.support_messages(conversation_id,sender_role,body,is_internal,read_by_support,read_by_member,assistant_reply_to)
   values(p_ticket,'system','EVERMONT AI Support: '||p_body,false,true,false,p_message)
   on conflict(assistant_reply_to) where assistant_reply_to is not null do nothing;
 return found;
end; $$;
-- Recover interrupted work even if its Gmail notification has already been sent.
create or replace function public.expired_support_turns() returns table(ticket uuid,member uuid,message uuid)
language sql stable security invoker set search_path='' as $$
 select c.id,c.user_id,m.id from public.support_messages m join public.support_conversations c on c.id=m.conversation_id
 where m.assistant_claimed_at <= now()-interval '1 minute' and m.sender_role='member' and not m.is_internal
 and m.sender_id=c.user_id and m.turn_number>c.handling_floor
 and not c.human_requested and c.assigned_to is null and c.status not in ('resolved','closed')
 and not exists(select from public.support_messages n where n.conversation_id=c.id and not n.is_internal
 and n.turn_number>m.turn_number)
 order by m.assistant_claimed_at limit 10;
$$;
revoke all on function public.claim_support_assistant(uuid,uuid,uuid,uuid),public.complete_support_assistant(uuid,uuid,uuid,uuid,text),public.expired_support_turns() from public,anon,authenticated;
grant execute on function public.claim_support_assistant(uuid,uuid,uuid,uuid),public.complete_support_assistant(uuid,uuid,uuid,uuid,text),public.expired_support_turns() to service_role;
-- Serialize member follow-ups with closure and handoff; mirrors the existing outbox
-- trigger's trusted write boundary. No member UPDATE grant is needed.
create or replace function public.route_support_member_turn() returns trigger language plpgsql security definer set search_path='' as $$
declare ticket public.support_conversations%rowtype;
begin
 select * into strict ticket from public.support_conversations where id=new.conversation_id for update;
 if ticket.status in ('closed','resolved') then raise exception 'Conversation is closed'; end if;
 if not ticket.assistant_resumed and not ticket.human_requested and ticket.assigned_to is null
    and ticket.subject ~ '^(Account Access|Transactions|Cards|Beneficiaries|Statements|Account Activation|General Enquiry): ' then
   update public.support_conversations set human_requested=true,status='pending_support' where id=ticket.id;
 elsif ticket.human_requested or ticket.assigned_to is not null then
   update public.support_conversations set status='pending_support' where id=ticket.id;
 end if;
 return new;
end; $$;
revoke all on function public.route_support_member_turn() from public,anon,authenticated;
drop trigger if exists route_support_member_turn on public.support_messages;
create trigger route_support_member_turn before insert on public.support_messages for each row
 when (new.sender_role='member' and not new.is_internal) execute function public.route_support_member_turn();
-- Serialize email ingestion with staff decisions. Late mail cannot reopen or
-- assume control of a ticket explicitly returned to AI or owned by another agent.
create or replace function public.guard_support_email_turn() returns trigger language plpgsql
 security invoker set search_path='' as $$
declare ticket public.support_conversations%rowtype;
begin
 select * into strict ticket from public.support_conversations where id=new.conversation_id for update;
 if ticket.status in ('resolved','closed') or
    (new.sender_role='support' and ((ticket.assistant_resumed and not ticket.human_requested)
      or (ticket.assigned_to is not null and ticket.assigned_to is distinct from new.sender_id))) then
   raise exception using errcode='PT409',message='Email turn no longer eligible';
 end if;
 return new;
end; $$;
drop trigger if exists guard_support_email_turn on public.support_messages;
create trigger guard_support_email_turn before insert on public.support_messages for each row
 when (new.source='gmail') execute function public.guard_support_email_turn();

-- support_staff_alerts
-- Review only. Requires member_support.sql. Verify that message_id accepts NULL,
-- event_type accepts support_staff_alert, and dedupe_key has a unique constraint.

create or replace function public.enqueue_support_staff_transition()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  handoff boolean := new.human_requested and new.status = 'pending_support';
  priority_alert boolean := new.priority in ('high','urgent');
begin
  if new.status in ('resolved','closed') then return new; end if;
  if tg_op = 'UPDATE' then
    handoff := handoff and not (old.human_requested and old.status = 'pending_support');
    priority_alert := priority_alert and new.priority is distinct from old.priority;
  end if;
  insert into public.support_notification_outbox(conversation_id,event_type,dedupe_key,payload)
    select new.id,'support_staff_alert',
      'staff:' || new.id::text || ':' || alert || ':' || txid_current()::text,
      jsonb_build_object('alert',alert)
    from (values ('handoff',handoff), ('high_priority',priority_alert)) events(alert,eligible)
    where eligible on conflict (dedupe_key) do nothing;
  return new;
end; $$;
revoke all on function public.enqueue_support_staff_transition() from public,anon,authenticated;
drop trigger if exists enqueue_support_staff_transition on public.support_conversations;
create trigger enqueue_support_staff_transition after insert or update of human_requested,status,priority
  on public.support_conversations for each row execute function public.enqueue_support_staff_transition();

create or replace function public.enqueue_terminal_support_failure()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.support_notification_outbox(conversation_id,event_type,dedupe_key,payload)
    values(new.conversation_id,'support_staff_alert','delivery-failure:' || new.id::text,
      jsonb_build_object('alert','delivery_failure'))
    on conflict (dedupe_key) do nothing;
  return new;
end; $$;
revoke all on function public.enqueue_terminal_support_failure() from public,anon,authenticated;
drop trigger if exists enqueue_terminal_support_failure on public.support_notification_outbox;
create trigger enqueue_terminal_support_failure after update of status on public.support_notification_outbox
  for each row when (new.status='failed' and new.attempt_count >= 6 and new.conversation_id is not null
    and new.payload->>'alert' is distinct from 'delivery_failure')
  execute function public.enqueue_terminal_support_failure();

-- An overdue episode begins at the latest member message needing staff attention.
create or replace function public.enqueue_overdue_support_alerts(p_hours integer)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if p_hours is null or p_hours <= 0 then raise exception 'Invalid overdue threshold'; end if;
  insert into public.support_notification_outbox(conversation_id,event_type,dedupe_key,payload)
    select c.id,'support_staff_alert','overdue:' || m.id::text,jsonb_build_object('alert','overdue')
    from public.support_conversations c
    join lateral (select id,created_at,sender_role from public.support_messages
      where conversation_id=c.id and not is_internal and sender_role in ('member','support')
      order by created_at desc,id desc limit 1) m on m.sender_role='member'
    where c.status in ('open','pending_support') and (c.human_requested or c.assigned_to is not null)
      and m.created_at <= now()-make_interval(hours=>p_hours)
      and not exists(select 1 from public.support_notification_outbox o where o.dedupe_key='overdue:' || m.id::text)
    order by m.created_at,c.id limit 50 on conflict (dedupe_key) do nothing;
end; $$;
revoke all on function public.enqueue_overdue_support_alerts(integer) from public,anon,authenticated;
grant execute on function public.enqueue_overdue_support_alerts(integer) to service_role;

-- support_worker_health
-- Review only. Apply to the approved staging project before enabling --record-health.

create table if not exists public.support_worker_health (
  id uuid primary key,
  started_at timestamptz not null,
  finished_at timestamptz not null check (finished_at >= started_at),
  failed_checks text[] not null check (
    failed_checks <@ array['gemini','gmail','authentication','database','outbox','mailbox_sync']::text[]
    and array_position(failed_checks, null) is null
  ),
  healthy boolean generated always as (cardinality(failed_checks) = 0) stored
);
create index if not exists support_worker_health_recent on public.support_worker_health (finished_at desc);
create index if not exists support_worker_health_outcome on public.support_worker_health (healthy, finished_at desc);
alter table public.support_worker_health enable row level security;
revoke all on public.support_worker_health from public, anon, authenticated, service_role;
grant select, insert on public.support_worker_health to service_role;

-- support_gmail_reply_reconciliation
-- Optional staff reply importer only. Requires support_notification_outbox.
-- No message bodies, credentials, or member records are retained here.

create table if not exists public.support_pending_staff_replies (
  gmail_id text primary key, thread_id text not null,
  notice_id uuid not null references public.support_notification_outbox(id) on delete cascade
);
alter table public.support_pending_staff_replies enable row level security;
revoke all on public.support_pending_staff_replies from public,anon,authenticated;
grant select,insert,delete on public.support_pending_staff_replies to service_role;

-- support_realtime
-- Apply only after comparing deployed policies, grants and publication configuration
-- with member_support.sql, support_knowledge.sql and the staff permission migration.

-- ALTER deliberately fails if the required restrictive policies were never installed.
-- PostgreSQL cannot change a policy between permissive/restrictive with ALTER.
do $$
begin
  if (select count(*) from pg_policies where schemaname='public'
      and ((tablename='support_conversations' and policyname='support_owner_boundary')
        or (tablename='support_messages' and policyname='support_visible_messages'))
      and permissive='RESTRICTIVE' and cmd='SELECT' and roles='{authenticated}') <> 2
    or exists(select 1 from pg_class where oid in ('public.support_messages'::regclass,
      'public.support_conversations'::regclass) and not relrowsecurity)
    or has_any_column_privilege('anon','public.support_messages','select')
    or has_any_column_privilege('anon','public.support_conversations','select')
  then raise exception 'Review support RLS and anonymous grants before enabling realtime'; end if;
end $$;

alter policy support_owner_boundary on public.support_conversations using (
  user_id=(select auth.uid()) or (select public.is_support_view_staff())
);
drop policy if exists support_conversations_staff_view on public.support_conversations;
create policy support_conversations_staff_view on public.support_conversations
  for select to authenticated using ((select public.is_support_view_staff()));

-- Notes remain unreadable on the direct JWT path, even to staff; their separately
-- authorized API fetches them. Keep the explicit owner predicate inside EXISTS.
alter policy support_visible_messages on public.support_messages using (
  not is_internal and ((select public.is_support_view_staff()) or exists (
    select 1 from public.support_conversations c where c.id=conversation_id and c.user_id=(select auth.uid())
  ))
);

do $$
declare relation_name text;
begin
  foreach relation_name in array array['support_conversations','support_messages'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename=relation_name) then
      execute format('alter publication supabase_realtime add table public.%I', relation_name);
    end if;
  end loop;
end $$;
commit;
