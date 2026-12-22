-- REVIEW ONLY. Replaces 20261216090000 for the member invoker with narrow INSERT grants.
-- Use the database owner. Confirm effective receipt checks, private topics, existing
-- permissive member reads, RPC ownership and trigger definitions before staging.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
lock table public.support_conversations, public.support_messages in access exclusive mode;

do $preflight$
declare
  t regclass;
  client name;
  expected text[];
  actual text[];
  signature text;
begin
  if to_regclass('public.profiles') is null then raise exception 'Verify profiles.id membership mapping'; end if;
  select polname into signature from pg_policy where polrelid in
    ('public.support_messages'::regclass,'public.support_conversations'::regclass)
    and polname in ('conversation_staff_read','conversation_read_limit','message_read_limit','conversation_member_fields','message_member_fields','conversation_no_update','conversation_no_delete','message_no_update','message_no_delete') limit 1;
  if found then raise exception 'Support policy collision: %; reconcile existing version',signature; end if;
  select proname into signature from pg_proc where pronamespace='public'::regnamespace
    and proname in ('support_member_session','can_manage_support_case_stage','is_support_note_staff') limit 1;
  if found then raise exception 'Support helper collision: %; reconcile existing version',signature; end if;
  if exists(select from pg_policy where polrelid in
    ('public.support_messages'::regclass,'public.support_conversations'::regclass)
    and not polpermissive and polcmd in ('*','a','r')
    and (0=any(polroles) or 'authenticated'::regrole=any(polroles))) then
    raise exception 'Review existing restrictive SELECT/INSERT policies for staff compatibility';
  end if;
  if not exists(select from pg_policy where polrelid='public.support_messages'::regclass
    and polname='support_messages_staff_insert' and polpermissive and polcmd='a'
    and pg_get_expr(polwithcheck,polrelid) like '%is_support_reply_staff()%') then
    raise exception 'Expected reviewed permissive staff reply policy';
  end if;
  foreach t in array array['public.support_conversations'::regclass,'public.support_messages'::regclass] loop
    if not (select relrowsecurity from pg_class where oid=t)
       or not has_table_privilege('authenticated',t,'SELECT')
       or has_any_column_privilege('anon',t,'SELECT') then
      raise exception 'Unexpected read or RLS baseline: %',t;
    end if;
    -- The invoker uses these exact columns. Compare effective privileges,
    -- including inherited grants; never repair drift by changing ACLs here.
    foreach client in array array['anon','authenticated'] loop
      if has_table_privilege(client,t,'INSERT,UPDATE,DELETE,TRUNCATE')
         or has_any_column_privilege(client,t,'UPDATE') then
        raise exception 'Unexpected effective write privileges for % on %',client,t;
      end if;
      expected := case
        when client='anon' then array[]::text[]
        when t='public.support_conversations'::regclass then array['subject','user_id']
        else array['body','client_request_id','conversation_id','is_internal','sender_id','sender_role'] end;
      actual := array(select a.attname::text from pg_attribute a
        where a.attrelid=t and a.attnum>0 and not a.attisdropped
          and has_column_privilege(client,t,a.attnum,'INSERT'));
      if not (actual @> expected and actual <@ expected) then
        raise exception 'Unexpected INSERT columns for % on %: expected %, found %',client,t,expected,actual;
      end if;
    end loop;
    -- Restrictive policies cannot authorize writes on their own.
    if not exists(select from pg_policy pol where pol.polrelid=t and pol.polpermissive
      and pol.polcmd in ('a','*') and pol.polname <> 'support_conversations_staff_all'
      and (0=any(pol.polroles) or 'authenticated'::regrole=any(pol.polroles))) then
      raise exception 'Missing permissive INSERT policy for %',t;
    end if;
  end loop;
  if not exists(select from pg_policy where polrelid='public.support_conversations'::regclass
    and polname='support_conversations_staff_all' and polcmd='*' and polpermissive
    and pg_get_expr(polqual,polrelid) like '%is_support_staff()%') then
    raise exception 'Unexpected legacy policy. Reconcile the target snapshot first.';
  end if;
  -- The earlier drafts change case fields without a journal revision. Do not
  -- combine them with the case guard until each writer has been reconciled.
  if exists(select from pg_trigger t join pg_proc p on p.oid=t.tgfoid
      where t.tgrelid='public.support_messages'::regclass and t.tgenabled<>'D'
        and p.proname in ('on_human_support_reply','route_support_member_turn')
        and (p.prosrc not like '%public.record_support_turn(%' or p.prosrc ilike '%update%support_conversations%'))
    or exists(select from pg_proc p where p.pronamespace='public'::regnamespace
      and p.proname in ('claim_support_assistant','complete_support_assistant')
      and p.prosrc ilike '%update%support_conversations%') then
    raise exception 'Reconcile legacy routing writers before staging';
  end if;
  -- Refuse an orphaned routine even if its trigger was already removed.
  if exists(select from pg_proc where pronamespace='public'::regnamespace and proname in
    ('record_support_turn','claim_support_assistant','complete_support_assistant',
     'on_human_support_reply','route_support_member_turn')) then
    if (select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in
        ('record_support_turn','claim_support_assistant','complete_support_assistant',
         'on_human_support_reply','route_support_member_turn')) <> 5
      or to_regprocedure('public.record_support_turn(uuid,uuid,text)') is null
      or to_regprocedure('public.claim_support_assistant(uuid,uuid,uuid,uuid)') is null
      or to_regprocedure('public.complete_support_assistant(uuid,uuid,uuid,uuid,text)') is null
      or (select count(*) from pg_trigger where tgrelid='public.support_messages'::regclass
          and not tgisinternal and tgenabled='O' and
          ((tgname='route_support_member_turn' and tgtype=7 and tgfoid=to_regprocedure('public.route_support_member_turn()'))
          or (tgname='on_human_support_reply' and tgtype=5 and tgfoid=to_regprocedure('public.on_human_support_reply()')))) <> 2
    then raise exception 'Partial or unexpected routing bridge'; end if;
  end if;
  if exists(select from public.admin_roles group by user_id having count(*)>1) then
    raise exception 'Ambiguous staff assignments require review';
  end if;
  -- Require the same conflict arbiter even on deployments without the assistant.
  if not exists(select from pg_index where indexrelid=to_regclass('public.support_member_request_once')
      and indrelid='public.support_messages'::regclass and indisunique and indisvalid and indisready and indimmediate
      and pg_get_indexdef(indexrelid)='CREATE UNIQUE INDEX support_member_request_once ON public.support_messages USING btree (sender_id, client_request_id) WHERE (client_request_id IS NOT NULL)')
    then raise exception 'Missing or incompatible support_member_request_once'; end if;
  -- Submission must retain caller RLS. Receipt functions remain definers.
  if not exists(select from pg_proc p
    where p.oid=to_regprocedure('public.submit_member_support_message(uuid,uuid,text,text)')
      and not p.prosecdef and p.prorettype='uuid'::regtype
      and has_function_privilege('authenticated',p.oid,'EXECUTE')
      and not has_function_privilege('anon',p.oid,'EXECUTE')) then
    raise exception 'Expected authenticated member submission SECURITY INVOKER';
  end if;
  foreach signature in array array[
    'public.is_support_view_staff()',
    'public.is_support_reply_staff()',
    'public.mark_member_support_messages_read(uuid)',
    'public.mark_support_messages_read(uuid)'
  ] loop
    if not exists(select from pg_proc p where p.oid=to_regprocedure(signature)
      and p.prosecdef and has_function_privilege('authenticated',p.oid,'EXECUTE')
      and not has_function_privilege('anon',p.oid,'EXECUTE')
      and exists(select from unnest(p.proconfig) c where c in ('search_path=""','search_path=','search_path=pg_catalog'))) then
      raise exception 'Verify protected RPC and grants before proceeding: %',signature;
    end if;
  end loop;
end $preflight$;

-- Existing view and reply helpers remain authoritative. Require a single role
-- record for the new management operations. No new direct client DML rights.
-- Support identity includes applicants using MembershipInquiry. This is
-- not evidence of an active membership or entitlement to financial services.
create function public.support_member_session() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
  select auth.uid() is not null and exists(select from public.profiles where id=auth.uid())
    and not exists(select from public.admin_roles where user_id=auth.uid());
$$;
create function public.can_manage_support_case_stage() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
  select auth.uid() is not null and public.is_support_reply_staff() and count(*)=1
    and bool_and(role in ('SUPER_ADMIN','ADMIN','SUPPORT'))
  from public.admin_roles where user_id=auth.uid();
$$;
create function public.is_support_note_staff() returns boolean
language sql stable security invoker set search_path=pg_catalog as $$
  select public.can_manage_support_case_stage();
$$;
revoke all on function public.support_member_session(),public.can_manage_support_case_stage(),
  public.is_support_note_staff() from public,anon,authenticated,service_role;
grant execute on function public.support_member_session(),public.can_manage_support_case_stage(),
  public.is_support_note_staff() to authenticated;

drop policy support_conversations_staff_all on public.support_conversations;
create policy conversation_staff_read on public.support_conversations for select to authenticated
  using (public.is_support_view_staff());
create policy conversation_read_limit on public.support_conversations as restrictive for select to authenticated
  using (public.is_support_view_staff() or (public.support_member_session() and user_id=auth.uid()));
create policy message_read_limit on public.support_messages as restrictive for select to authenticated
  using ((not is_internal or public.is_support_note_staff()) and
    (public.is_support_view_staff() or (public.support_member_session() and exists
      (select from public.support_conversations c where c.id=conversation_id and c.user_id=auth.uid()))));

-- Keep the member INSERT policies and the invoker's grants. Staff writes use
-- the server API, existing staff reply policy or staff-only note RPC. Existing rate-limit
-- triggers, request uniqueness and permissive member policies remain required.
create policy conversation_member_fields on public.support_conversations as restrictive for insert to authenticated
  with check (public.support_member_session() and user_id=auth.uid() and status='open'
    and assigned_to is null and length(btrim(subject)) between 1 and 120);
create policy message_member_fields on public.support_messages as restrictive for insert to authenticated
  with check (sender_id=auth.uid() and
    ((public.support_member_session() and sender_role='member') or
     (public.can_manage_support_case_stage() and sender_role='support'))
    and is_internal is false and client_request_id is not null
    and client_request_id::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and length(btrim(body)) between 1 and 4000
    and exists(select from public.support_conversations c where c.id=conversation_id
      and (c.user_id=auth.uid() or public.can_manage_support_case_stage()) and c.status::text not in ('closed','resolved','resolved_successfully')));
create policy conversation_no_update on public.support_conversations as restrictive for update to authenticated using(false) with check(false);
create policy conversation_no_delete on public.support_conversations as restrictive for delete to authenticated using(false);
create policy message_no_update on public.support_messages as restrictive for update to authenticated using(false) with check(false);
create policy message_no_delete on public.support_messages as restrictive for delete to authenticated using(false);
-- Staff receipts go through api/support.ts staff-read (validated message IDs).
-- Keep the original function and owner intact; the deployed view check is too broad.
revoke execute on function public.mark_support_messages_read(uuid) from public,anon,authenticated;
do $$ begin
  if has_function_privilege('authenticated','public.mark_support_messages_read(uuid)','EXECUTE')
    then raise exception 'Inherited staff receipt access remains'; end if;
end $$;

-- Bind containment to the installed predicates, role targets, helper bodies and ACLs.
do $stamp$
declare fingerprint text;
begin
  select 'rpc-boundaries-v4:' || md5(string_agg(item,E'\n' order by item)) into fingerprint from (
    select concat_ws('|',polrelid,polname,polcmd,polpermissive,polroles,
      pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid)) item
    from pg_policy where polrelid in ('public.support_messages'::regclass,'public.support_conversations'::regclass)
    union all
    select concat_ws('|',oid,proowner,proacl,pg_get_functiondef(oid)) from pg_proc
    where pronamespace='public'::regnamespace and proname in ('support_member_session','can_manage_support_case_stage','is_support_note_staff',
      'is_support_view_staff','is_support_reply_staff','submit_member_support_message',
      'mark_support_messages_read','mark_member_support_messages_read',
      'record_support_turn','claim_support_assistant','complete_support_assistant',
      'on_human_support_reply','route_support_member_turn')
    union all
    select concat_ws('|',i.indexrelid,i.indisvalid,i.indisready,pg_get_indexdef(i.indexrelid))
    from pg_index i where i.indrelid='public.support_messages'::regclass and i.indisunique
    union all
    select concat_ws('|',t.tgenabled,pg_get_triggerdef(t.oid),pg_get_functiondef(t.tgfoid))
    from pg_trigger t where t.tgrelid in ('public.support_messages'::regclass,'public.support_conversations'::regclass)
      and not t.tgisinternal and (t.tgtype & 4)=4
    union all
    select concat_ws('|',c.oid,client,has_table_privilege(client,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE'),
      has_table_privilege(client,c.oid,'SELECT'),has_any_column_privilege(client,c.oid,'UPDATE'),
      has_any_column_privilege(client,c.oid,'INSERT'))
    from pg_class c cross join unnest(array['anon','authenticated']::name[]) client
    where c.oid in ('public.support_messages'::regclass,'public.support_conversations'::regclass)
    union all
    select concat_ws('|',a.attrelid,a.attname,a.attacl,c.relacl,c.relrowsecurity,
      has_column_privilege('authenticated',c.oid,a.attnum,'INSERT'),
      has_column_privilege('authenticated',c.oid,a.attnum,'UPDATE'))
    from pg_attribute a join pg_class c on c.oid=a.attrelid
    where a.attrelid in ('public.support_messages'::regclass,'public.support_conversations'::regclass)
      and a.attnum>0 and not a.attisdropped and (a.attname <> 'case_revision' or a.attacl is not null)
  ) manifest;
  execute format('comment on function public.support_member_session() is %L',fingerprint);
end $stamp$;
commit;
