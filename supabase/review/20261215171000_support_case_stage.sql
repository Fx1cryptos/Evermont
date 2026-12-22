-- Review only. Reconcile status checks, triggers and grants before installation.
begin;
create table public.support_case_history (
  revision bigint generated always as identity primary key,
  conversation_id uuid not null references public.support_conversations(id),
  actor uuid, actor_kind text not null default 'user',
  check ((actor_kind='user' and actor is not null) or (actor_kind='assistant' and actor is null)), changed_at timestamptz not null default clock_timestamp(),
  previous_stage text not null, stage text not null check(stage in ('pending','reviewing','undergoing_verification','resolved','resolved_successfully')),
  previous_assignee uuid, resulting_assignee uuid,
  previous_human boolean, resulting_human boolean,
  previous_resumed boolean, resulting_resumed boolean,
  reason text not null check(length(reason) between 1 and 500), previous_status text not null, resulting_status text not null
);
create index support_case_latest on public.support_case_history(conversation_id,revision desc);
alter table public.support_case_history enable row level security;
revoke all on public.support_case_history from public,anon,authenticated,service_role;
-- Bind each protected update to a fresh journal entry, including service-side updates.
alter table public.support_conversations add column case_revision bigint;
create function public.check_support_transition() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if (old.status,old.assigned_to,to_jsonb(old)->'human_requested',to_jsonb(old)->'assistant_resumed',old.case_revision)
     is not distinct from
     (new.status,new.assigned_to,to_jsonb(new)->'human_requested',to_jsonb(new)->'assistant_resumed',new.case_revision)
    then return new; end if;
  if not exists(select from public.support_case_history h where h.conversation_id=old.id
    and h.revision=new.case_revision and h.revision>coalesce(old.case_revision,0) and (h.actor=auth.uid() or (auth.uid() is null and current_setting('role')='service_role'
      and ((h.actor_kind='assistant' and h.reason in ('Assistant handoff','Assistant limit'))
        or (h.actor_kind='user' and h.reason in ('Staff reply','Member turn')))))
    and h.previous_status=old.status and h.resulting_status=new.status
    and h.previous_assignee is not distinct from old.assigned_to
    and h.resulting_assignee is not distinct from new.assigned_to
    and h.previous_human is not distinct from (to_jsonb(old)->>'human_requested')::boolean
    and h.resulting_human is not distinct from (to_jsonb(new)->>'human_requested')::boolean
    and h.previous_resumed is not distinct from (to_jsonb(old)->>'assistant_resumed')::boolean
    and h.resulting_resumed is not distinct from (to_jsonb(new)->>'assistant_resumed')::boolean)
    then raise exception 'Audited case transition required'; end if;
  return new;
end $$;
revoke all on function public.check_support_transition() from public,anon,authenticated,service_role;
create trigger check_support_transition after update on public.support_conversations
for each row execute function public.check_support_transition();
-- Return only the current stage to the owner. Never project staff history or identities to members.
create function public.support_case_stage(p_id uuid) returns table(stage text,revision bigint)
language sql stable security definer set search_path=pg_catalog as $$
  select case when h.resulting_status=c.status or (h.stage not in ('resolved','resolved_successfully') and c.status::text not in ('resolved','closed','resolved_successfully')) then h.stage else c.status::text end,coalesce(h.revision,0)
  from public.support_conversations c left join lateral (
    select stage,revision,resulting_status from public.support_case_history where conversation_id=c.id order by revision desc limit 1
  ) h on true where c.id=p_id and ((c.user_id=auth.uid() and public.support_member_session()) or public.is_support_view_staff());
$$;
-- Both public entry points serialize on the conversation before deriving the
-- prior stage. Routing never accepts a caller-selected stage or reason.
create function public.transition_support_case(p_id uuid,p_revision bigint,p_status text,p_stage text,p_reason text,p_route text)
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare ticket public.support_conversations; current_stage record; mapped text; result bigint; human boolean;
  assignee uuid; resumed boolean; was_human boolean; was_resumed boolean;
begin
  if p_route='handoff' then
    if not public.support_member_session() then raise exception 'Member required' using errcode='42501'; end if;
  elsif not public.can_manage_support_case_stage() then
    raise exception 'Support permission required' using errcode='42501'; end if;
  select * into strict ticket from public.support_conversations where id=p_id
    and (p_route is distinct from 'handoff' or user_id=auth.uid()) for update;
  select * into strict current_stage from public.support_case_stage(p_id);
  was_human:=(to_jsonb(ticket)->>'human_requested')::boolean;
  was_resumed:=(to_jsonb(ticket)->>'assistant_resumed')::boolean;
  human:=was_human; resumed:=was_resumed; assignee:=ticket.assigned_to;
  if p_route in ('handoff','ai','human','assign') then
    if ticket.status::text in ('closed','resolved','resolved_successfully') then return null; end if;
    mapped:=ticket.status;
    p_stage:=case when current_stage.stage in ('reviewing','undergoing_verification')
      then current_stage.stage else 'pending' end;
    if p_route='assign' then
      assignee:=auth.uid();
      p_reason:=case when ticket.assigned_to is null then 'Staff assignment' else 'Staff reassignment' end;
    else
      if p_route<>'handoff' and not (to_jsonb(ticket) ?& array['human_requested','assistant_resumed']) then
        raise exception 'Assistant routing unavailable'; end if;
      mapped:=case when p_route='ai' then 'open' else 'pending_support' end;
      if to_jsonb(ticket) ? 'human_requested' then human:=p_route<>'ai'; end if;
      if to_jsonb(ticket) ? 'assistant_resumed' then resumed:=p_route='ai'; end if;
      if p_route<>'handoff' then assignee:=case when human then auth.uid() end; end if;
      p_reason:=case p_route when 'handoff' then 'Member requested human support'
        when 'human' then 'Staff takeover' else 'Staff returned case to assistant' end;
    end if;
  else
    if p_route is null then
      if p_revision is distinct from current_stage.revision or p_status is distinct from ticket.status then
        raise exception 'Case changed' using errcode='40001'; end if;
    elsif p_route in ('open','pending_member','pending_support','closed','resolved') then
      p_stage:=p_route;
      p_reason:='Legacy support action';
    else raise exception 'Unknown case action'; end if;
    mapped:=case when p_stage in ('open','pending_member','pending_support','closed') then p_stage
      when p_stage in ('resolved','resolved_successfully') then 'resolved' else 'pending_support' end;
    p_stage:=case when p_stage in ('open','pending_member','pending_support') then 'pending' when p_stage='closed' then 'resolved' else p_stage end;
    if p_stage is null or (p_stage=current_stage.stage and mapped=ticket.status) or p_stage not in ('pending','reviewing','undergoing_verification','resolved','resolved_successfully') then
      raise exception 'Invalid case stage' using errcode='22023'; end if;
  end if;
  insert into public.support_case_history(conversation_id,actor,previous_stage,stage,previous_status,resulting_status,
    previous_assignee,resulting_assignee,previous_human,resulting_human,previous_resumed,resulting_resumed,reason)
  values(p_id,auth.uid(),current_stage.stage,p_stage,ticket.status,mapped,ticket.assigned_to,assignee,
    was_human,human,was_resumed,resumed,coalesce(nullif(btrim(p_reason),''),'Manual stage change')) returning revision into result;
  if to_jsonb(ticket) ?& array['human_requested','assistant_resumed'] then
    update public.support_conversations set status=mapped,assigned_to=assignee,human_requested=human,
      assistant_resumed=resumed,case_revision=result,updated_at=clock_timestamp() where id=p_id;
  elsif to_jsonb(ticket) ? 'human_requested' then
    update public.support_conversations set status=mapped,assigned_to=assignee,human_requested=human,
      case_revision=result,updated_at=clock_timestamp() where id=p_id;
  else
    update public.support_conversations set status=mapped,assigned_to=assignee,
      case_revision=result,updated_at=clock_timestamp() where id=p_id;
  end if;
  if not found then raise exception 'Case update not confirmed'; end if;
  return result;
end; $$;
revoke all on function public.transition_support_case(uuid,bigint,text,text,text,text) from public,anon,authenticated,service_role;
create function public.set_support_case_stage(p_id uuid,p_revision bigint,p_status text,p_stage text,p_reason text default null) returns bigint
language sql security definer set search_path=pg_catalog as $$
  select public.transition_support_case(p_id,p_revision,p_status,p_stage,p_reason,null);
$$;
revoke all on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.support_case_stage(uuid),public.set_support_case_stage(uuid,bigint,text,text,text) to authenticated;
create function public.route_support_case(p_id uuid,p_action text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if p_action is null then raise exception 'Unknown case action'; end if;
  if public.transition_support_case(p_id,null,null,null,null,p_action) is null then return null; end if;
  return (select jsonb_build_object('id',id,'status',status) from public.support_conversations where id=p_id);
end $$;
revoke all on function public.route_support_case(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.route_support_case(uuid,text) to authenticated;
do $seal$
declare journal text;
begin
  set local search_path=pg_catalog;
  -- The case journal is installed after the boundary stamp. Pin it separately;
  -- dependent public case RPCs are intentionally revoked before containment.
  select 'case-journal-v4:' || md5(string_agg(item,E'\n' order by item)) into journal from (
    select concat_ws('|',p.oid,p.proowner,p.proacl,pg_get_functiondef(p.oid)) item
      from pg_proc p where p.pronamespace='public'::regnamespace
        and p.proname in ('check_support_transition','transition_support_case')
    union all
    select concat_ws('|',t.oid,t.tgenabled,t.tgfoid,pg_get_triggerdef(t.oid))
      from pg_trigger t where not t.tgisinternal and (t.tgfoid='public.check_support_transition()'::regprocedure
        or (t.tgrelid='public.support_conversations'::regclass and (t.tgtype & 16)=16))
    union all
    select concat_ws('|',a.attrelid,a.attname,a.atttypid,a.attnotnull,a.attidentity,a.attacl,
        c.relowner,c.relacl,c.relrowsecurity,pg_get_expr(d.adbin,d.adrelid))
      from pg_attribute a join pg_class c on c.oid=a.attrelid
      left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
      where a.attnum>0 and not a.attisdropped and (c.oid='public.support_case_history'::regclass
        or (c.oid='public.support_conversations'::regclass and a.attname='case_revision'))
    union all
    select concat_ws('|',indexrelid,indisvalid,indisready,pg_get_indexdef(indexrelid))
      from pg_index where indrelid='public.support_case_history'::regclass
    union all
    select concat_ws('|',conname,pg_get_constraintdef(oid)) from pg_constraint
      where conrelid='public.support_case_history'::regclass
  ) journal_manifest;
  execute format('comment on function public.check_support_transition() is %L',journal);
end $seal$;
commit;
