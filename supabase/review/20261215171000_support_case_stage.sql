-- Review only. Reconcile status checks, triggers and grants before installation.
begin;
create table public.support_case_history (
  revision bigint generated always as identity primary key,
  conversation_id uuid not null references public.support_conversations(id),
  actor uuid not null, changed_at timestamptz not null default clock_timestamp(),
  previous_stage text not null, stage text not null check(stage in ('pending','reviewing','undergoing_verification','resolved','resolved_successfully')),
  previous_status text not null, resulting_status text not null
);
create index support_case_latest on public.support_case_history(conversation_id,revision desc);
alter table public.support_case_history enable row level security;
revoke all on public.support_case_history from public,anon,authenticated,service_role;
-- Return only the current stage to the owner. Never project staff history or identities to members.
create function public.support_case_stage(p_id uuid) returns table(stage text,revision bigint)
language sql stable security definer set search_path=pg_catalog as $$
  select case when h.resulting_status=c.status then h.stage else c.status::text end,coalesce(h.revision,0)
  from public.support_conversations c left join lateral (
    select stage,revision,resulting_status from public.support_case_history where conversation_id=c.id order by revision desc limit 1
  ) h on true where c.id=p_id and (c.user_id=auth.uid() or
    (select count(*)=1 and bool_and(role in ('SUPER_ADMIN','ADMIN','SUPPORT','OPERATIONS')) from public.admin_roles where user_id=auth.uid()));
$$;
create function public.set_support_case_stage(p_id uuid,p_revision bigint,p_status text,p_stage text) returns bigint
language plpgsql security definer set search_path=pg_catalog as $$
declare ticket public.support_conversations; current_stage record; mapped text; result bigint;
begin
  if not (select count(*)=1 and bool_and(role in ('SUPER_ADMIN','ADMIN','SUPPORT')) from public.admin_roles where user_id=auth.uid()) then
    raise exception 'Support permission required' using errcode='42501'; end if;
  select * into strict ticket from public.support_conversations where id=p_id for update;
  select * into strict current_stage from public.support_case_stage(p_id);
  if p_revision is distinct from current_stage.revision or p_status is distinct from ticket.status then
    raise exception 'Case changed' using errcode='40001'; end if;
  if p_stage is null or p_stage=current_stage.stage or p_stage not in ('pending','reviewing','undergoing_verification','resolved','resolved_successfully') then
    raise exception 'Invalid case stage' using errcode='22023'; end if;
  mapped:=case when p_stage in ('resolved','resolved_successfully') then 'resolved' else 'pending_support' end;
  update public.support_conversations set status=mapped,updated_at=clock_timestamp() where id=p_id;
  insert into public.support_case_history(conversation_id,actor,previous_stage,stage,previous_status,resulting_status)
    values(p_id,auth.uid(),current_stage.stage,p_stage,ticket.status,mapped) returning revision into result;
  return result;
end; $$;
revoke all on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text) to authenticated;
commit;
