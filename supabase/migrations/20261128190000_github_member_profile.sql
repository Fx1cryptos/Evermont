begin;

-- This RPC can create only the caller's own profile, from trusted Auth records.
create or replace function public.ensure_github_member_profile()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_id uuid := auth.uid();
  complete boolean;
begin
  if member_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.profiles (id, email, first_name, last_name)
  select u.id, u.email,
    nullif(left(btrim(u.raw_user_meta_data ->> 'first_name'), 100), ''),
    nullif(left(btrim(u.raw_user_meta_data ->> 'last_name'), 100), '')
  from auth.users u
  where u.id = member_id
    and u.email_confirmed_at is not null
    and nullif(btrim(u.email), '') is not null
    and exists (select from auth.identities i where i.user_id = u.id and i.provider = 'github')
  on conflict (id) do nothing;

  select coalesce(btrim(p.first_name), '') <> '' and coalesce(btrim(p.last_name), '') <> ''
    into complete from public.profiles p where p.id = member_id;
  if not found then
    raise exception 'Member profile unavailable' using errcode = '42501';
  end if;
  return complete;
end;
$$;

revoke all on function public.ensure_github_member_profile() from public, anon;
grant execute on function public.ensure_github_member_profile() to authenticated;

commit;
