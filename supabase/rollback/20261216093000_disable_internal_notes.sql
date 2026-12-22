-- Emergency containment only. Does not delete existing notes or restore direct grants.
begin;
revoke execute on function public.add_internal_support_note(uuid,uuid,text) from public,anon,authenticated,service_role;
commit;
