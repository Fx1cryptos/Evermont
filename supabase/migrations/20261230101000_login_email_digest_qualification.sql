-- Forward-only qualification. PostgreSQL provides pg_catalog.sha256(bytea).
-- Requires 20261229100000_login_email_review.sql and PostgreSQL with this builtin.
-- Existing trigger, grants, object owners, state and validation remain unchanged.
begin;
do $$ begin
 if pg_catalog.to_regprocedure('pg_catalog.sha256(bytea)') is null then
   raise exception 'Required built-in SHA-256 function is unavailable';
 end if;
 if pg_catalog.to_regprocedure('public.claim_login_notice()') is null
    or pg_catalog.to_regprocedure('public.prepare_login_email(text)') is null
    or pg_catalog.to_regprocedure('public.guard_login_email()') is null then
   raise exception 'Required existing email functions are unavailable';
 end if;
end $$;

create or replace function public.claim_login_notice() returns table(request_id uuid, recipient text, claim uuid, retry boolean)
language sql security definer set search_path='' as $$
 with candidate as (
   select n.id,u.email from public.login_email_notices n join auth.users u on n.member_id=u.id
   where n.sent_at is null and n.attempts<5 and n.queued_at>now()-interval '24 hours'
   and (n.attempted_at is null or n.attempted_at<now()-interval '10 minutes')
   and u.email_confirmed_at is not null and pg_catalog.sha256(convert_to(lower(u.email),'UTF8'))=n.target_digest
   order by n.queued_at limit 1 for update of n skip locked
 )
 update public.login_email_notices n set lease=gen_random_uuid(),attempted_at=now(),attempts=attempts+1
 from candidate c where n.id=c.id returning n.id,c.email::text,n.lease,n.attempts>1
$$;

create or replace function public.prepare_login_email(p_address text) returns uuid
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
 values(actor,pg_catalog.sha256(convert_to(address,'UTF8')),'prepared')
 on conflict(member_id) do update set id=gen_random_uuid(),state='prepared',
 target_digest=excluded.target_digest,started_at=now()
 where r.state<>'pending' and r.started_at < now()-interval '1 minute'
 returning id into request;
 if request is null then raise exception 'Request unavailable' using errcode='PT429'; end if;
 insert into public.member_email_events(member_id,action) values(actor,'login_change_authorized');
 return request;
end $$;

create or replace function public.guard_login_email() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email is distinct from old.email and old.email is not null and old.email_confirmed_at is not null then
   update public.login_email_requests set state='confirmed'
   where member_id=new.id and state='pending' and lower(new.email)=lower(old.email_change)
   and new.email_confirmed_at is not null and nullif(new.email_change,'') is null
   and target_digest=pg_catalog.sha256(convert_to(lower(new.email),'UTF8'));
   if not found then raise insufficient_privilege; end if;
   insert into public.login_email_notices(id,member_id,target_digest)
   select id,member_id,target_digest from public.login_email_requests where member_id=new.id;
   insert into public.notifications(user_id,type,title,message,read,created_at)
   values(new.id,'security','Email change confirmed','Your sign-in address changed. Contact Evermont immediately if this was unexpected.',false,now());
 elsif nullif(new.email_change,'') is not null and
   (new.email_change is distinct from old.email_change or new.email_change_sent_at is distinct from old.email_change_sent_at) then
   update public.login_email_requests set state='pending' where member_id=new.id
   and state='prepared' and started_at>=now()-interval '2 minutes'
   and target_digest=pg_catalog.sha256(convert_to(lower(new.email_change),'UTF8'));
   if not found then raise insufficient_privilege; end if;
 end if;
 return new;
end $$;
commit;
