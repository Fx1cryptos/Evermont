-- Review draft. Run only against a separately authorized target.
-- Requires PostgreSQL 15+ and Supabase migration history and Storage catalogs.
-- Run the operator preflight first. Missing/inaccessible catalogs abort this
-- query rather than silently reporting an empty migration or bucket inventory.
-- Export only the SELECT result. No auth users, messages or object rows are read.
begin transaction read only;
set local search_path = pg_catalog;

with scope(schema_name) as (
  values ('public'), ('auth'), ('storage'), ('realtime'), ('supabase_migrations')
), roles as (
  select oid, rolname, rolinherit, rolbypassrls, rolsuper from pg_roles
  where rolname in ('anon','authenticated','service_role')
), relations as (
  select c.*, n.nspname, n.nspname || '.' || c.relname as qualified
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where (n.nspname='public' and (
           c.relname ~ '(support|message|conversation|attachment|receipt)' or
           c.relname in ('profiles','admin_roles')))
     or (n.nspname='auth' and c.relname='users')
     or (n.nspname='storage' and c.relname in ('objects','buckets'))
     or (n.nspname='realtime' and c.relname='messages')
), sequences as (
  select c.oid, n.nspname || '.' || c.relname as qualified
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where c.relkind='S' and (
    c.oid in (select oid from relations) or exists (
      select from pg_depend d join relations r on r.oid=d.refobjid
      where d.classid='pg_class'::regclass and d.objid=c.oid
        and d.refclassid='pg_class'::regclass and d.deptype in ('a','i')
    )
  )
), triggers as (
  select t.*, r.qualified from pg_trigger t join relations r on r.oid=t.tgrelid
  where not t.tgisinternal
), routines as (
  select p.*, n.nspname, p.oid::regprocedure::text as signature
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where p.prokind in ('f','p') and (
    p.oid in (select tgfoid from triggers)
    or (n.nspname='public' and (
      p.proname ~ '(support|message|conversation|attachment|receipt|staff|profile)' or
      p.prosrc ~ 'support_'
    ))
  )
), grant_subjects as (
  select oid from roles
  union select proowner from routines
  union select relowner from relations
), items(kind, object_name, details) as (
  select 'migration', version::text, '{}'::jsonb
    from supabase_migrations.schema_migrations
  union all
  select 'bucket', id, jsonb_build_object(
    'public',public,'file_size_limit',file_size_limit,
    'allowed_mime_types',allowed_mime_types)
    from storage.buckets
  union all
  select 'role', rolname, jsonb_build_object(
    'inherits',rolinherit,'bypass_rls',rolbypassrls,'superuser',rolsuper) from roles
  union all
  select 'role membership', member.rolname, jsonb_build_object(
    'granted_role', granted.rolname,'admin_option',m.admin_option,
    'inherit_option',to_jsonb(m) -> 'inherit_option',
    'set_option',to_jsonb(m) -> 'set_option',
    'privileges_available_without_set_role',pg_has_role(member.oid,granted.oid,'USAGE'))
    from pg_auth_members m join pg_roles member on member.oid=m.member
    join pg_roles granted on granted.oid=m.roleid
    where exists (select from grant_subjects s where
      s.oid=m.member or pg_has_role(s.oid,m.member,'MEMBER'))
  union all
  select 'schema', s.schema_name, jsonb_build_object(
    'present',n.oid is not null,'owner',pg_get_userbyid(n.nspowner),'acl',n.nspacl)
    from scope s left join pg_namespace n on n.nspname=s.schema_name
  union all
  select 'schema grants', n.nspname, jsonb_build_object(
    'role',r.rolname,'usage',has_schema_privilege(r.oid,n.oid,'USAGE'),
    'create',has_schema_privilege(r.oid,n.oid,'CREATE'))
    from scope s join pg_namespace n on n.nspname=s.schema_name cross join roles r
  union all
  select 'sequence grants', s.qualified, jsonb_build_object(
    'role',r.rolname,'usage',has_sequence_privilege(r.oid,s.oid,'USAGE'),
    'select',has_sequence_privilege(r.oid,s.oid,'SELECT'),
    'update',has_sequence_privilege(r.oid,s.oid,'UPDATE'))
    from sequences s cross join roles r
  union all
  select 'relation', qualified, jsonb_build_object(
    'kind',relkind,'rls',relrowsecurity,'force_rls',relforcerowsecurity,
    'owner',pg_get_userbyid(relowner),'acl',relacl,
    'replica_identity',relreplident,
    'replica_identity_index',(select ci.relname from pg_index i
      join pg_class ci on ci.oid=i.indexrelid where i.indrelid=r.oid and i.indisreplident))
    from relations r
  union all
  select 'view', qualified, jsonb_build_object(
    'security_invoker',coalesce((select option_value::boolean from pg_options_to_table(reloptions)
      where option_name='security_invoker'),false),
    'security_barrier',coalesce((select option_value::boolean from pg_options_to_table(reloptions)
      where option_name='security_barrier'),false),
    'definition_sha256',encode(sha256(convert_to(pg_get_viewdef(oid),'UTF8')),'hex'))
    from relations where relkind in ('v','m')
  union all
  select 'column',qualified,jsonb_build_array(attname,format_type(atttypid,atttypmod),attnotnull,attacl)
    from relations join pg_attribute on attrelid=oid where attnum>0 and not attisdropped
  union all
  select 'table grants',t.qualified,jsonb_build_array(r.rolname,g.priv,
    has_table_privilege(r.oid,t.oid,g.priv))
    from relations t cross join roles r
    cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) g(priv)
    where t.relkind in ('r','p','v','m')
  union all
  select 'column grants',t.qualified,jsonb_build_array(a.attname,r.rolname,g.priv,
    has_column_privilege(r.oid,t.oid,a.attnum,g.priv))
    from relations t join pg_attribute a on a.attrelid=t.oid
    cross join roles r cross join unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) g(priv)
    where t.relkind in ('r','p','v','m') and a.attnum>0 and not a.attisdropped
  union all
  select 'policy',p.schemaname||'.'||p.tablename,jsonb_build_object(
    'name',p.policyname,'command',p.cmd,'mode',p.permissive,'roles',p.roles,
    'using_sha256',encode(sha256(convert_to(p.qual,'UTF8')),'hex'),
    'check_sha256',encode(sha256(convert_to(p.with_check,'UTF8')),'hex'))
    from pg_policies p where exists (
      select from relations r where r.nspname=p.schemaname and r.relname=p.tablename
    )
  union all
  select 'constraint',qualified,jsonb_build_array(conname,contype,convalidated,
    encode(sha256(convert_to(pg_get_constraintdef(k.oid),'UTF8')),'hex'))
    from relations join pg_constraint k on conrelid=relations.oid
  union all
  select 'index',qualified,jsonb_build_array(ci.relname,i.indisunique,i.indisvalid,i.indisreplident,
    encode(sha256(convert_to(pg_get_indexdef(i.indexrelid),'UTF8')),'hex'))
    from relations join pg_index i on i.indrelid=relations.oid join pg_class ci on ci.oid=i.indexrelid
  union all
  select 'trigger',qualified,jsonb_build_array(tgname,tgenabled,tgfoid::regprocedure::text,
    encode(sha256(convert_to(pg_get_triggerdef(oid),'UTF8')),'hex'))
    from triggers
  union all
  select 'routine',p.signature,jsonb_build_object(
    'owner',pg_get_userbyid(p.proowner),'acl',p.proacl,'security_definer',p.prosecdef,
    'owner_superuser',o.rolsuper,'owner_bypass_rls',o.rolbypassrls,
    'owner_inherits',o.rolinherit,'volatility',p.provolatile,'kind',p.prokind,
    'search_path',(select substr(setting,length('search_path=')+1)
      from unnest(p.proconfig) setting where setting like 'search_path=%'),
    'row_security',(select substr(setting,length('row_security=')+1)
      from unnest(p.proconfig) setting where setting like 'row_security=%'),
    'execute',(select jsonb_object_agg(r.rolname,has_function_privilege(r.oid,p.oid,'EXECUTE')) from roles r),
    'public_execute',exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner)))
      where grantee=0 and privilege_type='EXECUTE'),
    'definition_sha256',encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'))
    from routines p left join pg_roles o on o.oid=p.proowner
  union all
  select 'publication',pubname,jsonb_build_object(
    'all_tables',puballtables,'insert',pubinsert,'update',pubupdate,
    'delete',pubdelete,'truncate',pubtruncate,'via_partition_root',pubviaroot,
    'owner',pg_get_userbyid(pubowner)) from pg_publication
  union all
  select 'published table',p.schemaname||'.'||p.tablename,jsonb_build_object(
    'publication',p.pubname,'columns',p.attnames,
    'filter_sha256',encode(sha256(convert_to(p.rowfilter,'UTF8')),'hex'))
    from pg_publication_tables p join relations r on r.nspname=p.schemaname and r.relname=p.tablename
)
select kind,object_name,details from items order by kind,object_name,details;
rollback;
