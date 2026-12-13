-- Pending funding intents are informational only until independently verified and approved.
-- ADMIN receives operational coordination access; financial posting still requires distinct staff actors.
begin;

create table if not exists public.pending_funding_intents (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  member_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  reason text not null check (length(btrim(reason)) between 1 and 500),
  status text not null default 'pending'
    check (status in ('pending','verification_pending','settled','cancelled')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  submitted_reference text,
  submitted_evidence text,
  submitted_by uuid references public.profiles(id),
  submitted_at timestamptz,
  settled_at timestamptz,
  cancelled_by uuid references public.profiles(id),
  cancelled_at timestamptz,
  cancellation_reason text
);
create index if not exists pending_funding_member_status_idx
  on public.pending_funding_intents(member_id,status,created_at desc);
create index if not exists pending_funding_account_status_idx
  on public.pending_funding_intents(account_id,status,created_at desc);
alter table public.pending_funding_intents enable row level security;
revoke all on public.pending_funding_intents from public,anon,authenticated,service_role;

alter table public.funding_reconciliations
  add column if not exists pending_intent_id uuid references public.pending_funding_intents(id);
create unique index if not exists funding_reconciliation_pending_intent_once
  on public.funding_reconciliations(pending_intent_id) where pending_intent_id is not null;

-- Extend the operational role checks in existing, database-enforced RPCs and guards.
-- The function bodies are retained; only exact Super Admin role predicates are widened.
do $$
declare item record; definition text; changed text;
begin
  for item in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname in (
        'guard_account_opening','search_account_opening_members','create_member_checking_account',
        'balance_review','pending_balance_reviews','balance_detail',
        'verify_funding_receipt','balance_decision','guard_verified_funding'
      )
  loop
    definition := pg_get_functiondef(item.oid);
    changed := replace(definition, 'role = ''SUPER_ADMIN''', 'role in (''SUPER_ADMIN'',''ADMIN'')');
    changed := replace(changed, 'role=''SUPER_ADMIN''', 'role in (''SUPER_ADMIN'',''ADMIN'')');
    if changed <> definition then execute changed; end if;
  end loop;
end $$;

-- ADMIN may read the operational audit trail; role assignment/security remains separate.
drop policy if exists audit_logs_super_admin_read on public.audit_logs;
drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs
  for select to authenticated
  using (exists (
    select 1 from public.admin_roles ar
    where ar.user_id=auth.uid() and ar.role in ('SUPER_ADMIN','ADMIN')
  ));

create or replace function public.record_pending_funding_intent(
  p_account uuid, p_amount numeric, p_reason text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a public.accounts%rowtype; intent_id uuid;
begin
  if actor is null or not exists(
    select from public.admin_roles where user_id=actor and role in ('SUPER_ADMIN','ADMIN')
  ) then raise insufficient_privilege; end if;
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
    select from public.admin_roles where user_id=auth.uid() and role in ('SUPER_ADMIN','ADMIN')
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
  if actor is null or not exists(
    select from public.admin_roles where user_id=actor and role in ('SUPER_ADMIN','ADMIN')
  ) then raise insufficient_privilege; end if;
  if length(btrim(coalesce(p_reference,''))) not between 1 and 180
     or length(btrim(coalesce(p_evidence,''))) not between 1 and 500
     or length(btrim(coalesce(p_reason,''))) not between 1 and 500 then
    raise exception 'Settlement reference, evidence identifier, and reason are required at verification time';
  end if;
  select * into strict p from public.pending_funding_intents where id=p_intent and status='pending' for update;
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
  if actor is null or not exists(
    select from public.admin_roles where user_id=actor and role in ('SUPER_ADMIN','ADMIN')
  ) then raise insufficient_privilege; end if;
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

-- On approval, the existing verified-funding function posts to the real ledger atomically.
-- Link the corresponding informational intent to that successful settlement.
do $$
declare definition text; changed text;
begin
  select pg_get_functiondef('public.balance_decision(uuid,text,text,uuid,text,numeric,text)'::regprocedure)
    into definition;
  changed := replace(definition,
    'perform public.create_ledger_entry(a.id,a.user_id,r.reference,''deposit'',r.amount,p_reason,''external_settlement'',''completed'');',
    'perform public.create_ledger_entry(a.id,a.user_id,r.reference,''deposit'',r.amount,p_reason,''external_settlement'',''completed'');' || E'\n      update public.pending_funding_intents set status=''settled'',settled_at=now() where id=r.pending_intent_id;');
  changed := replace(changed,
    'update public.funding_reconciliations' || E'\n        set status=''rejected'',decided_by=actor,decided_at=now() where id=r.id returning * into r;',
    'update public.funding_reconciliations' || E'\n        set status=''rejected'',decided_by=actor,decided_at=now() where id=r.id returning * into r;' || E'\n      if r.pending_intent_id is not null then update public.pending_funding_intents set status=''pending'',submitted_reference=null,submitted_evidence=null,submitted_by=null,submitted_at=null where id=r.pending_intent_id; end if;');
  if changed=definition then raise exception 'Could not attach pending intent settlement update to balance_decision'; end if;
  execute changed;
end $$;


-- Require three distinct actors for maker, settlement verifier, and final approver.
do $$
declare definition text; changed text;
begin
  select pg_get_functiondef('public.balance_decision(uuid,text,text,uuid,text,numeric,text)'::regprocedure) into definition;
  changed := replace(definition,'v.verified_by<>r.created_by','v.verified_by<>r.created_by and v.verified_by<>actor');
  if changed=definition then raise exception 'Could not enforce separate funding verifier and approver'; end if;
  execute changed;

  select pg_get_functiondef('public.guard_verified_funding()'::regprocedure) into definition;
  changed := replace(definition,'v.verified_by<>r.created_by','v.verified_by<>r.created_by and v.verified_by<>r.decided_by');
  if changed=definition then raise exception 'Could not enforce separate ledger funding verifier and approver'; end if;
  execute changed;
end $$;

create or replace function public.reopen_rejected_pending_funding_intent(p_intent uuid,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); p public.pending_funding_intents%rowtype;
begin
  if actor is null or not exists(
    select from public.admin_roles where user_id=actor and role in ('SUPER_ADMIN','ADMIN')
  ) then raise insufficient_privilege; end if;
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
