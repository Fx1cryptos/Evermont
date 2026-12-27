-- Requires the complete December 13 chain. Fail closed on unexpected drift.
begin;
alter table public.verified_funding_receipts add column request_id uuid
  references public.funding_reconciliations(id);
create unique index ledger_normalized_reference on public.ledger_entries(upper(btrim(reference_id)));
-- Legacy receipts are not proof of a new request. Reconcile pending rows before upgrade.
do $$
begin
 if exists(select from public.verified_funding_receipts v join public.funding_reconciliations r using(reference)
           where r.status='pending') then
   raise exception 'Reconcile outstanding verified requests before upgrade';
 end if;
end $$;

-- Called only within the trusted definer boundary. Hold role through commit.
create or replace function public.require_financial_operator() returns void
language plpgsql security invoker set search_path='' as $$
begin
  if (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal') is distinct from 'aal2'
     or not exists(select from public.admin_roles
       where user_id=auth.uid() and role='SUPER_ADMIN' for share) then
    raise insufficient_privilege;
  end if;
end;
$$;
revoke all on function public.require_financial_operator() from public,anon,authenticated,service_role;
revoke insert,update,delete,truncate on public.accounts,public.ledger_entries
  from public,anon,authenticated,service_role;
alter table public.accounts enable row level security;
alter table public.ledger_entries enable row level security;

create or replace function public.guard_account_opening()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_actor text;
begin
  perform public.require_financial_operator();
  v_actor := current_setting('app.account_opening_actor', true);
  if v_actor is null or v_actor = '' or v_actor is distinct from auth.uid()::text
     or not exists (
       select 1 from public.admin_roles
       where user_id = auth.uid() and role = 'SUPER_ADMIN'
     ) then
    raise exception 'Account creation requires an authenticated Super Admin'
      using errcode = '42501';
  end if;
  if new.balance is distinct from 0 or new.account_type not in ('checking','savings','money_market')
     or new.currency !~ '^[A-Z]{3}$' or new.status <> 'active' then
    raise exception 'New accounts must start active with a zero balance and valid currency'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_account_opening() from public, anon, authenticated;
drop trigger if exists accounts_super_admin_opening_guard on public.accounts;
create trigger accounts_super_admin_opening_guard
  before insert on public.accounts
  for each row execute function public.guard_account_opening();

create or replace function public.search_account_opening_members(p_search text)
returns table(member_id uuid, email text, first_name text, last_name text)
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if not exists (
    select 1 from public.admin_roles
    where user_id = auth.uid() and role = 'SUPER_ADMIN'
  ) then
    raise exception 'Super Admin access required' using errcode = '42501';
  end if;
  if p_search is null or length(btrim(p_search)) < 2 or length(p_search) > 180 then
    raise exception 'Enter at least two characters' using errcode = '22023';
  end if;
  return query
    select p.id, p.email, p.first_name, p.last_name
    from public.profiles p
    where strpos(lower(concat_ws(' ',p.first_name,p.last_name,p.email,p.id::text)),
                 lower(btrim(p_search))) > 0
    order by p.created_at desc, p.id
    limit 25;
end;
$$;

create or replace function public.create_member_checking_account(
  p_member_id uuid,
  p_currency text default 'USD'
)
returns table(account_id uuid, account_number text, account_type text, currency text, balance numeric)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_actor uuid := auth.uid();
  v_account_id uuid;
  v_account_number text;
  v_currency text := upper(btrim(coalesce(p_currency,'')));
begin
  perform public.require_financial_operator();
  if p_member_id is null or not exists (
    select 1 from public.profiles where id = p_member_id
  ) then
    raise exception 'Member profile not found' using errcode = '22023';
  end if;
  if v_currency !~ '^[A-Z]{3}$' then
    raise exception 'Currency must be a three-letter ISO code' using errcode = '22023';
  end if;

  v_account_number := nextval('public.account_number_sequence')::text;
  v_account_id := gen_random_uuid();
  perform set_config('app.account_opening_actor', v_actor::text, true);

  insert into public.accounts(id,user_id,account_number,account_type,balance,currency,status)
  values(v_account_id,p_member_id,v_account_number,'checking',0,v_currency,'active');

  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(
    v_actor,'member_checking_account_opened','accounts',v_account_id::text,
    jsonb_build_object('member_id',p_member_id,'account_number',v_account_number,
                       'account_type','checking','currency',v_currency,'opening_balance',0),
    'success',now()
  );

  perform set_config('app.account_opening_actor','',true);
  return query select v_account_id,v_account_number,'checking'::text,v_currency,0::numeric;
exception when others then
  perform set_config('app.account_opening_actor','',true);
  raise;
end;
$$;

revoke all on function public.search_account_opening_members(text) from public, anon, authenticated;
revoke all on function public.create_member_checking_account(uuid,text) from public, anon, authenticated;
grant execute on function public.search_account_opening_members(text) to authenticated;
grant execute on function public.create_member_checking_account(uuid,text) to authenticated;

alter table public.funding_reconciliations enable row level security;
alter table public.verified_funding_receipts enable row level security;
revoke all on public.funding_reconciliations, public.verified_funding_receipts from public,anon,authenticated,service_role;

create or replace function public.balance_review(p_search text)
returns table(account_id uuid,member_id uuid,member_name text,email text,account_number text)
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select from public.admin_roles where user_id=auth.uid() and role='SUPER_ADMIN') then
    raise insufficient_privilege;
  end if;
  if length(btrim(coalesce(p_search,''))) not between 2 and 180 then return; end if;
  return query
    select a.id,a.user_id,concat_ws(' ',p.first_name,p.last_name),p.email::text,a.account_number::text
    from public.accounts a join public.profiles p on p.id=a.user_id
    where strpos(lower(concat_ws(' ',p.first_name,p.last_name,p.email,a.user_id,a.account_number)),lower(btrim(p_search)))>0
    order by a.account_number limit 50;
end; $$;

create or replace function public.pending_balance_reviews(p_page integer default 0)
returns table(account_id uuid,account_number text,reference text,amount numeric,currency text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select from public.admin_roles where user_id=auth.uid() and role='SUPER_ADMIN') then raise insufficient_privilege; end if;
  if p_page is null or p_page<0 then raise exception 'Invalid page'; end if;
  return query
    select r.account_id,a.account_number::text,r.reference,r.amount,r.currency,r.created_at
    from public.funding_reconciliations r join public.accounts a on a.id=r.account_id
    where r.status='pending' order by r.created_at,r.id offset p_page::bigint*50 limit 50;
end; $$;

create or replace function public.balance_detail(p_account uuid,p_page integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.accounts%rowtype; result jsonb;
begin
  if not exists(select from public.admin_roles where user_id=auth.uid() and role='SUPER_ADMIN') then raise insufficient_privilege; end if;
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
    select t.id::text,t.created_at,to_jsonb(t)->>'description',to_jsonb(t)->>'reference_id',
      case when to_jsonb(t)->>'type'='debit' then t.amount end,
      case when to_jsonb(t)->>'type'='credit' then t.amount end,null,
      'Legacy record',to_jsonb(t)->>'status'
    from public.transactions t where t.account_id=a.id and t.user_id=a.user_id
      and not exists(select from public.ledger_entries l where l.id=t.id and l.account_id=a.id and l.member_id=a.user_id)
  ), page as (
    select * from movements order by created_at desc,classification,id offset p_page::bigint*50 limit 50
  )
  select jsonb_build_object(
    'account',a.account_number,'currency',a.currency,'status',a.status,'recorded',a.balance::text,
    'ledger',(select balance_after::text from public.ledger_entries where account_id=a.id and member_id=a.user_id and status='completed' order by created_at desc,id desc limit 1),
    'illustrative',(select running::text from movements where classification='Illustrative' order by created_at desc,id desc limit 1),
    'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.classification,x.id) from page x),'[]'),
    'requests',coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('verified',exists(select from public.verified_funding_receipts v where v.request_id=r.id and v.reference=r.reference and v.account_id=r.account_id),'verified_by',(select v.verified_by::text from public.verified_funding_receipts v where v.request_id=r.id and v.reference=r.reference and v.account_id=r.account_id)) order by r.created_at desc) from public.funding_reconciliations r where account_id=a.id),'[]'),
    'audit',coalesce((select jsonb_agg(to_jsonb(j) order by j.timestamp desc) from public.audit_logs j where j.resource_id=a.id::text or j.details->>'account_id'=a.id::text),'[]')
  ) into result;
  return result;
end; $$;

-- The verifier must be a different authenticated Super Admin from the request maker.
-- This is a human verification step: staff must inspect the actual bank/settlement
-- source outside the portal and record what was checked. It does not connect to a bank.
create or replace function public.verify_funding_receipt(
  p_account uuid,p_request uuid,p_verification_note text
) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r public.funding_reconciliations%rowtype;
begin
  perform public.require_financial_operator();
  if length(btrim(coalesce(p_verification_note,''))) not between 10 and 1000 then
    raise exception 'Describe the independent settlement source checked';
  end if;
  select * into strict r from public.funding_reconciliations
    where id=p_request and account_id=p_account and status='pending' for update;
  if r.created_by=actor then raise exception 'Independent verifier must differ from request creator'; end if;
  if exists(select from public.verified_funding_receipts where reference=r.reference) then
    raise exception 'Settlement reference has already been verified';
  end if;
  insert into public.verified_funding_receipts(request_id,reference,account_id,currency,amount,evidence,verified_by,verification_note)
  values(r.id,r.reference,r.account_id,r.currency,r.amount,r.evidence,actor,btrim(p_verification_note));
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'funding_settlement_independently_verified','funding_reconciliations',r.id::text,
    jsonb_build_object('account_id',r.account_id,'reference',r.reference,'amount',r.amount,'currency',r.currency,
      'evidence_id',r.evidence,'verification_note',btrim(p_verification_note),'request_created_by',r.created_by),
    'success',now());
  return r.reference;
end; $$;

-- Reopened intents retain their request id. Never reuse an earlier verification.
create function public.guard_funding_reference() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if exists(select from public.verified_funding_receipts where reference=new.reference)
     or exists(select from public.ledger_entries where upper(btrim(reference_id))=new.reference)
     or new.reference like 'REVERSAL:%' then
    raise exception 'Settlement reference already used or reserved' using errcode='23505';
  end if;
  return new;
end; $$;
revoke all on function public.guard_funding_reference() from public,anon,authenticated,service_role;
create trigger guard_funding_reference before insert or update of reference
  on public.funding_reconciliations for each row execute function public.guard_funding_reference();

-- Preserve posted history, including against cascading account/profile deletion.
create function public.guard_ledger_history() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  raise exception 'Posted ledger history and its account identity are immutable';
end; $$;
revoke all on function public.guard_ledger_history() from public,anon,authenticated,service_role;
create trigger preserve_posted_entries before update or delete on public.ledger_entries
  for each row when (old.status='completed') execute function public.guard_ledger_history();
create trigger preserve_account_identity before update of currency,user_id on public.accounts
  for each row when (new.currency is distinct from old.currency or new.user_id is distinct from old.user_id)
  execute function public.guard_ledger_history();

-- Private implementation. Only the approval and compensating reversal RPCs call it.
create or replace function public.create_ledger_entry(
  p_account_id uuid,p_member_id uuid,p_reference_id text,p_entry_type text,
  p_amount numeric,p_description text,p_category text default 'general',
  p_status text default 'completed'
) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_current_balance numeric(12,2);
  v_next_balance numeric(12,2);
  v_debit numeric(12,2);
  v_credit numeric(12,2);
begin
  perform public.require_financial_operator();
  if p_status is distinct from 'completed' then raise exception 'only completed entries can post'; end if;
  if p_reference_id is null or length(btrim(p_reference_id)) not between 1 and 180 then raise exception 'posting reference required'; end if;
  if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) or p_amount='NaN'::numeric then raise exception 'amount must be positive and finite'; end if;
  if p_entry_type not in ('deposit','withdrawal','transfer','fee','interest','opening_balance') then raise exception 'invalid entry type'; end if;
  if p_description is null or length(btrim(p_description)) not between 1 and 500 then raise exception 'description required'; end if;

  select balance into v_current_balance from public.accounts
    where id=p_account_id and user_id=p_member_id and status='active' for update;
  if v_current_balance is null or v_current_balance='NaN'::numeric then raise exception 'active account not found'; end if;

  if p_entry_type in ('withdrawal','fee','transfer') then
    v_next_balance:=v_current_balance-p_amount; v_debit:=p_amount; v_credit:=null;
  else
    v_next_balance:=v_current_balance+p_amount; v_debit:=null; v_credit:=p_amount;
  end if;

  if v_next_balance < 0 then raise exception 'Insufficient recorded funds'; end if;

  insert into public.ledger_entries(account_id,member_id,reference_id,entry_type,amount,debit,credit,
    description,category,status,balance_after,created_at,updated_at)
  values(p_account_id,p_member_id,p_reference_id,p_entry_type,p_amount,v_debit,v_credit,
    btrim(p_description),coalesce(nullif(btrim(p_category),''),'general'),p_status,v_next_balance,now(),now());

  update public.accounts set balance=v_next_balance,updated_at=now() where id=p_account_id;

  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(auth.uid(),'ledger_entry_created','ledger_entries',p_reference_id,
    jsonb_build_object('account_id',p_account_id,'member_id',p_member_id,'entry_type',p_entry_type,
      'amount',p_amount,'description',btrim(p_description),'balance_after',v_next_balance),
    'success',now());

  return jsonb_build_object('account_id',p_account_id,'member_id',p_member_id,
    'reference_id',p_reference_id,'entry_type',p_entry_type,'amount',p_amount,'balance_after',v_next_balance);
end; $$;

revoke all on function public.create_ledger_entry(uuid,uuid,text,text,numeric,text,text,text) from public,anon,authenticated,service_role;

create or replace function public.reverse_completed_ledger_entry(p_original uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare original public.ledger_entries%rowtype; inverse text;
begin
 perform public.require_financial_operator();
 if nullif(btrim(p_reason),'') is null or length(p_reason)>500 then raise exception 'Reversal reason required'; end if;
 select * into strict original from public.ledger_entries where id=p_original;
 if original.status <> 'completed' or original.category='reversal' or original.amount<=0 then
   raise exception 'Entry is not eligible for reversal';
 end if;
 if original.debit=original.amount and coalesce(original.credit,0)=0 then inverse='deposit';
 elsif original.credit=original.amount and coalesce(original.debit,0)=0 then inverse='withdrawal';
 else raise exception 'Entry has ambiguous posting amounts'; end if;
 return public.create_ledger_entry(original.account_id,original.member_id,'reversal:'||original.id,
   inverse,original.amount,p_reason,'reversal','completed');
end; $$;
revoke all on function public.reverse_completed_ledger_entry(uuid,text) from public,anon,authenticated;
grant execute on function public.reverse_completed_ledger_entry(uuid,text) to authenticated;

create or replace function public.balance_decision(
  p_account uuid,p_action text,p_reason text,p_request uuid default null,
  p_reference text default null,p_amount numeric default null,p_evidence text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a public.accounts%rowtype; r public.funding_reconciliations%rowtype;
  prior jsonb; final_balance numeric;
begin
  perform public.require_financial_operator();
  if length(btrim(coalesce(p_reason,''))) not between 1 and 500 then raise exception 'Reason required'; end if;
  select * into strict a from public.accounts where id=p_account for update;

  if p_action='submit' then
    if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) or p_amount='NaN'::numeric then
      raise exception 'Invalid amount';
    end if;
    if p_reference is null or length(btrim(p_reference)) not between 1 and 180
       or p_evidence is null or length(btrim(p_evidence)) not between 1 and 500 then
      raise exception 'Settlement reference and evidence identifier required';
    end if;
    if a.status<>'active' then raise exception 'Only active accounts can receive funding'; end if;
    insert into public.funding_reconciliations(account_id,reference,amount,currency,evidence,reason,created_by)
    values(a.id,upper(btrim(p_reference)),p_amount,a.currency,btrim(p_evidence),btrim(p_reason),actor)
    returning * into r;
  elsif p_action in ('approve','reject') then
    select * into strict r from public.funding_reconciliations
      where id=p_request and account_id=a.id and status='pending' for update;
    prior:=to_jsonb(r);
    if r.created_by=actor then raise exception 'Independent reviewer required'; end if;
    if p_action='approve' then
      if a.status<>'active' or a.currency<>r.currency or not exists(
        select from public.verified_funding_receipts v
        where v.request_id=r.id and v.reference=r.reference and v.account_id=a.id and v.amount=r.amount
          and v.currency=a.currency and v.evidence=r.evidence and v.verified_by<>r.created_by and v.verified_by<>actor
      ) then raise exception 'Matching independently verified settlement required'; end if;
      if exists(select from public.ledger_entries where upper(btrim(reference_id))=r.reference) then
        raise exception 'Reference already posted';
      end if;
      update public.funding_reconciliations
        set status='approved',decided_by=actor,decided_at=now() where id=r.id returning * into r;
      perform public.create_ledger_entry(a.id,a.user_id,r.reference,'deposit',r.amount,p_reason,'external_settlement','completed');
    else
      update public.funding_reconciliations
        set status='rejected',decided_by=actor,decided_at=now() where id=r.id returning * into r;
    end if;
  elsif p_action<>'review' or p_action is null then
    raise exception 'Unknown action';
  end if;

  select balance into final_balance from public.accounts where id=a.id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'balance_'||p_action,'accounts',a.id::text,
    jsonb_build_object('account_id',a.id,'reason',btrim(p_reason),
      'before',jsonb_build_object('balance',a.balance,'request',prior),
      'after',jsonb_build_object('balance',final_balance,'request',to_jsonb(r))),
    'success',now());
  return coalesce(r.id,a.id);
end; $$;

create or replace function public.guard_verified_funding()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform public.require_financial_operator();
  if new.status is distinct from 'completed' or new.amount<=0 or new.amount='NaN'::numeric
     or new.balance_after<0 or new.balance_after='NaN'::numeric then
    raise exception 'Invalid completed posting or insufficient funds';
  end if;
  if not exists(
    select from public.accounts a where a.id=new.account_id and a.user_id=new.member_id
      and a.status='active' and a.currency ~ '^[A-Z]{3}$'
      and new.balance_after=a.balance+coalesce(new.credit,0)-coalesce(new.debit,0)
      and ((new.entry_type='deposit' and new.credit=new.amount and coalesce(new.debit,0)=0)
        or (new.entry_type='withdrawal' and new.debit=new.amount and coalesce(new.credit,0)=0))
    for update
  ) then raise exception 'Posting does not match account or supported posting type'; end if;

  if new.category='reversal' and exists(
    select from public.ledger_entries l
    where new.reference_id='reversal:'||l.id::text and l.account_id=new.account_id
      and l.member_id=new.member_id and l.status='completed' and l.category<>'reversal'
      and l.amount=new.amount and coalesce(l.debit,0)=coalesce(new.credit,0)
      and coalesce(l.credit,0)=coalesce(new.debit,0)
  ) then return new; end if;

  if new.entry_type<>'deposit' or new.category is distinct from 'external_settlement' or not exists(
    select from public.funding_reconciliations r
    join public.verified_funding_receipts v on v.request_id=r.id and v.reference=r.reference
    join public.accounts a on a.id=r.account_id
    where r.status='approved' and r.reference=new.reference_id and r.account_id=new.account_id
      and a.user_id=new.member_id and r.amount=new.amount and r.amount=v.amount
      and r.account_id=v.account_id and r.currency=v.currency and r.currency=a.currency
      and r.evidence=v.evidence and v.verified_by<>r.created_by and v.verified_by<>r.decided_by
      and r.decided_by=auth.uid() and r.created_by<>r.decided_by
      and exists(select from public.admin_roles where user_id=auth.uid() and role='SUPER_ADMIN')
  ) then raise exception 'Approved independently verified external funding required'; end if;
  return new;
end; $$;

drop trigger if exists guard_verified_funding on public.ledger_entries;
create trigger guard_verified_funding
  before insert on public.ledger_entries
  for each row execute function public.guard_verified_funding();

revoke all on function public.balance_review(text),public.pending_balance_reviews(integer),
  public.balance_detail(uuid,integer),public.verify_funding_receipt(uuid,uuid,text),
  public.balance_decision(uuid,text,text,uuid,text,numeric,text),
  public.guard_verified_funding() from public,anon,authenticated;
grant execute on function public.balance_review(text),public.pending_balance_reviews(integer),
  public.balance_detail(uuid,integer),public.verify_funding_receipt(uuid,uuid,text),
  public.balance_decision(uuid,text,text,uuid,text,numeric,text) to authenticated;

-- Abort on owner drift, overloads or inherited posting privileges.
do $$
declare fn regprocedure := 'public.create_ledger_entry(uuid,uuid,text,text,numeric,text,text,text)';
begin
  if exists (select from pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in ('create_ledger_entry','balance_decision','verify_funding_receipt',
      'reverse_completed_ledger_entry','guard_verified_funding','guard_account_opening')
    group by p.proname having count(*)<>1 or bool_or(p.proowner<>current_user::regrole))
    or exists (select from unnest(array['anon','authenticated','service_role']) r
      where has_function_privilege(r,fn,'EXECUTE')
        or has_any_column_privilege(r,'public.accounts','INSERT,UPDATE')
        or has_any_column_privilege(r,'public.ledger_entries','INSERT,UPDATE')
        or has_table_privilege(r,'public.accounts','DELETE,TRUNCATE')
        or has_table_privilege(r,'public.ledger_entries','DELETE,TRUNCATE')) then
    raise exception 'Unexpected financial ownership, overload or client privileges';
  end if;
end $$;
create or replace function public.record_pending_funding_intent(
  p_account uuid, p_amount numeric, p_reason text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a public.accounts%rowtype; intent_id uuid;
begin
  perform public.require_financial_operator();
  if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) or p_amount='NaN'::numeric then
    raise exception 'Enter a positive amount with no more than two decimal places';
  end if;
  if length(btrim(coalesce(p_reason,''))) not between 1 and 500 then raise exception 'A reason is required'; end if;
  select * into strict a from public.accounts where id=p_account for update;
  if a.status<>'active' then raise exception 'Only active accounts can receive a pending funding intent'; end if;
  insert into public.pending_funding_intents(account_id,member_id,amount,currency,reason,created_by)
  values(a.id,a.user_id,p_amount,a.currency,btrim(p_reason),actor)
  returning id into intent_id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'pending_funding_intent_recorded','pending_funding_intents',intent_id::text,
    jsonb_build_object('account_id',a.id,'member_id',a.user_id,'amount',p_amount,
      'currency',a.currency,'reason',btrim(p_reason),'available_balance_unchanged',true),
    'success',now());
  return intent_id;
end; $$;

create or replace function public.admin_pending_funding_intents(p_account uuid)
returns table(id uuid,amount numeric,currency text,reason text,status text,created_by uuid,created_at timestamptz,
  submitted_reference text,submitted_evidence text,has_rejected_reconciliation boolean)
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(
    select from public.admin_roles where user_id=auth.uid() and role='SUPER_ADMIN'
  ) then raise insufficient_privilege; end if;
  return query select p.id,p.amount,p.currency,p.reason,p.status,p.created_by,p.created_at,
    p.submitted_reference,p.submitted_evidence,
    exists(select from public.funding_reconciliations r where r.pending_intent_id=p.id and r.status='rejected')
  from public.pending_funding_intents p
  where p.account_id=p_account order by p.created_at desc,p.id desc;
end; $$;

-- Member-facing summary is scoped to auth.uid(); pending amounts never modify accounts.balance.
create or replace function public.member_pending_funding_summary()
returns table(account_id uuid,account_number text,currency text,available_balance numeric,
  pending_balance numeric,total_display_balance numeric,pending_count bigint,
  intent_id uuid,intent_amount numeric,intent_reason text,intent_created_at timestamptz,intent_status text)
language sql stable security definer set search_path='' as $$
  select a.id,a.account_number::text,a.currency,a.balance,
    coalesce((select sum(p2.amount) from public.pending_funding_intents p2
      where p2.account_id=a.id and p2.member_id=auth.uid()
        and p2.status in ('pending','verification_pending')),0)::numeric,
    (a.balance + coalesce((select sum(p2.amount) from public.pending_funding_intents p2
      where p2.account_id=a.id and p2.member_id=auth.uid()
        and p2.status in ('pending','verification_pending')),0))::numeric,
    (select count(*) from public.pending_funding_intents p2
      where p2.account_id=a.id and p2.member_id=auth.uid()
        and p2.status in ('pending','verification_pending')),
    p.id,p.amount,p.reason,p.created_at,p.status
  from public.accounts a
  left join public.pending_funding_intents p on p.account_id=a.id
    and p.member_id=auth.uid() and p.status in ('pending','verification_pending')
  where a.user_id=auth.uid()
  order by a.created_at,p.created_at desc;
$$;

-- An intent is linked to the existing independently verified reconciliation only once
-- actual settlement reference/evidence are available.
create or replace function public.submit_pending_funding_for_verification(
  p_intent uuid,p_reference text,p_evidence text,p_reason text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); p public.pending_funding_intents%rowtype;
  prior public.funding_reconciliations%rowtype; request_id uuid;
begin
  perform public.require_financial_operator();
  if length(btrim(coalesce(p_reference,''))) not between 1 and 180
     or length(btrim(coalesce(p_evidence,''))) not between 1 and 500
     or length(btrim(coalesce(p_reason,''))) not between 1 and 500 then
    raise exception 'Settlement reference, evidence identifier, and reason are required at verification time';
  end if;
  select * into strict p from public.pending_funding_intents where id=p_intent and status='pending' for update;
  if p.created_by<>actor then raise exception 'Only the original maker can submit an intent'; end if;
  select * into prior from public.funding_reconciliations
    where pending_intent_id=p.id and status='rejected' for update;
  if prior.id is not null then
    update public.funding_reconciliations set reference=upper(btrim(p_reference)),
      amount=p.amount,currency=p.currency,evidence=btrim(p_evidence),reason=btrim(p_reason),
      created_by=actor,created_at=now(),status='pending',decided_by=null,decided_at=null
    where id=prior.id returning id into request_id;
  else
    if exists(select from public.funding_reconciliations where pending_intent_id=p.id) then
      raise exception 'This pending intent already has an active or approved reconciliation request';
    end if;
    insert into public.funding_reconciliations(account_id,reference,amount,currency,evidence,reason,created_by,pending_intent_id)
    values(p.account_id,upper(btrim(p_reference)),p.amount,p.currency,btrim(p_evidence),btrim(p_reason),actor,p.id)
    returning id into request_id;
  end if;
  update public.pending_funding_intents set status='verification_pending',
    submitted_reference=upper(btrim(p_reference)),submitted_evidence=btrim(p_evidence),
    submitted_by=actor,submitted_at=now() where id=p.id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'pending_funding_submitted_for_settlement_verification','pending_funding_intents',p.id::text,
    jsonb_build_object('account_id',p.account_id,'amount',p.amount,'currency',p.currency,
      'funding_reconciliation_id',request_id,'reference',upper(btrim(p_reference))),
    'success',now());
  return request_id;
end; $$;

create or replace function public.cancel_pending_funding_intent(p_intent uuid,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); p public.pending_funding_intents%rowtype;
begin
  perform public.require_financial_operator();
  if length(btrim(coalesce(p_reason,''))) not between 1 and 500 then raise exception 'Cancellation reason required'; end if;
  select * into strict p from public.pending_funding_intents where id=p_intent and status='pending' for update;
  update public.pending_funding_intents set status='cancelled',cancelled_by=actor,
    cancelled_at=now(),cancellation_reason=btrim(p_reason) where id=p.id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'pending_funding_intent_cancelled','pending_funding_intents',p.id::text,
    jsonb_build_object('account_id',p.account_id,'amount',p.amount,'currency',p.currency,'reason',btrim(p_reason)),
    'success',now());
  return p.id;
end; $$;

-- A failed posting or audit rolls back this transition in the same transaction.
create function public.sync_funding_intent_decision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.status='approved' then
    update public.pending_funding_intents set status='settled',settled_at=now()
    where id=new.pending_intent_id and account_id=new.account_id and status='verification_pending';
  else
    update public.pending_funding_intents set status='pending',submitted_reference=null,
      submitted_evidence=null,submitted_by=null,submitted_at=null
    where id=new.pending_intent_id and account_id=new.account_id and status='verification_pending';
  end if;
  if not found then raise exception 'Pending funding intent not matched'; end if;
  return new;
end;
$$;
revoke all on function public.sync_funding_intent_decision() from public,anon,authenticated,service_role;
create trigger sync_funding_intent_decision after update of status on public.funding_reconciliations
  for each row when (new.pending_intent_id is not null and old.status='pending'
    and new.status in ('approved','rejected'))
  execute function public.sync_funding_intent_decision();

create or replace function public.reopen_rejected_pending_funding_intent(p_intent uuid,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); p public.pending_funding_intents%rowtype;
begin
  perform public.require_financial_operator();
  if length(btrim(coalesce(p_reason,''))) not between 1 and 500 then raise exception 'Reason required'; end if;
  select * into strict p from public.pending_funding_intents
    where id=p_intent and status='verification_pending' for update;
  if not exists(select from public.funding_reconciliations r where r.pending_intent_id=p.id and r.status='rejected') then
    raise exception 'Only an intent with a rejected reconciliation can be reopened';
  end if;
  update public.pending_funding_intents set status='pending',submitted_reference=null,
    submitted_evidence=null,submitted_by=null,submitted_at=null where id=p.id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'pending_funding_intent_reopened','pending_funding_intents',p.id::text,
    jsonb_build_object('account_id',p.account_id,'amount',p.amount,'currency',p.currency,'reason',btrim(p_reason)),
    'success',now());
  return p.id;
end; $$;

revoke all on function public.record_pending_funding_intent(uuid,numeric,text),
  public.admin_pending_funding_intents(uuid),public.member_pending_funding_summary(),
  public.submit_pending_funding_for_verification(uuid,text,text,text),
  public.cancel_pending_funding_intent(uuid,text),public.reopen_rejected_pending_funding_intent(uuid,text) from public,anon,authenticated;
grant execute on function public.record_pending_funding_intent(uuid,numeric,text),
  public.admin_pending_funding_intents(uuid),public.member_pending_funding_summary(),
  public.submit_pending_funding_for_verification(uuid,text,text,text),
  public.cancel_pending_funding_intent(uuid,text),public.reopen_rejected_pending_funding_intent(uuid,text) to authenticated;

commit;
