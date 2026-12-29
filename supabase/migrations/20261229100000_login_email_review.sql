-- Requires verified_secondary_contacts, member_alerts_email_sync and Supabase Auth.
-- Drain outstanding provider changes before rollout. No writes to Auth tables.
begin;
do $$ begin
 if exists(select 1 from auth.users where nullif(email_change,'') is not null)
 then raise exception 'Resolve existing provider email requests before installation'; end if;
end $$;

create table public.login_email_requests (
 member_id uuid primary key references public.profiles(id),
 id uuid not null unique default gen_random_uuid(),
 target_digest bytea not null,
 state text not null check(state in ('prepared','pending','cancelled','confirmed')),
 started_at timestamptz not null default now()
);
-- Queue only a digest and identifier. Resolve the current verified recipient at dispatch.
create table public.login_email_notices (
 id uuid primary key,
 member_id uuid not null references public.profiles(id),
 target_digest bytea not null,
 queued_at timestamptz not null default now(),
 lease uuid,
 attempted_at timestamptz,
 attempts int not null default 0,
 sent_at timestamptz
);
alter table public.login_email_notices enable row level security;
revoke all on public.login_email_notices from public,anon,authenticated,service_role;
create index login_email_unsent on public.login_email_notices(queued_at) where sent_at is null;
create function public.claim_login_notice() returns table(request_id uuid, recipient text, claim uuid, retry boolean)
language sql security definer set search_path='' as $$
 with candidate as (
   select n.id,u.email from public.login_email_notices n join auth.users u on n.member_id=u.id
   where n.sent_at is null and n.attempts<5 and n.queued_at>now()-interval '24 hours'
   and (n.attempted_at is null or n.attempted_at<now()-interval '10 minutes')
   and u.email_confirmed_at is not null and sha256(convert_to(lower(u.email),'UTF8'))=n.target_digest
   order by n.queued_at limit 1 for update of n skip locked
 )
 update public.login_email_notices n set lease=gen_random_uuid(),attempted_at=now(),attempts=attempts+1
 from candidate c where n.id=c.id returning n.id,c.email::text,n.lease,n.attempts>1
$$;
create function public.finish_login_notice(p_request uuid,p_claim uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.login_email_notices set sent_at=now(),lease=null
 where id=p_request and lease=p_claim and sent_at is null;
 return found;
end $$;
revoke all on function public.claim_login_notice(),public.finish_login_notice(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_login_notice(),public.finish_login_notice(uuid,uuid) to service_role;

create table public.login_recovery_reviews (
 ticket uuid primary key references public.support_conversations(id),
 member_id uuid not null references public.profiles(id),
 actor uuid not null references public.profiles(id) check(actor<>member_id),
 evidence_id uuid not null unique,
 approved boolean not null,
 reviewed_at timestamptz not null default now()
);
alter table public.login_email_requests enable row level security;
alter table public.login_recovery_reviews enable row level security;
revoke all on public.login_email_requests,public.login_recovery_reviews from public,anon,authenticated,service_role;

create function public.login_email_status(p_member uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or auth.uid() is distinct from p_member then raise insufficient_privilege; end if;
 select jsonb_build_object('id',r.id,'state',coalesce(r.state,'none')) into result
 from auth.users u join public.profiles p on u.id=p.id and lower(p.email)=lower(u.email)
 left join public.login_email_requests r on r.member_id=u.id
 where u.id=p_member and u.email_confirmed_at is not null;
 if result is null then raise insufficient_privilege; end if;
 return result;
end $$;

create function public.prepare_login_email(p_address text) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); request uuid; address text:=lower(trim(p_address));
begin
 if actor is null or not exists (
   select from jsonb_array_elements(auth.jwt()->'amr') m where m->>'method'='password'
   and to_timestamp((m->>'timestamp')::double precision) between now()-interval '5 minutes' and now()
 ) or (exists(select from auth.mfa_factors where user_id=actor and status='verified')
       and auth.jwt()->>'aal' is distinct from 'aal2') then raise insufficient_privilege; end if;
 perform public.login_email_status(actor);
 if address is null or length(address)>254 or address !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    or exists(select from public.profiles where id=actor and lower(email)=address)
 then raise invalid_parameter_value; end if;
 insert into public.login_email_requests as r(member_id,target_digest,state)
 values(actor,sha256(convert_to(address,'UTF8')),'prepared')
 on conflict(member_id) do update set id=gen_random_uuid(),state='prepared',
 target_digest=excluded.target_digest,started_at=now()
 where r.state<>'pending' and r.started_at < now()-interval '1 minute'
 returning id into request;
 if request is null then raise exception 'Request unavailable' using errcode='PT429'; end if;
 insert into public.member_email_events(member_id,action) values(actor,'login_change_authorized');
 return request;
end $$;

create function public.cancel_login_email(p_request uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.login_email_requests set state='cancelled'
 where id=p_request and member_id=auth.uid() and state='pending';
 if not found then return false; end if;
 insert into public.member_email_events(member_id,action) values(auth.uid(),'login_change_cancelled');
 return true;
end $$;

-- Auth performs verification. A normal request must first enter pending state;
-- neither auto-confirm nor a stale provider link can consume a prepared request.
create function public.guard_login_email() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email is distinct from old.email and old.email is not null and old.email_confirmed_at is not null then
   update public.login_email_requests set state='confirmed'
   where member_id=new.id and state='pending' and lower(new.email)=lower(old.email_change)
   and new.email_confirmed_at is not null and nullif(new.email_change,'') is null
   and target_digest=sha256(convert_to(lower(new.email),'UTF8'));
   if not found then raise insufficient_privilege; end if;
   insert into public.login_email_notices(id,member_id,target_digest)
   select id,member_id,target_digest from public.login_email_requests where member_id=new.id;
   insert into public.notifications(user_id,type,title,message,read,created_at)
   values(new.id,'security','Email change confirmed','Your sign-in address changed. Contact Evermont immediately if this was unexpected.',false,now());
 elsif nullif(new.email_change,'') is not null and
   (new.email_change is distinct from old.email_change or new.email_change_sent_at is distinct from old.email_change_sent_at) then
   update public.login_email_requests set state='pending' where member_id=new.id
   and state='prepared' and started_at>=now()-interval '2 minutes'
   and target_digest=sha256(convert_to(lower(new.email_change),'UTF8'));
   if not found then raise insufficient_privilege; end if;
 end if;
 return new;
end $$;
create trigger portal_login_email_guard before update of email,email_change,email_change_sent_at on auth.users
 for each row execute function public.guard_login_email();

-- Decision authorizes escalation to the approved identity team only. Never overrides Auth.
create function public.review_login_recovery(p_member uuid,p_ticket uuid,p_evidence uuid,p_verified boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare staff uuid:=auth.uid();
begin
 if staff is null or staff=p_member or auth.jwt()->>'aal' is distinct from 'aal2'
   or not exists(select from auth.mfa_factors where user_id=staff and status='verified')
 then raise insufficient_privilege; end if;
 perform from public.admin_roles where user_id=staff and role='SUPER_ADMIN' for share;
 if not found then raise insufficient_privilege; end if;
 perform from public.support_conversations where id=p_ticket and user_id=p_member for share;
 if not found then raise insufficient_privilege; end if;
 insert into public.login_recovery_reviews(ticket,member_id,actor,evidence_id,approved)
 values(p_ticket,p_member,staff,p_evidence,p_verified);
 insert into public.notifications(user_id,type,title,message,read,created_at)
 values(p_member,'security','Account recovery review',
 case when p_verified then 'Identity review approved for escalation. Your email has not changed.'
 else 'Identity review unsuccessful. Contact support through your existing case.' end,false,now());
 return true;
end $$;

revoke all on function public.guard_login_email(),public.prepare_login_email(text),public.login_email_status(uuid),
 public.cancel_login_email(uuid),public.review_login_recovery(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.prepare_login_email(text),public.login_email_status(uuid),
 public.cancel_login_email(uuid),public.review_login_recovery(uuid,uuid,uuid,boolean) to authenticated;
commit;
