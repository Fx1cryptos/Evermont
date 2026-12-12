-- Apply before exposing any staff-only financial RPC. Fail closed on schema drift.
begin;
revoke all on function public.set_admin_role(uuid,text) from public,anon,authenticated;
grant execute on function public.set_admin_role(uuid,text) to service_role;
do $$ begin
 if has_function_privilege('authenticated','public.set_admin_role(uuid,text)','execute')
 or has_function_privilege('anon','public.set_admin_role(uuid,text)','execute') then
   raise exception 'Inherited browser privilege on staff role administration';
 end if;
end $$;
commit;
