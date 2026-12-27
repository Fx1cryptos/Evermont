begin;
create table public.support_staff_events(
 id uuid primary key default gen_random_uuid(), ticket uuid not null references public.support_conversations(id) on delete cascade,
 kind text not null, priority text not null, created_at timestamptz not null default now()
);
create index support_events_recent on public.support_staff_events(created_at desc,id);
create table public.support_staff_receipts(event_id uuid references public.support_staff_events(id) on delete cascade,
 staff_id uuid not null default auth.uid(), primary key(event_id,staff_id));
alter table public.support_staff_events enable row level security;
alter table public.support_staff_receipts enable row level security;
revoke all on public.support_staff_events,public.support_staff_receipts from public,anon,authenticated;
grant select on public.support_staff_events,public.support_staff_receipts to authenticated;
grant insert(event_id) on public.support_staff_receipts to authenticated;
create policy staff_event_read on public.support_staff_events for select to authenticated using(public.is_support_view_staff());
create policy staff_receipt_read on public.support_staff_receipts for select to authenticated using(public.is_support_view_staff() and staff_id=auth.uid());
create policy staff_receipt_write on public.support_staff_receipts for insert to authenticated with check(public.is_support_view_staff() and staff_id=auth.uid());
create function public.record_support_event() returns trigger language plpgsql security definer set search_path='' as $$
declare k text; t uuid;
begin
 if tg_table_name='support_messages' then
  if new.sender_role<>'member' or new.is_internal then return new; end if;
  k:='Member message';t:=new.conversation_id;
 elsif tg_table_name='support_notification_outbox' then
  if new.event_type<>'support_staff_alert' then return new; end if;
  k:=new.payload->>'alert';t:=new.conversation_id;
  if k is null then return new; end if;
 elsif tg_op='INSERT' then k:='New conversation';t:=new.id;
 elsif old.status in ('closed','resolved') and new.status not in ('closed','resolved') then k:='Reopened';t:=new.id;
 else return new;end if;
 insert into public.support_staff_events(ticket,kind,priority) select id,k,priority from public.support_conversations where id=t;
 return new;
end $$;
revoke all on function public.record_support_event() from public,anon,authenticated;
create trigger staff_event_message after insert on public.support_messages for each row execute function public.record_support_event();
create trigger staff_event_ticket after insert or update of status on public.support_conversations for each row execute function public.record_support_event();
create trigger staff_event_alert after insert on public.support_notification_outbox for each row execute function public.record_support_event();
alter publication supabase_realtime add table public.support_staff_events;

create function public.reassign_support_case(p_ticket uuid,p_agent uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.can_edit_support_knowledge() then raise insufficient_privilege;end if;
 if p_agent is not null and not exists(select from public.admin_roles where user_id=p_agent and role in ('SUPER_ADMIN','ADMIN','SUPPORT')) then raise exception 'Choose an authorized support agent';end if;
 update public.support_conversations set assigned_to=p_agent,human_requested=true,assistant_resumed=false,status='pending_support'
 where id=p_ticket and status not in ('resolved','closed');
 if not found then raise exception 'Open conversation required';end if;
 insert into public.audit_logs(staff_id,action,resource_type,resource_id,details) values(auth.uid(),'reassign_support','support_conversations',p_ticket::text,jsonb_build_object('agent',p_agent));
end $$;
revoke all on function public.reassign_support_case(uuid,uuid) from public,anon;
grant execute on function public.reassign_support_case(uuid,uuid) to authenticated;
commit;
