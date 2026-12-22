-- Read-only staging inventory. No member rows or credentials are returned.
begin read only;
select current_database() as database_name, current_setting('transaction_read_only') as read_only;
select required.name, c.relrowsecurity as rls_enabled,
  case when c.oid is not null then has_table_privilege('authenticated',c.oid,'UPDATE') end as browser_update
from (values ('admin_roles'),('profiles'),('accounts'),('audit_logs'),('ledger_entries'),
  ('funding_reconciliations'),('verified_funding_receipts'),('pending_funding_intents')) required(name)
left join pg_class c on c.oid=to_regclass('public.'||required.name) order by 1;
select schemaname,tablename,policyname,cmd,roles,qual,with_check from pg_policies
where schemaname='public' and tablename in ('admin_roles','profiles','accounts','audit_logs','ledger_entries','admin_authorizations')
order by tablename,policyname;
select p.oid::regprocedure as signature,p.prosecdef as security_definer,p.proconfig as settings,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as browser_execute,
  has_function_privilege('anon',p.oid,'EXECUTE') as anonymous_execute,
  md5(pg_get_functiondef(p.oid)) as definition_hash
from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in
 ('set_admin_role','create_ledger_entry','reverse_completed_ledger_entry','balance_decision','verify_funding_receipt',
  'guard_verified_funding','submit_pending_funding_for_verification','search_account_opening_members',
  'request_welcome_gift','review_welcome_gift','my_welcome_gift','request_admin_action','review_admin_action') order by 1;
select to_regclass('public.welcome_gifts') as earlier_gifts, to_regclass('public.authorization_requests') as earlier_requests,
  to_regclass('public.admin_authorizations') as proposed_queue;
select tgname, tgenabled, pg_get_triggerdef(oid) from pg_trigger
  where tgrelid in (to_regclass('public.ledger_entries'),to_regclass('public.audit_logs'),to_regclass('public.admin_authorizations'))
    and not tgisinternal order by tgname;
rollback;
