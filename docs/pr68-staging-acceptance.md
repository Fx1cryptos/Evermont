<!-- coderabbit-ai-generated:v1 -->

# PR 68: controlled Staging acceptance

Status: operator checklist, not a hosted pass. Use only project **buwormipuvioeqowwseq**, the approved stable Preview origin, two approved synthetic members, and a separately authorized staff identity. Do not enable inbound Gmail or background jobs for this exercise.

## Database review and order

1. Inventory installed versions separately from actual functions, signatures, owners, effective ACLs (including inherited grants), triggers, constraints, policies, and view security. Capture redacted definitions and a restorable schema snapshot first. Stop on drift, missing dependencies, duplicate references or unexplained checksums. Never run the bootstrap schema or a blanket push against a hosted database.
2. Compare the base service-request and security-hardening migrations, then the November 21 support outbox, scoped claim and Gmail schema, and November 24 staff permissions. Verify RLS on accounts, ledger, support messages and conversations; an authenticated member must never inherit service privileges. Schema support for email does not authorize running sync.
3. Compare the November 28 19:00 GitHub profile function: exact zero-argument boolean signature, trusted owner, SECURITY DEFINER, empty search path, caller-only inserts, authenticated EXECUTE, no PUBLIC/anon execute. Inspect existing Auth and profile triggers. Do not infer installation from Git or history alone.
4. Review **20:55 staff-role ACL**, then **21:00 completed ledger posting**, **21:10 confirmed email profile**, then **21:20 compensating reversal**. The posting RPC requires role assignment to be inaccessible to members and a unique reference index. The manual transfer replacement is an alternative, not an additional migration. If an installation already records 21:00, do not rewrite history or rerun that file: compare its body and independently reconcile missing ACLs through a reviewed forward plan. The reversal posts a new opposite entry derived from one original ID, with a required reason and unique reference; pending, failed, ambiguous and previously compensated entries are ineligible. There is no historical backfill.
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:200c57a35ee4c1778a07e7c5ad524ed34928246bd303f8080186f884d9968bd5 -->

5. Compare the review SQL with the versioned support runtime, training and alert migrations. Do not apply both copies. Member and staff history use `created_at, id`; existing messages need no turn numbers. The assistant’s claim and completion functions require the database lease, ticket counter and handoff fields together. Review the outbox and staff-role prerequisites separately. See [Support schema reconciliation](support-schema-reconciliation.md) for the grant, receipt, enqueue and publication release gates. Do not enable Gmail ingestion.

<!-- /coderabbit-ai-generated:v1 -->
6. Rollback: disable the affected feature or roll back its application first. Preserve profiles, ledger entries, compensating entries, audit logs, messages, turn numbers, and pending jobs. Revoke access to a new RPC if necessary; restore only vetted prior definitions from the snapshot. Never restore broad role-setting privileges, non-completed posting, or unsafe message policies. Financial corrections need a reviewed compensating posting, never a deletion. Rehearse restore and verify balances and audit consistency on isolated disposable data.

## Hosted acceptance gates

- Inspect effective Vercel Preview settings, including branch overrides: STAGING_SUPABASE_PROJECT_REF and both VITE_SUPABASE_URL and SUPABASE_URL must select the approved Staging project. Confirm the selected public key belongs there and the privileged credential is server-only without displaying values. EVERMONT_GITHUB_OAUTH_ORIGIN must exactly equal the stable HTTPS Preview origin. Never reuse Production redirects.
- Verify GitHub provider enablement and GitHub's registered callback https://buwormipuvioeqowwseq.supabase.co/auth/v1/callback. Check the Staging Site URL and exact portal callback/redirect used by the SDK (including provider=github), and /reset-password. Inspect the active reset template and delivered destination without recording any token. See github-oauth-staging.md and auth-email-staging.md.
- Exercise first and repeat GitHub login, email/password, confirmation and invitation. Verify one own profile, preservation on repeat, no role creation, session refresh, logout and account switch. Test cancellation, obsolete callbacks, delayed old-password verification, and recovery success, denial, expiration, reuse and wrong recipient. Confirm Production OAuth opt-in stays off.
- With email unavailable, member A sends, staff reads and replies, member A receives and acknowledges. Refresh both dashboards, log out/in, compare IDs, order, read flags and bodies. Submit competing staff replies and confirm neither disappears or changes order. Fail a notification attempt and confirm the in-app transcript is unchanged. Check member B cannot list, read, write or acknowledge A's ticket; verify internal notes never appear for either member. Test staff permissions through the API and the direct RLS-enforced data path.
- Review actual outbound Gmail account identity and approved reply destination separately without revealing credentials. Notifications target the authorized mailbox; member replies address the verified member and reply back to the verified sender. Check delivery only under separate Staging authorization. A delivery receipt does not establish chat persistence or message authorship.
- Retain redacted PR SHA, deployment ID, scope and test outcomes. Stop on any failed gate. Production approval is separate.
