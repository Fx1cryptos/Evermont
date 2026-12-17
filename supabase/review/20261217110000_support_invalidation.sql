-- Review only. Requires audited private topic policies and existing message INSERT publisher.
-- Replace the two sentinels with reviewed literal topic values before staging; never use caller settings.
begin;
create function public.publish_support_invalidation() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare
  staff_topic constant text := '__STAFF_TOPIC__';
  member_template constant text := '__MEMBER_TEMPLATE__';
  owner_id uuid;
  event_name text;
begin
  if tg_table_name='support_messages' then
    if old.is_internal or new.is_internal or
      (old.read_by_member,old.read_by_support) is not distinct from (new.read_by_member,new.read_by_support)
      then return new; end if;
    event_name:='receipt';
  else
    event_name:='case';
  end if;
  select user_id into strict owner_id from public.support_conversations where id=new.conversation_id;
  perform realtime.send('{}'::jsonb,event_name,staff_topic,true);
  perform realtime.send('{}'::jsonb,event_name,replace(member_template,'{userId}',owner_id::text),true);
  return new;
end $$;
revoke all on function public.publish_support_invalidation() from public,anon,authenticated,service_role;
do $$
declare body text:=pg_get_functiondef('public.publish_support_invalidation()'::regprocedure);
begin
  if position('__STAFF_'||'TOPIC__' in body)>0 or position('__MEMBER_'||'TEMPLATE__' in body)>0
    or position('{userId}' in split_part(split_part(body,'member_template constant text := ',2),';',1))=0
    or to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then
    raise exception 'Private Broadcast configuration requires review'; end if;
end $$;
create trigger support_receipt_invalidation after update of read_by_member,read_by_support on public.support_messages
  for each row when (not old.is_internal and not new.is_internal) execute function public.publish_support_invalidation();
create trigger support_case_invalidation after insert on public.support_case_history
  for each row execute function public.publish_support_invalidation();
commit;
