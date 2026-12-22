-- Preserve overlapping permissive policies. Only narrow authenticated self-service.
begin;
alter table public.profiles enable row level security;
-- Existing permissive policies still decide which staff roles may read other profiles.
create policy profile_read_owner_limit on public.profiles as restrictive for select to authenticated
  using(id=auth.uid() or exists(select from public.admin_roles where user_id=auth.uid()
    and role in ('SUPER_ADMIN','ADMIN','OPERATIONS','SUPPORT')));
create policy profile_insert_owner_limit on public.profiles as restrictive for insert to authenticated
  with check(id=auth.uid() and (email is null or (auth.jwt()->>'email' is not null and lower(btrim(email))=lower(btrim(auth.jwt()->>'email')))));
create policy profile_update_owner_limit on public.profiles as restrictive for update to authenticated
  using(id=auth.uid()) with check(id=auth.uid());
-- Keep existing onboarding/verified Auth triggers and service writes; do not grant new columns.
create function public.guard_profile_self_edit() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
declare editable text[]:=array['first_name','last_name','phone','street','city','state','zip_code','country','avatar_url','updated_at'];
begin
  if current_user in ('authenticated','anon') and
     (to_jsonb(new)-editable) is distinct from (to_jsonb(old)-editable) then
    raise exception 'Identity changes require verified account service' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function public.guard_profile_self_edit() from public,anon,authenticated;
create trigger guard_profile_self_edit before update on public.profiles for each row execute function public.guard_profile_self_edit();
commit;
