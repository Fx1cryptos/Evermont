-- REVIEW ONLY. Provision under a dedicated trusted owner in a disposable database.
-- No operator, grant of authority, or issuer credential is seeded by this file.
begin;
create schema evermont_identifiers;
revoke all on schema evermont_identifiers from public,anon,authenticated,service_role;

-- Independently issued, time-limited approvals. No browser/API role may issue them.
-- Cutover binds a named database login; an opening binds a verified gateway session.
create table evermont_identifiers.authorizations(
  evidence_id uuid primary key,
  actor_id uuid not null,
  approved_by uuid not null check(approved_by<>actor_id),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  used_at timestamptz,
  login_oid oid,
  retired_count bigint,
  session_id uuid,
  member_id uuid,
  account_type text,
  currency text,
  check ((login_oid is not null and retired_count is not null and retired_count>=0 and
    session_id is null and member_id is null and account_type is null and currency is null)
   or (login_oid is null and retired_count is null and session_id is not null
    and member_id is not null and account_type is not null and currency is not null))
);
create table evermont_identifiers.retired_inventory(
  number_text text primary key check(number_text ~ '^[0-9]{1,17}$'),
  account_id uuid not null,
  evidence_id uuid not null references evermont_identifiers.authorizations
);
alter table evermont_identifiers.authorizations enable row level security;
alter table evermont_identifiers.retired_inventory enable row level security;
revoke all on all tables in schema evermont_identifiers from public,anon,authenticated,service_role;
commit;
