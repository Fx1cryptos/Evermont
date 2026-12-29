-- Internal units only. No references to, or writes against, funded accounts.
begin;
create table public.evermont_credit_entries (
  request_id uuid primary key,
  member_id uuid not null references public.profiles(id),
  staff_id uuid not null references public.profiles(id),
  operation text not null check (operation in ('issue','adjust','revoke')),
  units integer not null check (units between -1000000 and 1000000 and units <> 0),
  reason text not null check (length(btrim(reason)) between 1 and 300),
  created_at timestamptz not null default now(),
  check ((operation <> 'issue' or units > 0) and (operation <> 'revoke' or units < 0))
);
create index evermont_credit_member_history on public.evermont_credit_entries(member_id,created_at desc,request_id);
alter table public.evermont_credit_entries enable row level security;
revoke all on public.evermont_credit_entries from public,anon,authenticated,service_role;
grant select(request_id,member_id,operation,units,created_at) on public.evermont_credit_entries to authenticated;
grant select on public.evermont_credit_entries to service_role;
create policy evermont_credit_owner_select on public.evermont_credit_entries for select to authenticated
using (member_id=(select auth.uid()));

create function public.evermont_credit_total() returns text
language sql stable security invoker set search_path=''
as $$
 select coalesce(sum(e.units),0)::text from public.evermont_credit_entries e
 where e.member_id=(select auth.uid())
$$;
revoke all on function public.evermont_credit_total() from public,anon,authenticated;
grant execute on function public.evermont_credit_total() to authenticated;

create function public.post_evermont_credits(
 p_actor uuid,p_member uuid,p_request uuid,p_operation text,p_units integer,p_reason text
) returns boolean
language plpgsql security definer set search_path=''
as $$
declare prior public.evermont_credit_entries%rowtype;
begin
 -- Hold a role lock so concurrent revocation cannot overtake an authorized write.
 perform 1 from public.admin_roles where user_id=p_actor and role='SUPER_ADMIN' for share;
 if not found then raise insufficient_privilege; end if;
 if p_member is null or p_member=p_actor or p_request is null
    or p_operation is null or p_operation not in ('issue','adjust','revoke')
    or p_units is null or p_units not between -1000000 and 1000000 or p_units=0
    or (p_operation='issue' and p_units<0) or (p_operation='revoke' and p_units>0)
    or coalesce(length(btrim(p_reason)),0) not between 1 and 300 then
   raise invalid_parameter_value;
 end if;
 perform 1 from public.profiles where id=p_member for update;
 if not found then raise no_data_found; end if;
 select * into prior from public.evermont_credit_entries where request_id=p_request;
 if found then
   if (prior.staff_id,prior.member_id,prior.operation,prior.units,prior.reason)
      is distinct from (p_actor,p_member,p_operation,p_units,btrim(p_reason)) then
     raise unique_violation;
   end if;
   return false;
 end if;
 if coalesce((select sum(units) from public.evermont_credit_entries where member_id=p_member),0)+p_units<0 then
   raise check_violation;
 end if;
 insert into public.evermont_credit_entries(request_id,member_id,staff_id,operation,units,reason)
 values(p_request,p_member,p_actor,p_operation,p_units,btrim(p_reason));
 insert into public.audit_logs(staff_id,action,resource_type,resource_id,details,status)
 values(p_actor,'evermont_credits_'||p_operation,'evermont_credit_entries',p_request::text,
 jsonb_build_object('member_id',p_member,'units',p_units,'reason',btrim(p_reason)),'success');
 return true;
end;
$$;
revoke all on function public.post_evermont_credits(uuid,uuid,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.post_evermont_credits(uuid,uuid,uuid,text,integer,text) to service_role;
commit;
