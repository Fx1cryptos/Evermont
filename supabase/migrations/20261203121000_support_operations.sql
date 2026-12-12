begin;

-- Move only the observed failed attempt's next eligibility forward. The worker
-- still owns claims, reconciliation, sending and the retry ceiling.
create or replace function public.request_support_job_retry(p_job uuid, p_attempt integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists(select from public.admin_roles where user_id=actor
    and role in ('ADMIN','SUPER_ADMIN')) then raise insufficient_privilege; end if;
  update public.support_notification_outbox set available_at=now(),updated_at=now()
    where id=p_job and status='failed' and locked_at is null and sent_at is null
      and attempt_count=p_attempt and attempt_count between 1 and 5 and available_at>now();
  if not found then return false; end if;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details)
    values(actor,'request_retry','support_notification_outbox',p_job::text,jsonb_build_object('attempt',p_attempt));
  return true;
end $$;

create or replace function public.escalate_support_case(p_ticket uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not public.is_support_reply_staff() then raise insufficient_privilege; end if;
  update public.support_conversations set priority='urgent', status='pending_support',
    human_requested=true,assistant_resumed=false,assigned_to=coalesce(assigned_to,actor),updated_at=now()
    where id=p_ticket and status not in ('closed','resolved')
      and (priority is distinct from 'urgent' or status<>'pending_support' or not human_requested
           or assistant_resumed or assigned_to is null);
  if not found then return false; end if;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id)
    values(actor,'escalate_case','support_conversations',p_ticket::text);
  return true;
end $$;

revoke all on function public.request_support_job_retry(uuid,integer),public.escalate_support_case(uuid) from public, anon;
grant execute on function public.request_support_job_retry(uuid,integer),public.escalate_support_case(uuid) to authenticated;
commit;
