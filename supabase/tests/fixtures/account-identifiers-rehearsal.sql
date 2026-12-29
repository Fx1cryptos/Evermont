-- DISPOSABLE FIXTURE ONLY. Not a production migration. No live RPC is approved.
-- This script requires the synthetic fixture and independently reconciled history.
-- REVIEW ONLY: rehearse on a disposable copy. Intentionally ends in ROLLBACK.
-- Requires signed-off dependency inventory, exclusive maintenance window,
-- pre-cutover backup, December financial authorization and service_requests.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
set local row_security = off;
do $$
begin
  if to_regclass('pg_temp.fixture_approval') is null or to_regclass('pg_temp.retired_numbers') is null then
    raise exception 'Missing historical inventory or contract evidence';
  end if;
  if (select count(*) from pg_temp.fixture_approval) <> 1 or not exists(
    select from pg_temp.fixture_approval where contracts_verified is true and history_verified is true
      and retired_count=(select count(*) from pg_temp.retired_numbers)
  ) then raise exception 'Incomplete inventory or contract evidence'; end if;
end $$;
lock table public.accounts in access exclusive mode;

do $$
declare
  col smallint;
begin
  select attnum into strict col from pg_attribute
    where attrelid='public.accounts'::regclass and attname='account_number'
      and atttypid='text'::regtype and attnotnull and not attisdropped;
  if not exists (select from pg_constraint where conrelid='public.accounts'::regclass
      and contype='u' and conkey=array[col] and not condeferrable)
    or exists (select from pg_constraint where confrelid='public.accounts'::regclass and col=any(confkey))
    or exists (select from pg_trigger where tgrelid='public.accounts'::regclass and not tgisinternal
      and tgname not in ('accounts_super_admin_opening_guard','preserve_account_identity'))
    or exists (select from pg_rewrite where ev_class='public.accounts'::regclass)
    or not exists (select from pg_class where oid='public.accounts'::regclass
      and relrowsecurity and relkind='r' and not relhassubclass)
    or not exists (select from pg_trigger where tgrelid='public.accounts'::regclass
      and tgname='accounts_super_admin_opening_guard' and tgenabled in ('O','A')
      and tgfoid='public.guard_account_opening()'::regprocedure)
    or not exists(select from pg_trigger where tgrelid='public.accounts'::regclass
      and tgname='accounts_super_admin_opening_guard' and tgtype=7 and tgqual is null)
    or to_regprocedure('public.require_financial_operator()') is null
    or to_regprocedure('public.create_member_checking_account(uuid,text)') is null
    or to_regclass('public.audit_logs') is null
    or (select count(*) from pg_proc where pronamespace='public'::regnamespace
          and proname in ('balance_review','pending_balance_reviews','balance_detail',
                          'admin_pending_funding_intents','member_pending_funding_summary')) <> 5
    or exists (select from pg_proc p where p.pronamespace='public'::regnamespace
      and p.prosrc ~* 'account_number'
      and p.oid <> 'public.create_member_checking_account(uuid,text)'::regprocedure
      and p.oid <> 'public.balance_review(text)'::regprocedure
      and p.oid <> 'public.pending_balance_reviews(integer)'::regprocedure
      and p.oid <> 'public.balance_detail(uuid,integer)'::regprocedure
      and p.oid <> 'public.admin_pending_funding_intents(uuid)'::regprocedure
      and p.oid <> 'public.member_pending_funding_summary()'::regprocedure
      and p.oid <> 'public.guard_account_opening()'::regprocedure)
    or exists (select from pg_depend d where d.refclassid='pg_class'::regclass
      and d.refobjid='public.accounts'::regclass and d.classid='pg_rewrite'::regclass)
    or exists (select from pg_roles where rolname in ('anon','authenticated','service_role')
      and (has_table_privilege(oid,'public.accounts','INSERT,UPDATE,DELETE,TRUNCATE')
        or has_any_column_privilege(oid,'public.accounts','INSERT,UPDATE')))
    or exists(select from public.accounts where account_number !~ '^[0-9]{1,17}$')
  then raise exception 'Unreviewed account dependency, legacy format or missing authorization/audit prerequisite'; end if;
end $$;

create schema evermont_identifiers;
revoke all on schema evermont_identifiers from public,anon,authenticated,service_role;

-- Permanent tombstones deliberately survive account closure/deletion.
create table evermont_identifiers.reservations (
  number_text text primary key,
  account_id uuid not null,
  kind text not null check(kind in ('legacy','conversion','opening')),
  previous_number text unique,
  unique(account_id,number_text),
  foreign key(account_id,previous_number) references evermont_identifiers.reservations(account_id,number_text),
  recorded_at timestamptz not null default clock_timestamp(),
  database_login name not null,
  actor_id uuid not null,
  auth_session_id uuid not null,
  approval_id uuid,
  check ((kind='opening') = (approval_id is null)),
  check ((kind='conversion') = (previous_number is not null)),
  check (number_text ~ '^[0-9]{1,17}$'),
  check (kind='legacy' or number_text ~ '^[1-9][0-9]{11}$')
);
alter table evermont_identifiers.reservations enable row level security;
revoke all on evermont_identifiers.reservations from public,anon,authenticated,service_role;

create unique index one_allocation on evermont_identifiers.reservations(account_id)
  where kind in ('opening','conversion');

-- Synthetic trusted gateway + independent authorization register, NOT a
-- production identity source. Claims must never come from arbitrary SQL clients.
create function evermont_identifiers.stamp_operator() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_financial_operator();
  new.database_login := session_user;
  new.actor_id := auth.uid();
  new.auth_session_id := (current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid;
  if new.actor_id is null or new.auth_session_id is null then
    raise exception 'Missing authenticated operator session';
  end if;
  if not exists (
    select from fixture_authority.operator_sessions s
      where s.actor_id=new.actor_id and s.session_id=new.auth_session_id
        and s.expires_at>clock_timestamp() and s.revoked_at is null
      for share
  ) then raise exception 'Operator session not attested'; end if;
  new.approval_id := null;
  if new.kind <> 'opening' then
    select a.evidence_id into new.approval_id from fixture_authority.approvals a
      where a.actor_id=new.actor_id and a.session_id=new.auth_session_id
        and a.database_login=session_user and a.expires_at>clock_timestamp()
      for share;
    if not found then raise exception 'No independent conversion approval'; end if;
  end if;
  return new;
end $$;
revoke all on function evermont_identifiers.stamp_operator() from public,anon,authenticated,service_role;
create trigger attributed_reservation before insert on evermont_identifiers.reservations
  for each row execute function evermont_identifiers.stamp_operator();

-- First 48 random bits of a v4 UUID exclude version/variant bits.
-- 312 complete blocks of 900 billion; reject the incomplete tail.
create function evermont_identifiers.allocate(target uuid, previous text)
returns text language plpgsql volatile security definer set search_path='' as $$
declare
  sample bigint;
  candidate text;
begin
  for attempt in 1..64 loop
    sample := ('x'||left(replace(pg_catalog.gen_random_uuid()::text,'-',''),12))::bit(48)::bigint;
    if sample >= 280800000000000 then continue; end if;
    candidate := (100000000000 + sample % 900000000000)::text;
    insert into evermont_identifiers.reservations(number_text,account_id,kind,previous_number)
      values(candidate,target,case when previous is null then 'opening' else 'conversion' end,previous)
      on conflict(number_text) do nothing;
    if found then return candidate; end if;
  end loop;
  raise exception 'Account number allocation unavailable';
end $$;
revoke all on function evermont_identifiers.allocate(uuid,text) from public,anon,authenticated,service_role;

-- Retired UUIDs must be available for evidence. Never guess ownership.
insert into evermont_identifiers.reservations(number_text,account_id,kind)
  select number_text,account_id,'legacy' from pg_temp.retired_numbers;

create temporary table before_conversion on commit drop as
  select id,account_number,to_jsonb(a)-'account_number' as invariant from public.accounts a;
insert into evermont_identifiers.reservations(number_text,account_id,kind)
  select account_number,id,'legacy' from pg_temp.before_conversion;
update public.accounts a set account_number=evermont_identifiers.allocate(a.id,a.account_number);
do $$
begin
  if exists (
    select from pg_temp.before_conversion b full join public.accounts a on a.id=b.id
    left join evermont_identifiers.reservations r on r.number_text=a.account_number
    where b.id is null or a.id is null or b.invariant is distinct from (to_jsonb(a)-'account_number')
      or r.account_id is distinct from b.id or r.previous_number is distinct from b.account_number
  ) then raise exception 'Conversion invariant failed'; end if;
end $$;

alter table public.accounts alter column account_number drop default,
  add constraint evermont_number_format check (account_number ~ '^[1-9][0-9]{11}$');

create function evermont_identifiers.assign_number() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.account_number is not null then
      raise exception 'Explicit account numbers are not accepted';
    end if;
    if exists(select from evermont_identifiers.reservations where account_id=new.id) then
      raise exception 'Account UUID already reserved';
    end if;
    new.account_number := evermont_identifiers.allocate(new.id,null);
  elsif new.id is distinct from old.id or new.account_number is distinct from old.account_number then
    raise exception 'Account identifiers are immutable';
  end if;
  return new;
end $$;
revoke all on function evermont_identifiers.assign_number() from public,anon,authenticated,service_role;
-- Same-event BEFORE ROW triggers execute in name order. Run before the existing guard.
create trigger aa_assign_account_number before insert or update
on public.accounts for each row execute function evermont_identifiers.assign_number();

-- Test-only representation of the repository checking contract.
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

  v_account_id := gen_random_uuid();
  perform set_config('app.account_opening_actor', v_actor::text, true);

  insert into public.accounts(id,user_id,account_type,balance,currency,status)
  values(v_account_id,p_member_id,'checking',0,v_currency,'active')
  returning accounts.account_number into v_account_number;

  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status,timestamp)
  values(
    v_actor,'member_checking_account_opened','accounts',v_account_id::text,
    jsonb_build_object('member_id',p_member_id,'account_last4',right(v_account_number,4),
                       'account_type','checking','currency',v_currency,'opening_balance',0),
    'success',now()
  );

  perform set_config('app.account_opening_actor','',true);
  return query select v_account_id,'••••'||right(v_account_number,4),'checking'::text,v_currency,0::numeric;
exception when others then
  perform set_config('app.account_opening_actor','',true);
  raise;
end;
$$;

revoke all on function public.create_member_checking_account(uuid,text) from public,anon,service_role;
grant execute on function public.create_member_checking_account(uuid,text) to authenticated;

-- Member-facing projection. Check effective column grants, not just table ACLs.
alter table public.accounts add column account_suffix text
  generated always as (right(account_number,4)) stored;
revoke select on public.accounts from public,anon,authenticated;
revoke select(account_number) on public.accounts from public,anon,authenticated;
grant select(id,user_id,account_suffix,account_type,balance,currency,status,created_at,updated_at)
  on public.accounts to authenticated;
do $$
begin
  if exists(select from pg_roles where rolname in ('anon','authenticated')
     and has_column_privilege(oid,'public.accounts','account_number','SELECT'))
  then raise exception 'Inherited account number access remains'; end if;
end $$;

-- This release cannot activate either rail, even if verification is recorded.
create table evermont_identifiers.institution_routing (
  institution_id text primary key check (institution_id='evermont'),
  institution_name text not null,
  official_aba text check (official_aba ~ '^[0-9]{9}$' and official_aba <> '000000000'),
  verification text not null default 'pending' check (verification in ('pending','verified','revoked')),
  effective_date date,
  evidence_ref uuid,
  ach_enabled boolean not null default false,
  wire_enabled boolean not null default false,
  check (verification <> 'verified' or
    (official_aba is not null and effective_date is not null and evidence_ref is not null)),
  constraint rails_locked_pending_separate_release check (not ach_enabled and not wire_enabled)
);
alter table evermont_identifiers.institution_routing enable row level security;
revoke all on evermont_identifiers.institution_routing from public,anon,authenticated,service_role;
insert into evermont_identifiers.institution_routing(institution_id,institution_name)
values('evermont','Evermont Credit Union');

-- Preserve historical requests; block new external requests even under existing permissive policies.
alter table public.service_requests enable row level security;
create policy external_rails_closed on public.service_requests as restrictive
  for insert to public with check (service_type not in ('ach','wire'));

-- Check final row values, including changes from other BEFORE triggers.
-- A historical external type may persist but can never be introduced or changed.
create function evermont_identifiers.guard_request_type() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.service_type is null or new.service_type not in ('mobile_deposit','check_deposit') then
      raise exception 'External requests disabled';
    end if;
  elsif old.service_type is distinct from new.service_type then
    raise exception 'Request type is immutable';
  end if;
  return new;
end $$;
revoke all on function evermont_identifiers.guard_request_type() from public,anon,authenticated,service_role;
create trigger preserve_request_type after insert or update on public.service_requests
  for each row execute function evermont_identifiers.guard_request_type();
alter table public.service_requests enable always trigger preserve_request_type;

create function evermont_identifiers.keep_history() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  raise exception 'Identifier history is append-only';
end $$;
revoke all on function evermont_identifiers.keep_history() from public,anon,authenticated,service_role;
create trigger preserve_reservations before update or delete or truncate
on evermont_identifiers.reservations for each statement execute function evermont_identifiers.keep_history();

-- REPORT_CONTRACTS
rollback;
