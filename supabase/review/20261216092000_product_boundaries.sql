-- Review only: require verified user_id ownership, safe initial status default and existing own-row policies.
begin;
alter table public.product_applications enable row level security;
revoke update,delete,insert on public.product_applications from public,anon,authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(attname),',') into cols from pg_attribute
    where attrelid='public.product_applications'::regclass and attnum>0 and not attisdropped;
  execute format('revoke insert(%s),update(%s) on public.product_applications from public,anon,authenticated',cols,cols);
end $$;
-- Keep only the known payload contract. Additional mandatory fields require a reviewed allowlist.
grant insert(user_id,application_data) on public.product_applications to authenticated;
create policy application_owner_insert on public.product_applications as restrictive for insert to authenticated
  with check (user_id=auth.uid() and reviewed_by is null and reviewed_at is null and notes is null
    and status::text in ('submitted','pending'));
create policy application_owner_read on public.product_applications as restrictive for select to authenticated using (user_id=auth.uid());
create policy application_no_client_update on public.product_applications as restrictive for update to authenticated using(false) with check(false);
create policy application_no_client_delete on public.product_applications as restrictive for delete to authenticated using(false);
commit;
