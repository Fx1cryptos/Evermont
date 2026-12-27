-- Contact preferences only. Never modify auth.users or grant another login identity.
begin;
-- Only server-observed transitions. No email address, code or digest in audit events.
create table public.member_email_events (
  event_id uuid primary key default gen_random_uuid(),
  member_id uuid not null,
  action text not null,
  contact_id uuid,
  created_at timestamptz not null default now()
);
create index member_email_history on public.member_email_events(member_id,created_at desc);
alter table public.member_email_events enable row level security;
revoke all on public.member_email_events from public,anon,authenticated,service_role;

-- Requires Auth schema review before release. Only record provider state transitions.
create function public.audit_login_email_transition() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if nullif(new.email_change,'') is not null and new.email_change is distinct from old.email_change then
    insert into public.member_email_events(member_id,action) values(new.id,'login_change_requested');
  elsif nullif(old.email_change,'') is not null and nullif(new.email_change,'') is null then
    insert into public.member_email_events(member_id,action) values(new.id,
      case when lower(new.email)=lower(old.email_change) and new.email_confirmed_at is not null
        then 'login_change_confirmed' else 'login_change_cleared' end);
  end if;
  return new;
end;
$$;
revoke all on function public.audit_login_email_transition() from public,anon,authenticated,service_role;
create trigger audit_login_email_transition after update of email_change,email on auth.users
for each row execute function public.audit_login_email_transition();

create table public.member_contact_emails (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  email text not null check (length(email) between 3 and 254 and email=lower(btrim(email))),
  verified_at timestamptz,
  primary_contact boolean not null default false check (not primary_contact or verified_at is not null),
  delivery text not null default 'sending' check(delivery in ('sending','sent','failed','verified')),
  attempt_id uuid not null default gen_random_uuid(),
  attempted_at timestamptz not null default now(),
  verification_digest text unique,
  expires_at timestamptz,
  unique(member_id,email)
);
create unique index member_primary_contact on public.member_contact_emails(member_id) where primary_contact;
create table public.member_contact_mail_limits (
  member_id uuid primary key references public.profiles(id) on delete cascade,
  window_at timestamptz not null,
  last_sent_at timestamptz not null,
  send_count integer not null
);
alter table public.member_contact_emails enable row level security;
alter table public.member_contact_mail_limits enable row level security;
revoke all on public.member_contact_emails,public.member_contact_mail_limits from public,anon,authenticated,service_role;
grant select(id,member_id,email,verified_at,primary_contact,expires_at,delivery,attempted_at,attempt_id) on public.member_contact_emails to service_role;

create function public.manage_member_contact(
  p_member uuid,p_action text,p_email text,p_id uuid,p_digest text
) returns void language plpgsql security definer set search_path=''
as $$
declare current_email text;
declare target uuid:=p_id;
declare quota public.member_contact_mail_limits%rowtype;
begin
  perform 1 from public.profiles where id=p_member for update;
  if not found then raise no_data_found; end if;
  select lower(email) into current_email from auth.users where id=p_member and email_confirmed_at is not null;
  if current_email is null then raise insufficient_privilege; end if;
  case p_action
  when 'request','retry' then
    -- A repeated POST cannot replace a live challenge. Only a deliberate retry
    -- may rotate it, after the send lease and subject to the same quota.
    if exists(select from public.member_contact_emails where member_id=p_member and email=p_email
      and verified_at is null and (p_action='request' or attempt_id is distinct from p_id
        or attempted_at>now()-interval '1 minute')) then raise unique_violation; end if;
    if p_action='retry' and not exists(select from public.member_contact_emails
      where member_id=p_member and email=p_email and attempt_id=p_id) then raise no_data_found; end if;
    if p_email is null or p_email=current_email or p_email !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+[.][^[:space:]@<>]+$'
       or coalesce(p_digest,'') !~ '^[a-f0-9]{64}$' then raise invalid_parameter_value; end if;
    if exists(select from public.member_contact_emails where member_id=p_member and email=p_email and verified_at is not null) then
      raise unique_violation;
    end if;
    if not exists(select from public.member_contact_emails where member_id=p_member and email=p_email)
       and (select count(*) from public.member_contact_emails where member_id=p_member)>=5 then
      raise check_violation;
    end if;
    select * into quota from public.member_contact_mail_limits where member_id=p_member;
    if found and (quota.last_sent_at > now()-interval '1 minute' or
        (quota.window_at > now()-interval '1 hour' and quota.send_count>=5)) then
      raise sqlstate 'PT429';
    end if;
    insert into public.member_contact_mail_limits values(p_member,now(),now(),1)
      on conflict(member_id) do update set
        window_at=case when quota.window_at<=now()-interval '1 hour' then now() else quota.window_at end,
        last_sent_at=now(),
        send_count=case when quota.window_at<=now()-interval '1 hour' then 1 else quota.send_count+1 end;
    insert into public.member_contact_emails(member_id,email,verification_digest,expires_at)
      values(p_member,p_email,p_digest,now()+interval '30 minutes')
      on conflict(member_id,email) do update set verification_digest=excluded.verification_digest,expires_at=excluded.expires_at,
        delivery='sending',attempt_id=gen_random_uuid(),attempted_at=now() returning id into target;
  when 'sent','failed' then
    update public.member_contact_emails set delivery=p_action,
      verification_digest=case when p_action='failed' then null else verification_digest end,
      expires_at=case when p_action='failed' then null else expires_at end
      where member_id=p_member and verification_digest=p_digest and delivery='sending'
      returning id into target;
    if not found then raise no_data_found; end if;
  when 'verify' then
    update public.member_contact_emails set delivery='verified',verified_at=now(),verification_digest=null,expires_at=null
      where member_id=p_member and verification_digest=p_digest and expires_at>now() and verified_at is null returning id into target;
    if not found then raise no_data_found; end if;
  when 'primary' then
    if not exists(select from public.member_contact_emails where member_id=p_member and id=p_id and verified_at is not null) then
      raise no_data_found;
    end if;
    update public.member_contact_emails set primary_contact=false where member_id=p_member and primary_contact;
    update public.member_contact_emails set primary_contact=true where member_id=p_member and id=p_id;
  when 'default' then
    update public.member_contact_emails set primary_contact=false where member_id=p_member and primary_contact;
  when 'remove' then
    delete from public.member_contact_emails where member_id=p_member and id=p_id;
    if not found then raise no_data_found; end if;
  else raise invalid_parameter_value;
  end case;
  insert into public.member_email_events(member_id,action,contact_id)
  values(p_member,'contact_'||p_action,target);
end;
$$;
revoke all on function public.manage_member_contact(uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.manage_member_contact(uuid,text,text,uuid,text) to service_role;
commit;
