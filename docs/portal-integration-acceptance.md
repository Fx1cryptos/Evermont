<!-- coderabbit-ai-generated:v1 -->

# Evermont member portal · integration and acceptance

Source: winter release after 96862210. Preserve the release history. The dashboard adaptation is already in this history; do not merge the independent dashboard or public homepage PRs as part of deployment.

## Review gates

- Compare any unpublished Termux files against this checkout before publishing. In particular, the production transaction view uses member_activity_page, not the development-only examples panel.
- Check that the branch, PR and default-branch workflows cannot start unauthorized deployments, database jobs or paid checks. The notification worker runs on schedule or dispatch when ENABLE_SCHEDULED_SUPPORT_WORKER is true. Verify actual hosted configuration.
- Use an isolated synthetic database with a matching baseline. Verify the environment and first failing migration log independently. A failed disposable branch does not establish a production failure. Record SQLSTATE, migration, last applied version and backup/restore evidence without member data.
- Compare installed grants, RLS, ownership, triggers, indexes and publication to the proposals. Never apply the entire history blindly. Run with synthetic users and a controlled mailbox only.

## Database dependency order

1. December 3–8: activity RPC, support runtime, write reconciliation and audited staff functions. Check the authenticated user mapping and request uniqueness index. December 13 and 27: preserve account-opening, funding and finance authorization. December 25: private support restrictions, internal Credits, contacts and sample exclusion. December 28–29: notification and Auth triggers, login request and notice tables.
2. 20261230100000_member_support_submission.sql: requires the existing RPC, request index, rate-limit triggers and durable outbox. Definer rights require a trusted owner. Test as a member without direct table inserts; replay the same ID, change its body, try another member's ticket and a closed ticket. Verify one persisted submission and notification. Staff notes must be absent from reads, previews and Realtime.
3. 20261230101000_login_email_digest_qualification.sql: replaces three functions while preserving their existing privileges. Verify pg_catalog.sha256(bytea), trusted owners, Auth trigger compatibility and worker-only claim rights. Test both confirmation orders, cancellation, expiry and retries before approval.
4. 20261230102000_client_truncate_boundary.sql: checks four tables and aborts if client roles inherit TRUNCATE after direct revocations. Review SELECT, INSERT, UPDATE, DELETE, column privileges, role memberships and RLS independently; TRUNCATE removal cannot establish row isolation.

## Portal acceptance

- Verify project evermont_credit_union, team fx1-hubs, repository root, domain app.evermontcredit.online. Keep evermont-public-homepage independent. Read-only CLI: `vercel project inspect evermont_credit_union --scope fx1-hubs`. Check install npm ci, build npm run build, output dist. No link, pull or deployment is required for this review.
- Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY. Server only: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Preview requires STAGING_SUPABASE_PROJECT_REF with matching nonproduction URLs. Review Gmail OAuth, sender, notification destination and worker authorization separately. Never include server credentials in frontend variables.
- Follow docs/auth-email-staging.md. Verify the portal Site URL and exact /reset-password allow-list entry and template. Use fresh synthetic messages, check PKCE in the requesting browser and the supported token-hash flow, wrong recipient, MFA, expired link and reuse. Check that the old password fails and a new session succeeds with the replacement. Record only origin, path and parameter names.
- With two synthetic members, support, operations, read-only and Super Admin sessions, verify scoped account history, status and date filters, support assignment, staff replies, internal notes, receipts, reconnect, outbox acknowledgment, and denied staff actions. Verify AAL2 and audit records on approved sensitive workflows. No live financial actions.
- At 320, 390, 768, 1024 and 1440 pixels, check sticky logo, menu keyboard operation, profile, notification and staff visibility, form focus, help links, bottom placement on short pages and non-overlap after long tables. Check /faq directly and from password recovery. Repeat after sign-out and account switching.
