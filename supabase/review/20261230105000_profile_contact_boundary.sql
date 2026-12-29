-- Requires portal_profile_identity and the existing member SELECT/UPDATE policies.
-- Narrow direct self-service edits; trusted onboarding and Auth synchronization
-- continue to run under their existing dedicated owners.
begin;
set local lock_timeout = '5s';
alter table public.profiles enable row level security;
create policy portal_contact_owner on public.profiles as restrictive for update
  to authenticated, anon using (id = auth.uid()) with check (id = auth.uid());

create function public.guard_portal_contact_edit() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  editable constant text[] := array['phone','street','city','state','zip_code','country','updated_at'];
begin
  if current_user in ('authenticated','anon') then
    if auth.uid() is distinct from old.id or
       (to_jsonb(new) - editable) is distinct from (to_jsonb(old) - editable)
    then raise insufficient_privilege; end if;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end $$;
revoke all on function public.guard_portal_contact_edit() from public,anon,authenticated,service_role;
create trigger portal_contact_edit before update on public.profiles
for each row execute function public.guard_portal_contact_edit();

create table public.portal_contact_events (
  event_id uuid primary key default gen_random_uuid(),
  subject_id uuid not null,
  actor_id uuid,
  recorded_at timestamptz not null default clock_timestamp()
);
alter table public.portal_contact_events enable row level security;
revoke all on public.portal_contact_events from public,anon,authenticated,service_role;
create function public.record_portal_contact_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.portal_contact_events(subject_id,actor_id) values(new.id,auth.uid());
  return new;
end $$;
revoke all on function public.record_portal_contact_edit() from public,anon,authenticated,service_role;
create trigger portal_contact_audit after update on public.profiles for each row
when ((old.phone,old.street,old.city,old.state,old.zip_code,old.country)
 is distinct from (new.phone,new.street,new.city,new.state,new.zip_code,new.country))
execute function public.record_portal_contact_edit();
commit;
