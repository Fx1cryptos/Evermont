-- Requires the existing portal schema, Supabase Auth and Realtime.
begin;

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

-- Restrictive policies also constrain pre-existing permissive policies.
drop policy if exists portal_alert_owner on public.notifications;
create policy portal_alert_owner on public.notifications as restrictive to authenticated, anon
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists portal_preferences_owner on public.notification_preferences;
create policy portal_preferences_owner on public.notification_preferences as restrictive to authenticated, anon
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists portal_alert_select on public.notifications;
create policy portal_alert_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists portal_alert_receipt on public.notifications;
create policy portal_alert_receipt on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and read is true);

revoke all on public.notifications from public, anon;
revoke insert, update, truncate on public.notifications from authenticated;
-- Table revocation alone does not remove independent column grants.
do $$
declare cols text;
begin
  select string_agg(quote_ident(attname), ',') into cols from pg_attribute
  where attrelid='public.notifications'::regclass and attnum>0 and not attisdropped;
  execute format('revoke insert (%s), update (%s) on public.notifications from public, anon, authenticated', cols, cols);
end $$;
grant select, update (read, read_at) on public.notifications to authenticated;
create index if not exists portal_alert_feed on public.notifications(user_id,created_at desc,id desc);

do $$
begin
  if not exists (select from pg_publication where pubname='supabase_realtime' and pubinsert and pubupdate)
    or not exists (select from pg_index where indrelid='public.notifications'::regclass and indisprimary)
  then raise exception 'Verify Realtime INSERT/UPDATE publication and notification primary key'; end if;
  if not exists (select from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename='notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (select from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename='notifications'
      and rowfilter is null and 'user_id'=any(attnames) and 'id'=any(attnames) and 'read'=any(attnames))
  then raise exception 'Review existing Realtime filters and columns'; end if;
end $$;

-- The browser may edit profile details, never the identity fields.
create or replace function public.portal_profile_identity_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if current_user in ('authenticated','anon') and
     (tg_op='INSERT' or new.id is distinct from old.id or new.email is distinct from old.email)
  then raise exception 'Use confirmed Auth identity' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function public.portal_profile_identity_guard() from public, anon, authenticated;
drop trigger if exists portal_profile_identity on public.profiles;
create trigger portal_profile_identity before insert or update on public.profiles
  for each row execute function public.portal_profile_identity_guard();

create or replace function public.portal_sync_confirmed_email() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.email_confirmed_at is not null and new.email is not null
     and (new.email is distinct from old.email or new.email_confirmed_at is distinct from old.email_confirmed_at)
  then
    update public.profiles set email=new.email where id=new.id and email is distinct from new.email;
  end if;
  return new;
end $$;
revoke all on function public.portal_sync_confirmed_email() from public, anon, authenticated;
drop trigger if exists portal_confirmed_email on auth.users;
create trigger portal_confirmed_email after update of email, email_confirmed_at on auth.users
  for each row execute function public.portal_sync_confirmed_email();

commit;
