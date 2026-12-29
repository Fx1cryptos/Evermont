-- Requires the Supabase Auth users relation and a trusted migration owner.
-- Record a credential replacement, not a claim about its origin or the actor.
begin;
create table public.portal_password_events (
  event_id uuid primary key default gen_random_uuid(),
  subject_id uuid not null,
  recorded_at timestamptz not null default clock_timestamp()
);
alter table public.portal_password_events enable row level security;
revoke all on public.portal_password_events from public, anon, authenticated, service_role;

create function public.record_portal_password_event() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.portal_password_events(subject_id) values(new.id);
  return new;
end;
$$;
revoke all on function public.record_portal_password_event() from public, anon, authenticated, service_role;
create trigger portal_password_event after update of encrypted_password on auth.users
for each row when (old.encrypted_password is distinct from new.encrypted_password)
execute function public.record_portal_password_event();
commit;
