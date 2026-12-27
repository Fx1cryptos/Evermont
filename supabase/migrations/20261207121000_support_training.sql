begin;
alter table public.support_knowledge_articles add column if not exists category text not null default 'FAQ'
 check(length(trim(category)) between 1 and 80);
create table public.support_ai_settings (
 singleton boolean primary key default true check(singleton),
 primary_provider text not null default 'gemini' check(primary_provider in ('gemini','openai','anthropic','ollama','off')),
 fallback_provider text not null default 'off' check(fallback_provider in ('gemini','openai','anthropic','ollama','off')),
 models jsonb not null default '{}' check(jsonb_typeof(models)='object' and octet_length(models::text)<=600 and (models-'gemini'-'openai'-'anthropic'-'ollama')='{}'),
 enabled_categories text not null default '' check(length(enabled_categories)<=500),
 response_style text not null default 'direct' check(response_style in ('direct','courteous')),
 instructions text not null default '' check(length(instructions)<=600),
 escalation_terms text not null default '' check(length(escalation_terms)<=500),
 min_matches integer not null default 1 check(min_matches between 1 and 5),
 check(primary_provider<>fallback_provider or fallback_provider='off')
);
insert into public.support_ai_settings default values;
create table public.support_ai_revisions (
 id bigint generated always as identity primary key, kind text not null, item text not null,
 value jsonb not null, editor uuid, created_at timestamptz not null default now()
);
create table public.support_ai_feedback (
 reviewed_by uuid, reviewed_at timestamptz, message_id uuid primary key references public.support_messages(id), suggestion text not null check(length(trim(suggestion)) between 1 and 1800),
 editor uuid not null default auth.uid(), created_at timestamptz not null default now()
);
create table public.support_ai_usage (
 id bigint generated always as identity primary key, provider text not null, model text not null,
 result text not null, duration_ms integer not null, tokens integer, created_at timestamptz not null default now()
);
alter table public.support_ai_settings enable row level security;
alter table public.support_ai_revisions enable row level security;
alter table public.support_ai_feedback enable row level security;
alter table public.support_ai_usage enable row level security;
revoke all on public.support_ai_settings,public.support_ai_revisions,public.support_ai_feedback,public.support_ai_usage from public,anon,authenticated;
grant select on public.support_ai_settings,public.support_ai_feedback,public.support_ai_revisions,public.support_ai_usage to authenticated;
grant update(enabled_categories,models,response_style,primary_provider,fallback_provider,instructions,escalation_terms,min_matches) on public.support_ai_settings to authenticated;
grant insert(message_id,suggestion) on public.support_ai_feedback to authenticated;
grant select on public.support_ai_settings to service_role;
grant insert on public.support_ai_usage to service_role;
grant usage on sequence public.support_ai_usage_id_seq to service_role;
create policy settings_read on public.support_ai_settings for select to authenticated using(public.can_edit_support_knowledge());
create policy settings_edit on public.support_ai_settings for update to authenticated using(public.can_edit_support_knowledge() and current_setting('request.jwt.claims',true)::jsonb->>'aal'='aal2');
create policy revisions_read on public.support_ai_revisions for select to authenticated using(public.can_edit_support_knowledge());
create policy usage_read on public.support_ai_usage for select to authenticated using(public.can_edit_support_knowledge());
create policy feedback_read on public.support_ai_feedback for select to authenticated using(public.can_edit_support_knowledge());
create policy feedback_add on public.support_ai_feedback for insert to authenticated with check(public.can_edit_support_knowledge()
 and editor=auth.uid() and exists(select 1 from public.support_messages where id=message_id and not is_internal and sender_role='system'));
create function public.audit_support_training() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.support_ai_revisions(kind,item,value,editor) values(tg_table_name,coalesce(to_jsonb(new)->>'topic','settings'),to_jsonb(new),auth.uid());
 return new;
end $$;
revoke all on function public.audit_support_training() from public,anon,authenticated;
insert into public.support_ai_revisions(kind,item,value) select 'support_knowledge_articles',topic,to_jsonb(a) from public.support_knowledge_articles a;
insert into public.support_ai_revisions(kind,item,value) select 'support_ai_settings','settings',to_jsonb(s) from public.support_ai_settings s;
create trigger audit_knowledge_write after insert or update on public.support_knowledge_articles for each row execute function public.audit_support_training();
create trigger audit_ai_config after update on public.support_ai_settings for each row execute function public.audit_support_training();
create function public.review_ai_feedback(p_message uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.can_edit_support_knowledge() then raise insufficient_privilege;end if;
 update public.support_ai_feedback set reviewed_by=auth.uid(),reviewed_at=now() where message_id=p_message and reviewed_at is null;
 return found;
end $$;
revoke all on function public.review_ai_feedback(uuid) from public,anon;
grant execute on function public.review_ai_feedback(uuid) to authenticated;
-- Editorial drafts need the normal admin role. Live content changes additionally
-- require a verified second factor; the revision trigger records the actor and text.
create function public.require_verified_publisher() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user='authenticated' and (new.published or (tg_op='UPDATE' and old.published))
  and (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal') is distinct from 'aal2'
 then raise insufficient_privilege;end if;
 return new;
end $$;
revoke all on function public.require_verified_publisher() from public,anon,authenticated;
create trigger require_verified_publisher before insert or update on public.support_knowledge_articles
 for each row execute function public.require_verified_publisher();
commit;
