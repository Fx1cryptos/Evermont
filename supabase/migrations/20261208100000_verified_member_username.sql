-- PROPOSAL ONLY. Requires profiles.username and a reviewed member UUID roster.
-- No enrollment, profile backfill or Auth mutation is performed by installation.
begin;
create table public.member_username_approvals (
 member_id uuid primary key references public.profiles(id), expected_email text not null
);
alter table public.member_username_approvals enable row level security;
revoke all on public.member_username_approvals from public,anon,authenticated;
create unique index member_username_ci on public.profiles(lower(btrim(username))) where username is not null;
-- Existing profile UPDATE/INSERT grants must not allow direct username assignment.
create function public.guard_member_username() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') and
 ((tg_op='INSERT' and new.username is not null) or (tg_op='UPDATE' and new.username is distinct from old.username))
 then raise insufficient_privilege; end if;
 return new;
end $$;
create trigger guard_member_username before insert or update on public.profiles
 for each row execute function public.guard_member_username();

create function public.sync_confirmed_member_username() returns boolean language plpgsql security definer set search_path='' as $$
declare member uuid:=auth.uid(); confirmed text;
begin
 select u.email into confirmed from auth.users u join public.member_username_approvals a on a.member_id=u.id
 where u.id=member and u.email_confirmed_at is not null and nullif(u.email_change,'') is null
 and lower(a.expected_email)=lower(u.email) and not exists(select from public.admin_roles where user_id=u.id)
 for share of u,a;
 if not found then return false; end if;
 update public.profiles set username=confirmed where id=member and username is distinct from confirmed;
 return found;
end $$;
revoke all on function public.sync_confirmed_member_username() from public,anon;
grant execute on function public.sync_confirmed_member_username() to authenticated;
commit;
