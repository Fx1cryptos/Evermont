-- Disposable contract only. Include inside the identifier rehearsal transaction.
create function evermont_identifiers.report_text(value text) returns text
language sql immutable strict security invoker set search_path='' as $$
  select case when length(regexp_replace(normalize(value,NFKC),'[^0-9]','','g')) > 4
    then '[redacted]' else value end;
$$;
revoke all on function evermont_identifiers.report_text(text) from public,anon,authenticated,service_role;

create or replace function public.balance_review(p_search text)
returns table(account_id uuid,member_id uuid,member_name text,email text,account_number text)
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_financial_operator();
  if length(btrim(coalesce(p_search,''))) not between 2 and 180 then return; end if;
  return query
    select a.id,a.user_id,evermont_identifiers.report_text(concat_ws(' ',p.first_name,p.last_name)),evermont_identifiers.report_text(p.email::text),'••••'||a.account_suffix
    from public.accounts a join public.profiles p on p.id=a.user_id
    where strpos(lower(concat_ws(' ',evermont_identifiers.report_text(concat_ws(' ',p.first_name,p.last_name)),
      evermont_identifiers.report_text(p.email),a.user_id,a.account_suffix)),lower(btrim(p_search)))>0
    order by a.id limit 50;
end; $$;

create or replace function public.pending_balance_reviews(p_page integer default 0)
returns table(account_id uuid,account_number text,reference text,amount numeric,currency text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_financial_operator();
  if p_page is null or p_page<0 then raise exception 'Invalid page'; end if;
  return query
    select r.account_id,'••••'||a.account_suffix,evermont_identifiers.report_text(r.reference),r.amount,evermont_identifiers.report_text(r.currency),r.created_at
    from public.funding_reconciliations r join public.accounts a on a.id=r.account_id
    where r.status='pending' order by r.created_at,r.id offset p_page::bigint*50 limit 50;
end; $$;

create or replace function public.balance_detail(p_account uuid,p_page integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.accounts%rowtype; result jsonb;
begin
  perform public.require_financial_operator();
  if p_page is null or p_page<0 then raise exception 'Invalid page'; end if;
  select * into strict a from public.accounts where id=p_account;
  with movements as (
    select l.id::text id,l.created_at,l.description,l.reference_id ref,l.debit,l.credit,l.balance_after running,
      case when l.status='completed' then 'Recorded ledger' else 'Unverified ledger' end classification,l.status::text status
    from public.ledger_entries l where l.account_id=a.id and l.member_id=a.user_id
    union all
    select d.id::text,d.created_at,d.description,to_jsonb(d)->>'reference_id',d.debit,d.credit,
      sum(coalesce(d.credit,0)-coalesce(d.debit,0)) over(order by d.created_at,d.id),
      'Illustrative',to_jsonb(d)->>'status'
    from public.demo_ledger_entries d where d.account_id=a.id and d.member_id=a.user_id
    union all
    select t.id::text,t.created_at,to_jsonb(t)->>'description',to_jsonb(t)->>'reference',
      case when to_jsonb(t)->>'type'='debit' then t.amount end,
      case when to_jsonb(t)->>'type'='credit' then t.amount end,null,
      'Legacy record',to_jsonb(t)->>'status'
    from public.transactions t where t.account_id=a.id and t.user_id=a.user_id
      and not exists(select from public.ledger_entries l where l.id=t.id and l.account_id=a.id and l.member_id=a.user_id)
  ), page as (
    select * from movements order by created_at desc,classification,id offset p_page::bigint*50 limit 50
  )
  select jsonb_build_object(
    'account','••••'||a.account_suffix,'currency',evermont_identifiers.report_text(a.currency),'status',a.status,'recorded',a.balance::text,
    'ledger',(select balance_after::text from public.ledger_entries where account_id=a.id and member_id=a.user_id and status='completed' order by created_at desc,id desc limit 1),
    'illustrative',(select running::text from movements where classification='Illustrative' order by created_at desc,id desc limit 1),
    'rows',coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object(
      'description',evermont_identifiers.report_text(x.description),
      'ref',evermont_identifiers.report_text(x.ref),
      'status',evermont_identifiers.report_text(x.status)) order by x.created_at desc,x.classification,x.id) from page x),'[]'),
    'requests',coalesce((select jsonb_agg(jsonb_build_object(
      'id',r.id,'reference',evermont_identifiers.report_text(r.reference),'amount',r.amount,
      'reason',evermont_identifiers.report_text(r.reason),'status',r.status,
      'evidence',evermont_identifiers.report_text(r.evidence),'created_by',r.created_by,
      'verified',exists(select from public.verified_funding_receipts v where v.request_id=r.id and v.reference=r.reference and v.account_id=r.account_id),'verified_by',(select v.verified_by::text from public.verified_funding_receipts v where v.request_id=r.id and v.reference=r.reference and v.account_id=r.account_id)) order by r.created_at desc) from public.funding_reconciliations r where account_id=a.id),'[]'),
    'audit',coalesce((select jsonb_agg(jsonb_build_object(
      'id',j.id,'timestamp',j.timestamp,'staff_id',j.staff_id,
      'action',evermont_identifiers.report_text(j.action)) order by j.timestamp desc) from public.audit_logs j where j.resource_id=a.id::text or j.details->>'account_id'=a.id::text),'[]')
  ) into result;
  return result;
end; $$;

create or replace function public.admin_pending_funding_intents(p_account uuid)
returns table(id uuid,amount numeric,currency text,reason text,status text,created_by uuid,created_at timestamptz,
  submitted_reference text,submitted_evidence text,has_rejected_reconciliation boolean)
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_financial_operator();
  return query select p.id,p.amount,evermont_identifiers.report_text(p.currency),
    evermont_identifiers.report_text(p.reason),p.status,p.created_by,p.created_at,
    evermont_identifiers.report_text(p.submitted_reference),evermont_identifiers.report_text(p.submitted_evidence),
    exists(select from public.funding_reconciliations r where r.pending_intent_id=p.id and r.status='rejected')
  from public.pending_funding_intents p
  where p.account_id=p_account order by p.created_at desc,p.id desc;
end; $$;

create or replace function public.member_pending_funding_summary()
returns table(account_id uuid,account_number text,currency text,available_balance numeric,
  pending_balance numeric,total_display_balance numeric,pending_count bigint,
  intent_id uuid,intent_amount numeric,intent_reason text,intent_created_at timestamptz,intent_status text)
language sql stable security definer set search_path='' as $$
  select a.id,'••••'||a.account_suffix,evermont_identifiers.report_text(a.currency),a.balance,
    coalesce((select sum(p2.amount) from public.pending_funding_intents p2
      where p2.account_id=a.id and p2.member_id=auth.uid()
        and p2.status in ('pending','verification_pending')),0)::numeric,
    (a.balance + coalesce((select sum(p2.amount) from public.pending_funding_intents p2
      where p2.account_id=a.id and p2.member_id=auth.uid()
        and p2.status in ('pending','verification_pending')),0))::numeric,
    (select count(*) from public.pending_funding_intents p2
      where p2.account_id=a.id and p2.member_id=auth.uid()
        and p2.status in ('pending','verification_pending')),
    p.id,p.amount,evermont_identifiers.report_text(p.reason),p.created_at,p.status
  from public.accounts a
  left join public.pending_funding_intents p on p.account_id=a.id
    and p.member_id=auth.uid() and p.status in ('pending','verification_pending')
  where a.user_id=auth.uid()
  order by a.created_at,p.created_at desc;
$$;

revoke all on function
  public.balance_review(text),
  public.pending_balance_reviews(integer),
  public.balance_detail(uuid,integer),
  public.admin_pending_funding_intents(uuid),
  public.member_pending_funding_summary()
  from public,anon,authenticated,service_role;
grant execute on function
  public.balance_review(text),
  public.pending_balance_reviews(integer),
  public.balance_detail(uuid,integer),
  public.admin_pending_funding_intents(uuid),
  public.member_pending_funding_summary()
  to authenticated;

do $$
begin
  if exists (
    select from pg_proc p where p.oid in (
      'public.balance_review(text)'::regprocedure, 'public.pending_balance_reviews(integer)'::regprocedure, 'public.balance_detail(uuid,integer)'::regprocedure, 'public.admin_pending_funding_intents(uuid)'::regprocedure, 'public.member_pending_funding_summary()'::regprocedure)
      and (pg_get_userbyid(p.proowner) <> current_user
        or has_function_privilege('anon',p.oid,'EXECUTE')
        or has_function_privilege('service_role',p.oid,'EXECUTE')
        or not has_function_privilege('authenticated',p.oid,'EXECUTE')
        or exists (select from aclexplode(p.proacl) where privilege_type='EXECUTE'
          and grantee not in (p.proowner,'authenticated'::regrole)))
  ) then raise exception 'Unexpected report owner or effective grant'; end if;
end $$;
