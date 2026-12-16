-- Review only. Reconcile status checks, triggers and grants before installation.
begin;
create table public.support_case_history (
  revision bigint generated always as identity primary key,
  conversation_id uuid not null references public.support_conversations(id),
  actor uuid not null, changed_at timestamptz not null default clock_timestamp(),
  previous_stage text not null, stage text not null check(stage in ('pending','reviewing','undergoing_verification','resolved','resolved_successfully')),
  reason text check(length(reason)<=500), previous_status text not null, resulting_status text not null
);
create index support_case_latest on public.support_case_history(conversation_id,revision desc);
alter table public.support_case_history enable row level security;
revoke all on public.support_case_history from public,anon,authenticated,service_role;
-- Return only the current stage to the owner. Never project staff history or identities to members.
create function public.support_case_stage(p_id uuid) returns table(stage text,revision bigint)
language sql stable security definer set search_path=pg_catalog as $$
  select case when h.resulting_status=c.status or (h.stage not in ('resolved','resolved_successfully') and c.status not in ('resolved','closed')) then h.stage else c.status::text end,coalesce(h.revision,0)
  from public.support_conversations c left join lateral (
    select stage,revision,resulting_status from public.support_case_history where conversation_id=c.id order by revision desc limit 1
  ) h on true where c.id=p_id and ((c.user_id=auth.uid() and public.support_member_session()) or public.is_support_view_staff());
$$;
create function public.set_support_case_stage(p_id uuid,p_revision bigint,p_status text,p_stage text,p_reason text default null) returns bigint
language plpgsql security definer set search_path=pg_catalog as $$
declare ticket public.support_conversations; current_stage record; mapped text; result bigint;
begin
  if not public.can_manage_support_case_stage() then
    raise exception 'Support permission required' using errcode='42501'; end if;
  select * into strict ticket from public.support_conversations where id=p_id for update;
  select * into strict current_stage from public.support_case_stage(p_id);
  if p_revision is distinct from current_stage.revision or p_status is distinct from ticket.status then
    raise exception 'Case changed' using errcode='40001'; end if;
  mapped:=case when p_stage in ('open','pending_member','pending_support','closed') then p_stage
    when p_stage in ('resolved','resolved_successfully') then 'resolved' else 'pending_support' end;
  p_stage:=case when p_stage in ('open','pending_member','pending_support') then 'pending' when p_stage='closed' then 'resolved' else p_stage end;
  if p_stage is null or (p_stage=current_stage.stage and mapped=ticket.status) or p_stage not in ('pending','reviewing','undergoing_verification','resolved','resolved_successfully') then
    raise exception 'Invalid case stage' using errcode='22023'; end if;
  update public.support_conversations set status=mapped,updated_at=clock_timestamp() where id=p_id;
  insert into public.support_case_history(conversation_id,actor,previous_stage,stage,previous_status,resulting_status,reason)
    values(p_id,auth.uid(),current_stage.stage,p_stage,ticket.status,mapped,nullif(btrim(p_reason),'')) returning revision into result;
  return result;
end; $$;
revoke all on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text,text) to authenticated;
-- Old HTTP controls and handoffs share the same lock. Handling is transport metadata,
-- never an automatic decision to resolve or reopen a case.
create function public.route_support_case(p_id uuid,p_action text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare ticket public.support_conversations; rev bigint; human boolean;
begin
  if p_action='handoff' then
    if not public.support_member_session() then raise exception 'Member required'; end if;
  elsif not public.can_manage_support_case_stage() then raise exception 'Support permission required'; end if;
  select * into strict ticket from public.support_conversations where id=p_id and
    (p_action<>'handoff' or user_id=auth.uid()) for update;
  if p_action in ('handoff','ai','human') then
    if ticket.status in ('closed','resolved','resolved_successfully') then return null; end if;
    human:=p_action<>'ai';
    if p_action='handoff' then
      if to_jsonb(ticket) ? 'human_requested' then
        update public.support_conversations set human_requested=true where id=p_id;
      end if;
    else
      if to_jsonb(ticket) ?& array['human_requested','assistant_resumed'] then
        update public.support_conversations set human_requested=human,assistant_resumed=not human,
          assigned_to=case when human then auth.uid() end where id=p_id;
      else raise exception 'Assistant routing unavailable'; end if;
    end if;
    update public.support_conversations set status=case when human then 'pending_support' else 'open' end,
      updated_at=clock_timestamp() where id=p_id;
  elsif p_action in ('open','pending_member','pending_support','closed','resolved') then
    select revision into strict rev from public.support_case_stage(p_id);
    perform public.set_support_case_stage(p_id,rev,ticket.status,p_action,'Legacy support action');
  else raise exception 'Unknown case action'; end if;
  return (select jsonb_build_object('id',id,'status',status) from public.support_conversations where id=p_id);
end $$;
revoke all on function public.route_support_case(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.route_support_case(uuid,text) to authenticated;
commit;
