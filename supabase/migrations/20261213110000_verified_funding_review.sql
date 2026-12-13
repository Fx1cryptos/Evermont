-- Verified funding workflow: maker submits, a different Super Admin verifies
-- settlement evidence, and a different Super Admin approves the atomic ledger post.
begin;

create table if not exists public.funding_reconciliations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  reference text not null check(reference=upper(btrim(reference)) and length(reference) between 1 and 180),
  amount numeric(12,2) not null check(amount>0 and amount<>'NaN'::numeric),
  currency text not null,
  evidence text not null check(length(btrim(evidence)) between 1 and 500),
  reason text not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  decided_by uuid references public.profiles(id),
  decided_at timestamptz
);
create unique index if not exists funding_reference_once
  on public.funding_reconciliations(reference) where status<>'rejected';

create table if not exists public.verified_funding_receipts (
  reference text primary key check(reference=upper(btrim(reference))),
  account_id uuid not null references public.accounts(id),
  currency text not null,
  amount numeric(12,2) not null check(amount>0 and amount<>'NaN'::numeric),
  evidence text not null,
  verified_by uuid not null references public.profiles(id),
  verification_note text not null,
  verified_at timestamptz not null default now()
);

-- Upgrade installations that previously applied the reviewed draft schema.
alter table public.verified_funding_receipts
  add column if not exists verified_by uuid references public.profiles(id);
alter table public.verified_funding_receipts
  add column if not exists verification_note text;
do $$
begin
  if not exists(select 1 from pg_constraint where conname='verified_receipt_note_length'
    and conrelid='public.verified_funding_receipts'::regclass) then
    alter table public.verified_funding_receipts
      add constraint verified_receipt_note_length
      check (verification_note is null or length(btrim(verification_note)) between 10 and 1000);
  end if;
end $$;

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
    'requests',coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('verified',exists(select from public.verified_funding_receipts v where v.reference=r.reference and v.account_id=r.account_id),'verified_by',(select v.verified_by::text from public.verified_funding_receipts v where v.reference=r.reference and v.account_id=r.account_id)) order by r.created_at desc) from public.funding_reconciliations r where account_id=a.id),'[]'),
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
  if actor is null or not exists(select from public.admin_roles where user_id=actor and role='SUPER_ADMIN') then
    raise insufficient_privilege;
  end if;
  if length(btrim(coalesce(p_verification_note,''))) not between 10 and 1000 then
    raise exception 'Describe the independent settlement source checked';
  end if;
  select * into strict r from public.funding_reconciliations
    where id=p_request and account_id=p_account and status='pending' for update;
  if r.created_by=actor then raise exception 'Independent verifier must differ from request creator'; end if;
  if exists(select from public.verified_funding_receipts where reference=r.reference) then
    raise exception 'Settlement reference has already been verified';
  end if;
  insert into public.verified_funding_receipts(reference,account_id,currency,amount,evidence,verified_by,verification_note)
  values(r.reference,r.account_id,r.currency,r.amount,r.evidence,actor,btrim(p_verification_note));
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(actor,'funding_settlement_independently_verified','funding_reconciliations',r.id::text,
    jsonb_build_object('account_id',r.account_id,'reference',r.reference,'amount',r.amount,'currency',r.currency,
      'evidence_id',r.evidence,'verification_note',btrim(p_verification_note),'request_created_by',r.created_by),
    'success',now());
  return r.reference;
end; $$;

-- Keep the posting RPC available even if an earlier ledger migration was
-- skipped in an environment. All account/ledger/audit writes remain atomic.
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
  if not exists(select 1 from public.admin_roles where user_id=auth.uid() and role in ('SUPER_ADMIN','ADMIN')) then
    raise exception 'ledger posting is restricted to authorized staff' using errcode='42501';
  end if;
  if p_status is distinct from 'completed' then raise exception 'only completed entries can post'; end if;
  if p_reference_id is null or length(btrim(p_reference_id)) not between 1 and 180 then raise exception 'posting reference required'; end if;
  if p_amount is null or p_amount<=0 or p_amount='NaN'::numeric then raise exception 'amount must be positive and finite'; end if;
  if p_entry_type not in ('deposit','withdrawal','transfer','fee','interest','opening_balance') then raise exception 'invalid entry type'; end if;
  if p_description is null or length(btrim(p_description)) not between 1 and 500 then raise exception 'description required'; end if;

  select balance into v_current_balance from public.accounts
    where id=p_account_id and user_id=p_member_id and status='active' for update;
  if v_current_balance is null then raise exception 'active account not found'; end if;

  if p_entry_type in ('withdrawal','fee','transfer') then
    v_next_balance:=v_current_balance-p_amount; v_debit:=p_amount; v_credit:=null;
  else
    v_next_balance:=v_current_balance+p_amount; v_debit:=null; v_credit:=p_amount;
  end if;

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

revoke all on function public.create_ledger_entry(uuid,uuid,text,text,numeric,text,text,text) from public,anon,authenticated;
grant execute on function public.create_ledger_entry(uuid,uuid,text,text,numeric,text,text,text) to authenticated;

create or replace function public.balance_decision(
  p_account uuid,p_action text,p_reason text,p_request uuid default null,
  p_reference text default null,p_amount numeric default null,p_evidence text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a public.accounts%rowtype; r public.funding_reconciliations%rowtype;
  prior jsonb; final_balance numeric;
begin
  if actor is null or not exists(select from public.admin_roles where user_id=actor and role='SUPER_ADMIN' for share) then
    raise insufficient_privilege;
  end if;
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
        where v.reference=r.reference and v.account_id=a.id and v.amount=r.amount
          and v.currency=a.currency and v.evidence=r.evidence and v.verified_by<>r.created_by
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
  if new.entry_type in ('withdrawal','transfer') and new.status='completed' and new.balance_after<0
     and not (new.category is not distinct from 'reversal' and exists(
       select from public.ledger_entries l
       where new.reference_id='reversal:'||l.id::text and l.member_id=new.member_id
         and l.account_id=new.account_id and l.status='completed' and l.category<>'reversal'
         and l.credit=new.amount and coalesce(l.debit,0)=0
     )) then raise exception 'Insufficient recorded funds'; end if;

  if new.entry_type not in ('deposit','opening_balance') then return new; end if;
  if new.category='reversal' and exists(
    select from public.ledger_entries l
    where new.reference_id='reversal:'||l.id::text and l.account_id=new.account_id
      and l.member_id=new.member_id and l.status='completed' and l.category<>'reversal'
      and l.amount=new.amount and l.debit=new.amount and coalesce(l.credit,0)=0
      and exists(select from public.admin_roles where user_id=auth.uid() and role in ('ADMIN','SUPER_ADMIN'))
  ) then return new; end if;

  if new.category is distinct from 'external_settlement' or not exists(
    select from public.funding_reconciliations r
    join public.verified_funding_receipts v using(reference)
    join public.accounts a on a.id=r.account_id
    where r.status='approved' and r.reference=new.reference_id and r.account_id=new.account_id
      and a.user_id=new.member_id and r.amount=new.amount and r.amount=v.amount
      and r.account_id=v.account_id and r.currency=v.currency and r.currency=a.currency
      and r.evidence=v.evidence and v.verified_by<>r.created_by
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

commit;
