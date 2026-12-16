-- Review only. No DML or changes to the ensure_rls event trigger.
begin;
revoke truncate on public.card_applications,public.product_applications,public.security_events,public.verification_documents from public,anon,authenticated;
-- Table revocation alone does not remove independent column ACLs.
do $$
declare t regclass; cols text;
begin
  foreach t in array array['public.admin_roles'::regclass,'public.security_events'::regclass] loop
    select string_agg(quote_ident(attname),',') into cols from pg_attribute where attrelid=t and attnum>0 and not attisdropped;
    execute format('alter table %s enable row level security',t);
    execute format('revoke insert,update,delete,truncate on %s from public,anon,authenticated',t);
    execute format('revoke insert(%s),update(%s) on %s from public,anon,authenticated',cols,cols,t);
    execute format('create policy client_own_read on %s as restrictive for select to authenticated using (user_id=auth.uid())',t);
    execute format('create policy client_no_insert on %s as restrictive for insert to authenticated with check(false)',t);
    execute format('create policy client_no_update on %s as restrictive for update to authenticated using(false) with check(false)',t);
    execute format('create policy client_no_delete on %s as restrictive for delete to authenticated using(false)',t);
  end loop;
  foreach t in array array['public.card_applications'::regclass,'public.product_applications'::regclass,
    'public.security_events'::regclass,'public.verification_documents'::regclass,'public.admin_roles'::regclass] loop
    if has_table_privilege('anon',t,'TRUNCATE') or has_table_privilege('authenticated',t,'TRUNCATE') then
      raise exception 'Inherited client truncate remains on %',t;
    end if;
  end loop;
end $$;
commit;
