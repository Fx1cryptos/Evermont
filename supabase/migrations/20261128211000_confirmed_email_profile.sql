begin;
-- On demand after verified sign-in, so existing installation-specific triggers
-- remain intact. No login-time overwrite or backfill of existing members.
create or replace function public.ensure_confirmed_email_profile() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id,email,first_name,last_name,phone)
  select u.id,u.email,nullif(left(trim(u.raw_user_meta_data->>'first_name'),100),''),
    nullif(left(trim(u.raw_user_meta_data->>'last_name'),100),''),
    nullif(left(trim(u.raw_user_meta_data->>'phone'),40),'')
  from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null
    and nullif(trim(u.email),'') is not null
    and exists(select from auth.identities i where i.user_id=u.id and i.provider='email')
  on conflict(id) do nothing;
  if not exists(select from public.profiles where id=auth.uid()) then
    raise exception 'Member profile unavailable' using errcode='42501';
  end if;
end;
$$;
revoke all on function public.ensure_confirmed_email_profile() from public,anon;
grant execute on function public.ensure_confirmed_email_profile() to authenticated;
commit;
