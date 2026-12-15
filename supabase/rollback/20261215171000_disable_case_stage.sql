-- Preserve all case and event rows. Restore the prior portal before disabling writes.
begin;
revoke execute on function public.set_support_case_stage(uuid,bigint,text,text) from public,anon,authenticated,service_role;
commit;
