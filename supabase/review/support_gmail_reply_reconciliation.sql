-- Optional staff reply importer only. Requires support_notification_outbox.
-- No message bodies, credentials, or member records are retained here.
begin;
create table if not exists public.support_pending_staff_replies (
  gmail_id text primary key, thread_id text not null,
  notice_id uuid not null references public.support_notification_outbox(id) on delete cascade
);
alter table public.support_pending_staff_replies enable row level security;
revoke all on public.support_pending_staff_replies from public,anon,authenticated;
grant select,insert,delete on public.support_pending_staff_replies to service_role;
commit;
