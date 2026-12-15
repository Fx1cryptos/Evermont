-- Review only. Replaces the repository's partial profile search; use only after catalog reconciliation.
begin;
create or replace function public.search_account_opening_members(p_search text)
returns table(member_id uuid,email text,first_name text,last_name text)
language plpgsql stable security definer set search_path=pg_catalog as $$
declare address text:=lower(btrim(p_search));
begin
  if not (select count(*)=1 and bool_and(role in ('SUPER_ADMIN','ADMIN')) from public.admin_roles where user_id=auth.uid()) then
    raise exception 'Administrator permission required' using errcode='42501'; end if;
  if address is null or length(address)>254 or address !~ '^[^[:space:]@]+@[^[:space:]@]+$' then
    raise exception 'Exact email required' using errcode='22023'; end if;
  return query with matches as (
    select p.id,p.email,p.first_name,p.last_name from public.profiles p where lower(btrim(p.email))=address limit 2
  ) select m.id,m.email,m.first_name,m.last_name from matches m join auth.users u on u.id=m.id
    where (select count(*) from matches)=1 and lower(btrim(u.email))=address and u.email_confirmed_at is not null;
end; $$;
revoke all on function public.search_account_opening_members(text) from public,anon,authenticated,service_role;
grant execute on function public.search_account_opening_members(text) to authenticated;
commit;
