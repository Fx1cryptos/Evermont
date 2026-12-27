<!-- coderabbit-ai-generated:v1 -->

# Supabase — hosted verification BLOCKED

MIGRATIONS_FAILED remains unresolved. No hosted catalog or SQL access used. Stop before applying anything. Obtain project identity, PostgreSQL version, failing migration version and SQLSTATE, migration history and hashes, dependency catalog, effective grants, memberships, RLS including FORCE/BYPASS, existing RPC signatures and owners, Auth triggers, storage policies, publication filters and backup/PITR restore evidence. Do not assume the Git filesystem is migration history.

## December order after baseline prerequisites

1. 20261203120000_member_activity_page.sql — proposed
2. 20261203121000_support_operations.sql — proposed
3. 20261207120000_support_runtime.sql — proposed
4. 20261207121000_support_training.sql — proposed
5. 20261207122000_staff_support_alerts.sql — proposed
6. 20261207123000_audited_staff_roles.sql — proposed
7. 20261207124000_support_write_reconciliation.sql — proposed
8. 20261208100000_verified_member_username.sql — proposed
9. 20261208120000_support_typing_realtime.sql — proposed
10. 20261213100000_super_admin_account_opening.sql — historical main, unchanged
11. 20261213110000_verified_funding_review.sql — historical main, unchanged
12. 20261213120000_pending_funding_intents_admin_coordination.sql — historical main, unchanged
13. 20261225131000_support_private_client_boundary.sql — proposed
14. 20261225132000_internal_evermont_credits.sql — proposed
15. 20261225133000_verified_secondary_contacts.sql — proposed
16. 20261225134000_filter_sample_activity.sql — proposed
17. 20261227160000_financial_authorization.sql — proposed

The recovered December 3–8 files predate existing main versions. Do not blindly push, include all or mark applied. Reconcile each installed object and version. If an earlier version is absent on a later installation, prepare a separately reviewed forward port of missing definitions before staging. Most files are single-run DDL. Require existing profiles, admin_roles, audit_logs, accounts, ledger_entries, Auth functions/roles, support schema and service worker grants. See support-schema-reconciliation.md for objects outside migration history. Validate the existing activity function, receipt and notification RPCs, training tables, managed-role checks, username triggers and private typing policies. Check private Realtime access before enabling attachments.

The December 25 policies constrain support conversations and messages, including non-internal inserts with matching sender and owner. Preserve service-only notes and authenticated minimum column privileges. Credits have their own request key, bounded units, RLS, service-authorized actor and audit. Contact events and preferences are distinct from login; validate managed auth.users trigger permission and transition columns. The activity replacement rejects sample rows before paging. Inspect collisions and optional legacy transaction schema.

The December 27 transaction replaces the widened December 13 financial functions with explicit definitions, restores Super Admin write checks and requires AAL2. Guard helpers have fixed paths. Confirm trusted common owner and JWT issuer; ordinary roles must never set trusted claims. The RPC helper is private; inspect all other definers, inherited rights and overloads in staging. Preflight for duplicate normalized references, existing request_id/index/trigger names, pending verified requests, role drift, legacy account currency and immutable deletion conflicts. Abort on mismatch. Existing unbound receipts are not automatically assigned. Resolve outstanding proof manually under separate authorization. New pending decisions synchronize in the same transaction as the posting/audit. Reversals compensate completed entries once; no editing posted history. No independent payment provider or double-entry journal demonstrated.

Fixtures install the funding chain on a disposable base schema and upgrade a pre-existing account. They do not establish a blank hosted installation, full ordered history replay or real provider settlement. Recovery: on SQL failure roll back its transaction and identify drift; after commit freeze writes, preserve audit and receipts, restore the compatible application and correct forward. Never restore unsafe grants. Test PITR on an isolated copy before any release.
