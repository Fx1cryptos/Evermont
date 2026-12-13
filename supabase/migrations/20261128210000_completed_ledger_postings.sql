-- Requires the existing unique constraint on ledger_entries(reference_id).
begin;

-- The ledger posting RPC records an audit event in the same transaction.
-- Keep this prerequisite here so fresh migration runs do not depend on a
-- later application migration to create the audit table.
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


-- A duplicate must fail atomically even if two different accounts post the same
-- reference concurrently. Refuse installation on a divergent schema.
do $$
begin
  if has_function_privilege('authenticated','public.set_admin_role(uuid,text)','execute')
     or has_function_privilege('anon','public.set_admin_role(uuid,text)','execute') then
    raise exception 'Apply the reviewed staff-role ACL migration first';
  end if;
  if not exists (
    select from pg_catalog.pg_index i join pg_catalog.pg_attribute a
      on a.attrelid=i.indrelid and a.attnum=i.indkey[0]
    where i.indrelid='public.ledger_entries'::regclass and a.attname='reference_id'
      and i.indisunique and i.indisvalid and i.indisready and i.indnkeyatts=1 and i.indpred is null
  ) then raise exception 'A unique ledger reference index is required'; end if;
end; $$;

create or replace function public.create_ledger_entry(
  p_account_id uuid,
  p_member_id uuid,
  p_reference_id text,
  p_entry_type text,
  p_amount numeric,
  p_description text,
  p_category text default 'general',
  p_status text default 'completed'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_current_balance numeric(12,2);
  v_next_balance numeric(12,2);
  v_debit numeric(12,2);
  v_credit numeric(12,2);
begin
  -- Require a verified staff identity so the audit row can retain its actor.
  if not exists (select 1 from public.admin_roles where user_id = auth.uid()
                 and role in ('SUPER_ADMIN', 'ADMIN')) then
    raise exception 'ledger posting is restricted to authorized staff' using errcode = '42501';
  end if;

  -- This RPC posts settled funds only. A reversal requires a distinct,
  -- authorized compensating posting; changing a status is not a reversal.
  if p_status is distinct from 'completed' then
    raise exception 'only completed entries can post' using errcode = '22023';
  end if;
  if nullif(btrim(p_reference_id), '') is null then
    raise exception 'posting reference required' using errcode = '22023';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  if p_entry_type not in ('deposit', 'withdrawal', 'transfer', 'fee', 'interest', 'opening_balance') then
    raise exception 'invalid entry type';
  end if;

  select balance
    into v_current_balance
  from public.accounts
  where id = p_account_id and user_id = p_member_id
  for update;

  if v_current_balance is null then
    raise exception 'account not found';
  end if;

  if p_entry_type in ('withdrawal', 'fee', 'transfer') then
    v_next_balance := v_current_balance - p_amount;
    v_debit := p_amount;
    v_credit := null;
  elsif p_entry_type in ('deposit', 'interest', 'opening_balance') then
    v_next_balance := v_current_balance + p_amount;
    v_debit := null;
    v_credit := p_amount;
  else
    raise exception 'invalid entry type';
  end if;

  insert into public.ledger_entries (
    account_id,
    member_id,
    reference_id,
    entry_type,
    amount,
    debit,
    credit,
    description,
    category,
    status,
    balance_after,
    created_at,
    updated_at
  )
  values (
    p_account_id,
    p_member_id,
    p_reference_id,
    p_entry_type,
    p_amount,
    v_debit,
    v_credit,
    p_description,
    p_category,
    p_status,
    v_next_balance,
    now(),
    now()
  );

  update public.accounts
  set balance = v_next_balance,
      updated_at = now()
  where id = p_account_id;

  insert into public.audit_logs (
    staff_id,
    action,
    resource_type,
    resource_id,
    details,
    status,
    timestamp
  )
  values (
    auth.uid(),
    'ledger_entry_created',
    'ledger_entries',
    p_reference_id,
    jsonb_build_object(
      'account_id', p_account_id,
      'member_id', p_member_id,
      'entry_type', p_entry_type,
      'amount', p_amount,
      'description', p_description,
      'balance_after', v_next_balance
    ),
    'success',
    now()
  );

  return jsonb_build_object(
    'account_id', p_account_id,
    'member_id', p_member_id,
    'reference_id', p_reference_id,
    'entry_type', p_entry_type,
    'amount', p_amount,
    'balance_after', v_next_balance
  );
end;
$$;

revoke all on function public.create_ledger_entry(uuid, uuid, text, text, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.create_ledger_entry(uuid, uuid, text, text, numeric, text, text, text) to authenticated;

commit;
