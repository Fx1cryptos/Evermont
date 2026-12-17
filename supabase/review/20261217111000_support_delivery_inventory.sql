-- Read only. No payloads, raw errors, message IDs, recipient data or claims.
begin read only;
select case
  when last_error ilike '%authorization%' or last_error ilike '%token refresh%' then 'provider authorization'
  when last_error ilike '%configuration%' or last_error ilike '%not configured%' then 'configuration'
  when last_error ilike '%does not match%' then 'mailbox mismatch'
  when last_error ilike '%temporarily unavailable%' then 'transient'
  when last_error ilike '%reconcile%' then 'prior delivery uncertain'
  when last_error ilike '%email address is not valid%' then 'recipient validation'
  else 'unclassified' end as category, attempt_count, count(*) as failures
from public.support_notification_outbox where status='failed' group by 1,2 order by 1,2;
select p.oid::regprocedure,p.prosecdef,p.proowner::regrole,has_function_privilege('authenticated',p.oid,'execute')
from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in
 ('submit_member_support_message','mark_member_support_messages_read','mark_support_messages_read',
 'claim_support_notifications','claim_support_notification_for_conversation','broadcast_support_message');
rollback;
