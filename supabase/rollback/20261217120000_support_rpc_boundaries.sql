-- Emergency containment after disabling any installed dependent publishers and
-- RPCs. Keep member access and all audit rows. Do not restore legacy ALL access.
-- Staff APIs using service_role must also be paused separately for containment.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
-- Preserve the invoker, its exact INSERT ACLs, restrictive member write checks,
-- rate-limit triggers and request index. Do not recreate the permissive ALL policy.
-- Stop on a different migration version rather than leaving member sends blocked.
lock table public.support_conversations, public.support_messages in access exclusive mode;
-- Bind containment to the installed predicates, role targets, helper bodies and ACLs.
do $stamp$
declare fingerprint text; journal text;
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
  if to_regclass('public.support_case_history') is null or not exists (
    select from pg_trigger where tgrelid='public.support_conversations'::regclass
      and tgname='check_support_transition' and tgfoid=to_regprocedure('public.check_support_transition()')
      and tgtype=17 and tgenabled='O' and tgqual is null and not tgisinternal
  ) then raise exception 'Unexpected support version: missing or inactive journal guard'; end if;
  lock table public.support_case_history in access exclusive mode;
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
  if journal is null or journal is distinct from obj_description(to_regprocedure('public.check_support_transition()'),'pg_proc')
     or fingerprint is distinct from obj_description(to_regprocedure('public.support_member_session()'),'pg_proc')
     or (select count(*) from pg_policy where polrelid in
       ('public.support_messages'::regclass,'public.support_conversations'::regclass)
       and polname in ('conversation_staff_read','conversation_read_limit','message_read_limit','conversation_member_fields','message_member_fields','conversation_no_update','conversation_no_delete','message_no_update','message_no_delete') and not polpermissive) <> 8
     or has_function_privilege('authenticated','public.mark_support_messages_read(uuid)','EXECUTE')
  then raise exception 'Unexpected support version, predicates, grants or RPC definitions; containment aborted'; end if;
  if exists(select from pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in ('add_internal_support_note','set_support_case_stage','support_case_stage','route_support_case')
    and (has_function_privilege('authenticated',p.oid,'EXECUTE')
      or has_function_privilege('anon',p.oid,'EXECUTE')
      or has_function_privilege('service_role',p.oid,'EXECUTE'))) then
    raise exception 'Pause dependent note and case RPCs before containment';
  end if;
  if exists(select from pg_trigger where tgname in ('support_receipt_invalidation','support_case_invalidation')
    and tgenabled<>'D' and tgrelid in ('public.support_messages'::regclass,to_regclass('public.support_case_history'))) then
    raise exception 'Pause support invalidation publishers before containment';
  end if;
  -- Validate before changing the INSERT triggers included in the fingerprint.
  -- With no bridge installed, no automatic routing objects should exist.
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
          and not tgisinternal and (tgtype & 4)=4 and
          ((tgname='route_support_member_turn' and tgfoid=to_regprocedure('public.route_support_member_turn()'))
          or (tgname='on_human_support_reply' and tgfoid=to_regprocedure('public.on_human_support_reply()')))) <> 2
    then raise exception 'Partial or unexpected routing bridge; containment aborted'; end if;
    alter table public.support_messages disable trigger route_support_member_turn;
    alter table public.support_messages disable trigger on_human_support_reply;
    revoke execute on function public.record_support_turn(uuid,uuid,text),
      public.claim_support_assistant(uuid,uuid,uuid,uuid),
      public.complete_support_assistant(uuid,uuid,uuid,uuid,text)
      from public,anon,authenticated,service_role;
    if exists(select from pg_proc p cross join unnest(array['anon','authenticated','service_role']::name[]) client
        where p.pronamespace='public'::regnamespace and p.proname in
          ('record_support_turn','claim_support_assistant','complete_support_assistant')
        and has_function_privilege(client,p.oid,'EXECUTE'))
      or exists(select from pg_trigger where tgenabled<>'D' and tgfoid in
        (to_regprocedure('public.route_support_member_turn()'),to_regprocedure('public.on_human_support_reply()')))
    then raise exception 'Routing still enabled; containment aborted'; end if;
  end if;
end $stamp$;
-- Remove the authenticated staff branch before disabling its helper.
alter policy message_member_fields on public.support_messages
  with check (public.support_member_session() and sender_id=auth.uid() and sender_role='member'
    and is_internal is false and client_request_id is not null
    and client_request_id::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and length(btrim(body)) between 1 and 4000
    and exists(select from public.support_conversations c where c.id=conversation_id
      and c.user_id=auth.uid() and c.status::text not in ('closed','resolved','resolved_successfully')));
alter policy conversation_read_limit on public.support_conversations
  using (public.support_member_session() and user_id=auth.uid());
alter policy message_read_limit on public.support_messages
  using (public.support_member_session() and not is_internal and exists
    (select from public.support_conversations c where c.id=conversation_id and c.user_id=auth.uid()));
drop policy conversation_staff_read on public.support_conversations;
revoke execute on function public.is_support_note_staff(),public.can_manage_support_case_stage()
  from public,anon,authenticated,service_role;
commit;
