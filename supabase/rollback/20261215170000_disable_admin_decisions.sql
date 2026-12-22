-- Emergency disablement only. Retain approved benefits, audit history, and tightened ACLs.
-- Do not undo posted reversals or staff decisions by deleting rows.
begin;
revoke execute on function public.search_account_opening_members(text), public.request_admin_action(text,text,uuid,uuid,text[],text),
  public.advance_admin_action(uuid,bigint,text,text), public.review_admin_action(uuid,text,text) from public,anon,authenticated,service_role;
commit;
