-- Super Admin member-account opening with database-enforced authorization.
-- This migration creates accounts at a zero balance only. Funding is a separate,
-- verified and independently approved ledger workflow.
begin;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id),
  action text not null,
  resource_type text not null,
  resource_id text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'success' check (status in ('success','failure')),
  timestamp timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from public, anon, authenticated;
grant select on public.audit_logs to authenticated;
drop policy if exists audit_logs_super_admin_read on public.audit_logs;
create policy audit_logs_super_admin_read on public.audit_logs
  for select to authenticated
  using (exists (
    select 1 from public.admin_roles ar
    where ar.user_id = auth.uid() and ar.role = 'SUPER_ADMIN'
  ));

create sequence if not exists public.account_number_sequence
  as bigint minvalue 100000000000 maxvalue 999999999999
  start with 100000000000 no cycle;

create or replace function public.guard_account_opening()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_actor text;
begin
  v_actor := current_setting('app.account_opening_actor', true);
  if v_actor is null or v_actor = '' or v_actor is distinct from auth.uid()::text
     or not exists (
       select 1 from public.admin_roles
       where user_id = auth.uid() and role = 'SUPER_ADMIN'
     ) then
    raise exception 'Account creation requires an authenticated Super Admin'
      using errcode = '42501';
  end if;
  if new.balance <> 0 or new.account_type not in ('checking','savings','money_market')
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
  if v_actor is null or not exists (
    select 1 from public.admin_roles
    where user_id = v_actor and role = 'SUPER_ADMIN'
  ) then
    raise exception 'Super Admin access required' using errcode = '42501';
  end if;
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

commit;
