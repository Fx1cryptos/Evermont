-- Preserve all case and event rows. Restore the prior portal before disabling writes.
begin;
revoke execute on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text,text),public.route_support_case(uuid,text) from public,anon,authenticated,service_role;
commit;
