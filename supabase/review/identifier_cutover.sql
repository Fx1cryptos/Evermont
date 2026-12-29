-- REVIEW ONLY. PostgreSQL 17 target. Never place under migrations.
-- Requires identifier_authority.sql, independently attested inventory and named
-- operator access. The test harness alone commits in a disposable database.
begin;
set local search_path=pg_catalog;
set local lock_timeout='5s';
set local row_security=off;
lock table public.accounts,public.service_requests in access exclusive mode;
lock table evermont_identifiers.retired_inventory in share mode;
do $$
declare col smallint;
begin
  select attnum into strict col from pg_attribute where attrelid='public.accounts'::regclass
    and attname='account_number' and atttypid='text'::regtype and attnotnull and not atthasdef;
  if to_regprocedure('auth.uid()') is null or to_regclass('public.admin_roles') is null
    or not exists(select from pg_constraint where conrelid='public.accounts'::regclass
       and contype='u' and conkey=array[col] and not condeferrable)
    or exists(select from pg_constraint where confrelid='public.accounts'::regclass and col=any(confkey))
    or exists(select from pg_class where oid in ('public.accounts'::regclass,'public.service_requests'::regclass)
       and (relkind<>'r' or not relrowsecurity or relhassubclass))
    or (select count(*) from pg_trigger where tgrelid='public.accounts'::regclass and not tgisinternal)<>1
    or not exists(select from pg_trigger where tgrelid='public.accounts'::regclass
       and tgname='accounts_updated_at' and tgtype=19 and tgenabled in ('O','A'))
    or exists(select from pg_depend where refclassid='pg_class'::regclass
       and refobjid='public.accounts'::regclass and classid='pg_rewrite'::regclass)
    or exists(select from pg_proc where pronamespace='public'::regnamespace and
       (prosrc ~* 'account_number' or proname in ('balance_review','pending_balance_reviews',
         'balance_detail','member_pending_funding_summary','admin_pending_funding_intents',
         'create_member_checking_account','open_authorized_account')))
    or exists(select from public.accounts where account_number !~ '^[0-9]{1,17}$')
  then raise exception 'Reconcile account dependencies before conversion'; end if;
  -- Resolve all authorization columns before any conversion.
  perform user_id,role from public.admin_roles where false;
end $$;

-- No account number in the operator audit. Store the number mapping separately.
create table evermont_identifiers.operator_events(
  evidence_id uuid primary key references evermont_identifiers.authorizations,
  actor_id uuid not null, approved_by uuid not null, session_id uuid,
  database_login name not null default session_user,
  account_id uuid unique, event_time timestamptz not null default clock_timestamp(),
  check ((account_id is null) = (session_id is null))
);
alter table evermont_identifiers.operator_events enable row level security;
revoke all on evermont_identifiers.operator_events from public,anon,authenticated,service_role;
create unique index one_cutover on evermont_identifiers.operator_events((true)) where account_id is null;
do $$
declare approval evermont_identifiers.authorizations;
begin
  update evermont_identifiers.authorizations set used_at=clock_timestamp()
    where login_oid=session_user::regrole::oid and session_user not in ('postgres','service_role','authenticator','authenticated','anon')
      and used_at is null and revoked_at is null and expires_at>clock_timestamp()
    returning * into strict approval;
  if approval.retired_count<>(select count(*) from evermont_identifiers.retired_inventory)
    or exists(select from evermont_identifiers.retired_inventory where evidence_id<>approval.evidence_id)
  then raise exception 'Unreconciled history'; end if;
  insert into evermont_identifiers.operator_events(evidence_id,actor_id,approved_by)
    values(approval.evidence_id,approval.actor_id,approval.approved_by);
end $$;

-- Permanent tombstones deliberately survive account closure/deletion.
create table evermont_identifiers.reservations (
  number_text text primary key,
  account_id uuid not null,
  kind text not null check(kind in ('legacy','conversion','opening')),
  previous_number text unique,
  unique(account_id,number_text),
  foreign key(account_id,previous_number) references evermont_identifiers.reservations(account_id,number_text),
  recorded_at timestamptz not null default clock_timestamp(),
  evidence_id uuid not null references evermont_identifiers.operator_events,
  check ((kind='conversion') = (previous_number is not null)),
  check (number_text ~ '^[0-9]{1,17}$'),
  check (kind='legacy' or number_text ~ '^[1-9][0-9]{11}$')
);
alter table evermont_identifiers.reservations enable row level security;
revoke all on evermont_identifiers.reservations from public,anon,authenticated,service_role;

create unique index one_allocation on evermont_identifiers.reservations(account_id)
  where kind in ('opening','conversion');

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
    insert into evermont_identifiers.reservations(number_text,account_id,kind,previous_number,evidence_id)
      values(candidate,target,case when previous is null then 'opening' else 'conversion' end,previous,
        (select e.evidence_id from evermont_identifiers.operator_events e
          where e.account_id is not distinct from case when previous is null then target end))
      on conflict(number_text) do nothing;
    if found then return candidate; end if;
  end loop;
  raise exception 'Account number allocation unavailable';
end $$;
revoke all on function evermont_identifiers.allocate(uuid,text) from public,anon,authenticated,service_role;

insert into evermont_identifiers.reservations(number_text,account_id,kind,evidence_id)
  select number_text,account_id,'legacy',evidence_id from evermont_identifiers.retired_inventory;
create temporary table before_conversion on commit drop as
  select id,account_number,to_jsonb(a)-'account_number' as invariant from public.accounts a;
insert into evermont_identifiers.reservations(number_text,account_id,kind,evidence_id)
  select b.account_number,b.id,'legacy',e.evidence_id from pg_temp.before_conversion b
  cross join evermont_identifiers.operator_events e where e.account_id is null;

-- Keep the existing trigger enabled. Restore its timestamp in a later BEFORE
-- trigger under the exclusive lock and compare every non-identifier column.
create function evermont_identifiers.preserve_timestamp() returns trigger
language plpgsql set search_path='' as $$
begin new.updated_at:=old.updated_at; return new; end $$;
create trigger zz_preserve_timestamp before update on public.accounts
  for each row execute function evermont_identifiers.preserve_timestamp();
update public.accounts a set account_number=evermont_identifiers.allocate(a.id,a.account_number);
drop trigger zz_preserve_timestamp on public.accounts;
drop function evermont_identifiers.preserve_timestamp();
do $$
begin
  if exists (
    select from pg_temp.before_conversion b full join public.accounts a on a.id=b.id
    left join evermont_identifiers.reservations r on r.number_text=a.account_number
    where b.id is null or a.id is null or b.invariant is distinct from (to_jsonb(a)-'account_number')
      or r.account_id is distinct from b.id or r.previous_number is distinct from b.account_number
  ) then raise exception 'Conversion invariant failed'; end if;
end $$;

alter table public.accounts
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
    if new.balance is distinct from 0 or new.status is distinct from 'active' or not exists(
      select from evermont_identifiers.operator_events e
      join evermont_identifiers.authorizations a using(evidence_id)
      where e.account_id=new.id and a.member_id=new.user_id and a.currency=new.currency
        and a.account_type=new.account_type and e.actor_id=auth.uid()
    ) then raise insufficient_privilege; end if;
    new.account_number := evermont_identifiers.allocate(new.id,null);
  elsif new.user_id is distinct from old.user_id or new.id is distinct from old.id or new.account_number is distinct from old.account_number then
    raise exception 'Account identifiers are immutable';
  end if;
  return new;
end $$;
revoke all on function evermont_identifiers.assign_number() from public,anon,authenticated,service_role;

create trigger aa_assign_account_number before insert or update
on public.accounts for each row execute function evermont_identifiers.assign_number();

-- A verified gateway supplies auth.uid() and the signed session claims.
-- The private authorization issuer must attest a current Super Admin and revoke
-- unused approvals on role or session revocation. No approval issuer is exposed.
create function public.open_authorized_account(p_evidence uuid,p_member uuid,p_type text,p_currency text)
returns table(account_id uuid,account_number text,account_type text,currency text,balance numeric)
language plpgsql security definer set search_path='' as $$
declare
  claims jsonb:=nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  approval evermont_identifiers.authorizations;
  target uuid:=gen_random_uuid();
begin
  if claims->>'aal' is distinct from 'aal2' or auth.uid() is null
    or p_type not in ('checking','savings','money_market') or p_currency !~ '^[A-Z]{3}$'
    or not exists(select from public.admin_roles where user_id=auth.uid() and role='SUPER_ADMIN' for share)
  then raise insufficient_privilege; end if;
  update evermont_identifiers.authorizations a set used_at=clock_timestamp()
    where a.evidence_id=p_evidence and a.actor_id=auth.uid() and a.session_id=(claims->>'session_id')::uuid
      and a.member_id=p_member and a.account_type=p_type and a.currency=p_currency
      and a.expires_at>clock_timestamp() and a.used_at is null and a.revoked_at is null
    returning * into approval;
  if not found then raise insufficient_privilege; end if;
  insert into evermont_identifiers.operator_events(evidence_id,actor_id,approved_by,session_id,account_id)
    values(p_evidence,approval.actor_id,approval.approved_by,approval.session_id,target);
  return query insert into public.accounts as a(id,user_id,account_type,currency,balance,status)
    values(target,p_member,p_type,p_currency,0,'active')
    returning a.id,'••••'||right(a.account_number,4),a.account_type::text,a.currency::text,a.balance::numeric;
end $$;
revoke all on function public.open_authorized_account(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.open_authorized_account(uuid,uuid,text,text) to authenticated;

-- Table-level revocation alone leaves column ACLs behind. No browser or service
-- identity can open an account through direct DML. Unexpected inherited grants stop cutover.
revoke insert,update,delete,truncate on public.accounts from public,anon,authenticated,service_role;
do $$
declare cols text;
begin
  select string_agg(quote_ident(attname),',') into cols from pg_attribute
    where attrelid='public.accounts'::regclass and attnum>0 and not attisdropped;
  execute format('revoke insert(%s),update(%s) on public.accounts from public,anon,authenticated,service_role',cols,cols);
  if exists(select from pg_roles where rolname in ('anon','authenticated','service_role')
       and (has_any_column_privilege(oid,'public.accounts','INSERT,UPDATE')
         or has_table_privilege(oid,'public.accounts','DELETE,TRUNCATE')))
    or exists(select from pg_roles where rolname in ('anon','service_role')
       and has_function_privilege(oid,'public.open_authorized_account(uuid,uuid,text,text)','EXECUTE'))
  then raise exception 'Unexpected inherited privilege'; end if;
end $$;
create policy identifier_owner_only on public.accounts as restrictive
  for select to authenticated using (user_id=(select auth.uid()));

-- Member-facing projection. Check effective column grants, not just table ACLs.
alter table public.accounts add column account_suffix text
  generated always as (right(account_number,4)) stored;
revoke select on public.accounts from public,anon,authenticated,service_role;
revoke select(account_number) on public.accounts from public,anon,authenticated,service_role;
grant select(id,user_id,account_suffix,account_type,balance,currency,status,created_at,updated_at)
  on public.accounts to authenticated,service_role;
do $$
begin
  if exists(select from pg_roles where rolname in ('anon','authenticated','service_role')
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

create trigger preserve_operator_events before update or delete or truncate
on evermont_identifiers.operator_events for each statement execute function evermont_identifiers.keep_history();
revoke all on all functions in schema evermont_identifiers from public,anon,authenticated,service_role;
rollback;
