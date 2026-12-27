-- The browser still has no role-write grant. Only the API, after verified MFA,
-- may invoke this transaction. Existing owners cannot be created or edited here.
begin;
create function public.change_managed_staff_role(p_actor uuid,p_target uuid,p_expected text,p_next text,p_reason text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare previous text;
begin
 if p_actor is null or p_target is null or p_actor=p_target or not exists(select 1 from public.admin_roles where user_id=p_actor and role='SUPER_ADMIN') then raise insufficient_privilege;end if;
 if p_next is null or p_next not in ('ADMIN','OPERATIONS','COMPLIANCE','SUPPORT','READ_ONLY','NONE') or coalesce(length(trim(p_reason)),0) not between 5 and 250 then raise exception 'Invalid role request';end if;
 perform 1 from public.profiles where id=p_target for update;
 if not found then raise exception 'Target profile unavailable';end if;
 if exists(select from public.admin_roles where user_id=p_target and role='SUPER_ADMIN') or (select count(*) from public.admin_roles where user_id=p_target)>1 then raise insufficient_privilege;end if;
 select role into previous from public.admin_roles where user_id=p_target for update;
 if previous='SUPER_ADMIN' then raise insufficient_privilege;end if;
 if coalesce(previous,'NONE') is distinct from p_expected or p_expected=p_next then return false;end if;
 if p_next='NONE' then delete from public.admin_roles where user_id=p_target;
 else perform public.set_admin_role(p_target,p_next);end if;
 insert into public.audit_logs(staff_id,action,resource_type,resource_id,details)
 values(p_actor,'change_staff_role','admin_roles',p_target::text,jsonb_build_object('previous',p_expected,'new',p_next,'reason',trim(p_reason)));
 return true;
end $$;
revoke all on function public.change_managed_staff_role(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.change_managed_staff_role(uuid,uuid,text,text,text) to service_role;
commit;
