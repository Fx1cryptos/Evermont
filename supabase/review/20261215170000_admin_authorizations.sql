-- Replaces the unpublished gift draft. Never install over another authorization implementation.
begin;
-- Review only. Requires the repository ledger, audit and account contracts, not present in the supplied production catalog.
create function public.require_admin_assurance() returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
  if auth.uid() is null or auth.jwt()->>'aal' is distinct from 'aal2' or not exists (
    select from jsonb_array_elements(auth.jwt()->'amr') factor
    where factor->>'method' in ('totp','phone','webauthn') and (factor->>'timestamp')::bigint
      between extract(epoch from statement_timestamp())-300 and extract(epoch from statement_timestamp())
  ) or (select count(*) from public.admin_roles where user_id=auth.uid())<>1 then
    raise exception 'Recent MFA and unique staff role required' using errcode='42501';
  end if;
end; $$;
revoke all on function public.require_admin_assurance() from public,anon,authenticated,service_role;
revoke execute on function public.create_member_checking_account(uuid,text) from public,anon,authenticated,service_role;
do $$
begin
  if to_regclass('public.welcome_gifts') is not null or to_regclass('public.authorization_requests') is not null then
    raise exception 'Existing awards or authorizations require manual reconciliation';
  end if;
  if exists (select from pg_class where oid in ('public.profiles'::regclass,'public.admin_roles'::regclass,
    'public.audit_logs'::regclass,'public.ledger_entries'::regclass,'public.accounts'::regclass) and not relrowsecurity)
    or not exists (select from pg_policies where schemaname='public' and tablename='admin_roles' and policyname='admin_roles_select_own')
    or to_regprocedure('public.submit_pending_funding_for_verification(uuid,text,text,text)') is null then
    raise exception 'Staff RLS or verified funding prerequisite missing';
  end if;
end; $$;

-- The existing self-service policy still governs a staff member's own profile.
create policy operations_profile_read_only on public.profiles as restrictive for update to authenticated
  using (id=auth.uid() or exists (select from public.admin_roles where user_id=auth.uid() and role in ('ADMIN','SUPER_ADMIN')));
revoke insert,update,delete,truncate on public.admin_roles,public.ledger_entries,public.accounts from public,anon,authenticated;
revoke all on function public.set_admin_role(uuid,text), public.reverse_completed_ledger_entry(uuid,text),
  public.create_ledger_entry(uuid,uuid,text,text,numeric,text,text,text) from public,anon,authenticated;

-- Policy versions, role assignments, awards and compensating entries share one decision queue.
create table public.admin_authorizations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('policy','gift','role','opening','reversal')),
  member_id uuid references public.profiles(id),
  account_id uuid references public.accounts(id), original_reference text, original_debit numeric, original_credit numeric,
  ledger_id uuid references public.ledger_entries(id),
  policy_id uuid references public.admin_authorizations(id),
  version integer unique,
  criteria text[], evidence text[],
  previous_role text, requested_role text,
  amount numeric(12,2), currency text, classification text,
  reference text not null check(length(btrim(reference)) between 1 and 500 and reference ~ '[[:alnum:]]'),
  requested_by uuid not null references public.profiles(id) check(requested_by<>member_id),
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
  reviewed_by uuid references public.profiles(id), check(reviewed_by not in (requested_by,member_id) or (status='cancelled' and reviewed_by=requested_by)),
  reviewed_at timestamptz, decision_note text,
  check (kind<>'gift' or (member_id is not null and policy_id is not null and evidence is not null
    and amount is not distinct from 1000 and currency is not distinct from 'USD'
    and classification is not distinct from 'non_withdrawable')),
  check (case when status='pending' then reviewed_by is null and reviewed_at is null and decision_note is null
    else reviewed_by is not null and reviewed_at is not null and decision_note is not null
      and length(btrim(decision_note)) between 1 and 500 and decision_note ~ '[[:alnum:]]' end)
);
create unique index one_opening on public.admin_authorizations(member_id) where kind='opening' and status='pending';
create unique index welcome_gift_once on public.admin_authorizations(member_id) where kind='gift' and status in ('pending','approved');
create unique index reversal_once on public.admin_authorizations(ledger_id) where kind='reversal' and status in ('pending','approved');
create unique index one_role_request on public.admin_authorizations(member_id) where kind='role' and status='pending';
create unique index one_policy_request on public.admin_authorizations(kind) where kind='policy' and status='pending';
create index authorization_queue on public.admin_authorizations(status,requested_at desc);
alter table public.admin_authorizations enable row level security;
revoke all on public.admin_authorizations from public,anon,authenticated,service_role;
grant select on public.admin_authorizations to authenticated;
create policy staff_authorizations on public.admin_authorizations for select to authenticated using (
  (select count(*) from public.admin_roles where user_id=auth.uid())=1 and exists (select from public.admin_roles where user_id=auth.uid() and
    (role='SUPER_ADMIN' or (role in ('ADMIN','OPERATIONS') and kind<>'role')))
);

-- Only the decision fields can change, exactly once. Protect the existing audit trail too.
create function public.protect_authorization_history() returns trigger language plpgsql set search_path=pg_catalog as $$
declare decision_fields text[]:=array['status','reviewed_by','reviewed_at','decision_note'];
begin
  if tg_op='UPDATE' and tg_table_name='admin_authorizations' then
    if old.status='pending' and new.status in ('approved','rejected','cancelled') and
       (to_jsonb(old)-decision_fields)=(to_jsonb(new)-decision_fields) then return new; end if;
  end if;
  raise exception 'Immutable administrative history';
end; $$;
revoke all on function public.protect_authorization_history() from public,anon,authenticated,service_role;
create trigger immutable_authorizations before update or delete on public.admin_authorizations
  for each row execute function public.protect_authorization_history();
create trigger immutable_admin_audit before update or delete on public.audit_logs
  for each row when (old.resource_type='admin_authorizations') execute function public.protect_authorization_history();
revoke update,delete,truncate on public.audit_logs from public,anon,authenticated,service_role;
revoke insert on public.audit_logs from public,anon,authenticated;

create function public.request_admin_action(p_kind text,p_reference text,p_target uuid default null,
  p_policy uuid default null,p_items text[] default null,p_role text default null) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); r public.admin_authorizations; policy public.admin_authorizations; entry public.ledger_entries;
begin
  perform public.require_admin_assurance();
  if not exists (select from public.admin_roles where user_id=actor and
    (role='SUPER_ADMIN' or (role='ADMIN' and p_kind in ('gift','opening','reversal')))) then
    raise exception 'Request permission required' using errcode='42501';
  end if;
  if p_kind in ('policy','gift') then
    -- Serialize changes of the active policy with verification and final approval.
    perform pg_advisory_xact_lock(7120414);
    if coalesce(cardinality(p_items),0) not between 1 and 30 or array_ndims(p_items)<>1 or array_lower(p_items,1)<>1
       or exists(select from unnest(p_items) x where x is null or x !~ '[[:alnum:]]' or length(x)>300) then
      raise exception 'Complete criteria or evidence required';
    end if;
  end if;
  if p_kind in ('opening','role','gift') and not exists (
    select from public.profiles p cross join lateral public.search_account_opening_members(p.email) v
    where p.id=p_target and v.member_id=p.id) then raise exception 'Verified target required'; end if;
  case p_kind
    when 'policy' then
      if (select count(distinct lower(btrim(x))) from unnest(p_items) x)<>cardinality(p_items) then raise exception 'Duplicate criteria'; end if;
      select coalesce(max(version),0)+1 into r.version from public.admin_authorizations where kind='policy';
      r.criteria:=p_items;
    when 'gift' then
      select * into policy from public.admin_authorizations where kind='policy' and status='approved' order by version desc limit 1;
      if policy.id is null or policy.id is distinct from p_policy or cardinality(policy.criteria)<>cardinality(p_items) then
        raise exception 'Current approved policy and evidence for every criterion required';
      end if;
      if p_target is null or exists(select from public.admin_roles where user_id=p_target) then raise exception 'Member profile required'; end if;
      r.member_id:=p_target; r.policy_id:=policy.id; r.criteria:=policy.criteria; r.evidence:=p_items;
      r.amount:=1000; r.currency:='USD'; r.classification:='non_withdrawable';
    when 'opening' then
      perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=p_target
        and lower(p.email)=lower(u.email) and u.email_confirmed_at is not null
        and not exists(select from public.admin_roles where user_id=p.id) for update of p;
      if not found or exists(select from public.accounts where user_id=p_target and account_type='checking' and currency='USD' and status='active') then
        raise exception 'Verified member without active USD checking required'; end if;
      r.member_id:=p_target; r.currency:='USD';
    when 'role' then
      if (select count(*) from public.admin_roles where user_id=p_target)>1 then raise exception 'Ambiguous role'; end if;
      if p_target is null or p_role is null or p_role not in ('ADMIN','OPERATIONS','SUPPORT','COMPLIANCE','READ_ONLY','REVOKE') then
        raise exception 'Invalid role change'; end if;
      select role into r.previous_role from public.admin_roles where user_id=p_target;
      if r.previous_role='SUPER_ADMIN' or coalesce(r.previous_role,'REVOKE')=p_role then raise exception 'Protected or unchanged role'; end if;
      r.member_id:=p_target; r.requested_role:=p_role;
    when 'reversal' then
      select * into strict entry from public.ledger_entries where id=p_target and status='completed' and category<>'reversal';
      if exists(select from public.ledger_entries where reference_id='reversal:'||entry.id) then raise exception 'Already reversed'; end if;
      select currency into strict r.currency from public.accounts where id=entry.account_id and user_id=entry.member_id and status='active';
      r.account_id:=entry.account_id; r.original_reference:=entry.reference_id;
      r.original_debit:=entry.debit; r.original_credit:=entry.credit;
      r.ledger_id:=entry.id; r.member_id:=entry.member_id; r.amount:=entry.amount;
    else raise exception 'Unknown operation';
  end case;
  insert into public.admin_authorizations(kind,member_id,ledger_id,policy_id,version,criteria,evidence,previous_role,requested_role,
    account_id,original_reference,original_debit,original_credit,amount,currency,classification,reference,requested_by)
  values(p_kind,r.member_id,r.ledger_id,r.policy_id,r.version,r.criteria,r.evidence,r.previous_role,r.requested_role,
    r.account_id,r.original_reference,r.original_debit,r.original_credit,r.amount,r.currency,r.classification,btrim(p_reference),actor) returning id into r.id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details)
    values(actor,p_kind||'_requested','admin_authorizations',r.id::text,jsonb_build_object('policy',r.policy_id,'target',r.member_id,'account',r.account_id));
  return r.id;
end; $$;

create function public.review_admin_action(p_id uuid,p_decision text,p_note text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); r public.admin_authorizations; current_role_name text;
begin
  perform public.require_admin_assurance();
  if not exists(select from public.admin_roles where user_id=actor and role='SUPER_ADMIN') then
    raise exception 'Review permission required' using errcode='42501'; end if;
  select * into strict r from public.admin_authorizations where id=p_id and status='pending' for update;
  if actor=r.requested_by or actor=r.member_id then raise exception 'Independent reviewer required'; end if;
  if p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
  if p_decision='approved' then
    if (select count(*) from public.admin_roles where user_id=r.requested_by)<>1 or not exists(select from public.admin_roles where user_id=r.requested_by and
      (role='SUPER_ADMIN' or (role='ADMIN' and r.kind in ('gift','opening','reversal'))) for share) then
      raise exception 'Requester permission expired'; end if;
    if r.kind in ('opening','role','gift') and not exists (
      select from public.profiles p cross join lateral public.search_account_opening_members(p.email) v
      where p.id=r.member_id and v.member_id=p.id) then raise exception 'Verify identity again'; end if;
    if r.kind in ('policy','gift') then perform pg_advisory_xact_lock(7120414); end if;
    if r.kind='gift' then
      if r.policy_id is distinct from (select id from public.admin_authorizations where kind='policy' and status='approved' order by version desc limit 1)
        or exists(select from public.admin_roles where user_id=r.member_id) then
        raise exception 'Qualification must be verified again'; end if;
    elsif r.kind='opening' then
      perform 1 from public.profiles p join auth.users u on u.id=p.id where p.id=r.member_id
        and lower(p.email)=lower(u.email) and u.email_confirmed_at is not null
        and not exists(select from public.admin_roles where user_id=p.id) for update of p,u;
      if not found or exists(select from public.accounts where user_id=r.member_id and account_type='checking' and currency='USD' and status='active') then
        raise exception 'Member eligibility changed'; end if;
      select account_id into strict r.account_id from public.create_member_checking_account(r.member_id,'USD');
    elsif r.kind='role' then
      if (select count(*) from public.admin_roles where user_id=r.member_id)>1 then raise exception 'Ambiguous role'; end if;
      select role into current_role_name from public.admin_roles where user_id=r.member_id for update;
      if current_role_name is distinct from r.previous_role or current_role_name='SUPER_ADMIN' then raise exception 'Role changed'; end if;
      if r.requested_role='REVOKE' then delete from public.admin_roles where user_id=r.member_id;
      elsif current_role_name is null then insert into public.admin_roles(user_id,role) values(r.member_id,r.requested_role);
      else update public.admin_roles set role=r.requested_role where user_id=r.member_id; end if;
    elsif r.kind='reversal' then
      perform 1 from public.ledger_entries l join public.accounts a on a.id=l.account_id and a.user_id=l.member_id
        where l.id=r.ledger_id and l.member_id=r.member_id and l.amount=r.amount and a.currency=r.currency
          and a.status='active' and l.status='completed' and l.category<>'reversal' and l.account_id=r.account_id
          and l.reference_id=r.original_reference and l.debit is not distinct from r.original_debit
          and l.credit is not distinct from r.original_credit for update;
      if not found then raise exception 'Original posting changed'; end if;
      perform public.reverse_completed_ledger_entry(r.ledger_id,r.reference);
    end if;
  end if;
  update public.admin_authorizations set status=p_decision,reviewed_by=actor,reviewed_at=now(),decision_note=btrim(p_note) where id=r.id;
  insert into public.audit_logs(staff_id,action,resource_type,resource_id,details)
    values(actor,r.kind||'_'||p_decision,'admin_authorizations',r.id::text,jsonb_build_object('requester',r.requested_by,'target',r.member_id,'account',r.account_id));
end; $$;

create function public.my_welcome_gift() returns table(amount numeric,currency text,classification text,approved_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
  select g.amount,g.currency,g.classification,g.reviewed_at from public.admin_authorizations g
    where g.member_id=auth.uid() and g.kind='gift' and g.status='approved';
$$;
revoke all on function public.request_admin_action(text,text,uuid,uuid,text[],text), public.review_admin_action(uuid,text,text),
  public.my_welcome_gift() from public,anon,authenticated,service_role;
grant execute on function public.request_admin_action(text,text,uuid,uuid,text[],text), public.review_admin_action(uuid,text,text),
  public.my_welcome_gift() to authenticated;

-- Keep the existing atomic decision executor private. Every public transition locks the same request.
revoke execute on function public.review_admin_action(uuid,text,text) from authenticated;
create table public.authorization_events (
  sequence bigint generated always as identity primary key,
  request_id uuid not null references public.admin_authorizations(id),
  actor uuid not null references public.profiles(id), at timestamptz not null default clock_timestamp(),
  previous text, stage text not null, note text not null check(length(btrim(note)) between 1 and 500)
);
create index authorization_timeline on public.authorization_events(request_id,sequence desc);
alter table public.authorization_events enable row level security;
revoke all on public.authorization_events from public,anon,authenticated,service_role;
grant select on public.authorization_events to authenticated;
create policy visible_request_events on public.authorization_events for select to authenticated using
 (exists(select from public.admin_authorizations where id=request_id));
create trigger immutable_events before update or delete on public.authorization_events
  for each row execute function public.protect_authorization_history();
create function public.open_authorization_draft() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  insert into public.authorization_events(request_id,actor,stage,note) values(new.id,new.requested_by,'draft',new.reference);
  return new;
end; $$;
revoke all on function public.open_authorization_draft() from public,anon,authenticated,service_role;
create trigger authorization_draft after insert on public.admin_authorizations for each row execute function public.open_authorization_draft();

create function public.advance_admin_action(p_id uuid,p_sequence bigint,p_action text,p_note text) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare r public.admin_authorizations; e public.authorization_events; actor_id uuid:=auth.uid(); reviewer boolean; maker boolean;
begin
  perform public.require_admin_assurance();
  select * into strict r from public.admin_authorizations where id=p_id and status='pending' for update;
  select * into strict e from public.authorization_events where request_id=p_id order by sequence desc limit 1;
  if e.sequence is distinct from p_sequence then raise exception 'Stale review' using errcode='40001'; end if;
  select exists(select from public.admin_roles where user_id=actor_id and role='SUPER_ADMIN' for share)
    and actor_id<>r.requested_by and actor_id is distinct from r.member_id into reviewer;
  maker:=actor_id=r.requested_by and exists(select from public.admin_roles where user_id=actor_id and
    (role='SUPER_ADMIN' or (role='ADMIN' and r.kind in ('gift','opening','reversal'))) for share);
  if maker and p_action='cancelled' then
    update public.admin_authorizations set status='cancelled',reviewed_by=actor_id,reviewed_at=now(),decision_note=p_note where id=p_id;
  elsif maker and p_action='submitted' and e.stage in ('draft','information_required') then
    insert into public.authorization_events(request_id,actor,previous,stage,note) values(p_id,actor_id,e.stage,'submitted',p_note);
    e.stage:='submitted'; p_action:='pending_review';
  elsif reviewer and p_action='under_review' and e.stage in ('pending_review','failed') then
    null;
  elsif reviewer and e.actor=actor_id and e.stage='under_review' and p_action in ('information_required','approved','rejected') then
    if p_action='approved' then
      insert into public.authorization_events(request_id,actor,previous,stage,note) values
        (p_id,actor_id,e.stage,'approved',p_note),(p_id,actor_id,'approved','executing',p_note);
      e.stage:='executing';
      begin
        perform public.review_admin_action(p_id,'approved',p_note);
        p_action:='completed';
      exception when others then
        p_action:='failed'; p_note:='Execution rolled back: '||sqlstate;
      end;
    elsif p_action='rejected' then
      perform public.review_admin_action(p_id,'rejected',p_note);
    end if;
  else raise exception 'Independent reviewer or permitted transition required' using errcode='42501'; end if;
  insert into public.authorization_events(request_id,actor,previous,stage,note) values(p_id,actor_id,e.stage,p_action,p_note);
  return p_action;
end; $$;
revoke all on function public.advance_admin_action(uuid,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.advance_admin_action(uuid,bigint,text,text) to authenticated;
commit;
