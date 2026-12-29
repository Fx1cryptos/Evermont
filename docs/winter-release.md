<!-- coderabbit-ai-generated:v1 -->

# Evermont member care and winter campaign — draft review

**Hold release.** This branch extends 5c548b8c46e10c81891103427c89460c0a3c751e. Against c3fab9076d270ec9c494512336b7038ce569e8b2 it includes the previous 112-file integration: dependency and configuration changes, staff and financial controls, Credits AAL2, account security, support schema and workers, notification policies and email sync. Review that range separately. Cherry-picking only the final changes onto main omits required dependencies. Keep PRs #81 and #82 separate; compare any independent Windows edits to MemberDashboardPage and SupportThreadPage before integration.

## Investigation and changes

The Vite app loads src/main.tsx, AuthProvider and src/App.tsx. Supabase supplies Auth, protected data, RPCs and Realtime; Vercel serves the support API and campaign clock. These findings explain reproducible failure modes; production traces were unavailable.

- Password links: the parser rejected /reset-password/ even with a valid recovery fragment. Settings reauthenticated in a separate session without completing MFA there. Both failures were reproduced locally. Settings now challenges a verified TOTP factor in that client. Recovery rechecks the recipient, link session and MFA token rotation, verifies the update response and ends the local recovery session. Provider errors are mapped to safe guidance. Test rate limits at the provider; the submit lock only prevents duplicate UI submissions. Unsupported factors require assistance.
- Support: opening a preview depended on a successful receipt write. HTTP 200 was accepted even for incomplete receipts or no AI answer. Transport startup exceptions could interrupt the page. Open threads directly; mark visible replies in the thread, verify returned IDs, reconcile authorized history and make typing optional. Keep the atomic submit_member_support_message RPC, stable retry ID, outbox, member ownership checks and staff API. Do not infer inbox delivery from queued email.
- Member session and ticket scoped subscriptions invalidate on inserts, updates and reconnect; refresh from authorized reads instead of rendering event bodies. Dispose channels and timers on cleanup. Thread SWR refreshes every 15 seconds; visible dashboard support notices refresh every 30 seconds and on return online or visible. Receipt failure can leave a message unread; it no longer prevents access. No direct member-to-member messages.
- Existing artwork, navigation, navy/royal-blue surfaces and gold accents. The greeting limits impressions in browser storage, with an in-memory fallback. Keyboard checks still required. The registration and dashboard offer uses the server's member-winter status, independent of the public campaign. Pacific time: Dec 28 2026 midnight through Jan 10 2027 inclusive. Date boundary is exclusive Jan 11 midnight. The client hides the promotion outside the window or on failed status. No claim endpoint: repeat POST requests are refused. No financial or reward writes.
- Proposed $500 only. Before any activation approve the time zone, new-member definition (creation vs verification vs account opening), existing-member exclusions, identity deduplication, funding, benefit type, withdrawal/redemption rules and terms. Require a separate review of server eligibility, unique campaign/member record, immutable approval and adjustment history, member status, reconciliation and retries. Never convert internal Credits into cash by implication.

## Dashboard acceptance inventory

These are source paths and checks to perform in authorized staging, not a live pass.

| Control | Data and acceptance |
|---|---|
| Overview, hide/show, profile, account detail | Auth-scoped profileService and accountService. Test missing profile, retry, true zero vs unavailable, mixed currencies, back navigation and switch identity without stale rows. Hide/show is local. |
| Recent history, all transactions, statements | transactionService, posted records and account ownership. Verify date, sign, receipt and empty/error states, no illustrative data. |
| Savings, Credits, pending funding, banking services | Check account filters, noncash Credits, pendingFundingService retry, gated requests and authorization. Pending is never available; no new payment or withdrawal path. |
| Alerts, support, AI, messages | Verify unread count on two sessions. Create and reopen a ticket, retry interrupted send once, reply with authorized staff, toggle status, hand off AI, test long text and refresh. Verify persistence, cross-member denial, note privacy, no duplicate email, reconnect and read receipts. |
| Membership, activation, settings, profile | Verify route refresh and unauthorized redirects, verification retry and settings persistence. Use synthetic members only. |
| Digital assets and navigation | Keep market prices separate. Test desktop rail, mobile menu, tabs, focus return and failed quote retrieval. |
| Seasonal information | Check Escape, screen reader name, close, one impression, reduced motion, offer details and removal at expiration. No claim button. |

Test at 320, 390, 768, 1024 and 1440px, keyboard only and touch. Inspect failed requests and console without recording link fragments or credentials.

## External release gates and rollback

1. Confirm the app.evermontcredit.online Vercel project and Supabase association independently; keep evermontcredit.online separate. Confirm recovery redirects, SMTP, provider policy, rate limits and templates per docs/auth-email-staging.md. Exercise real staging reset delivery, expired/reused links, session switches, wrong password, MFA failure/retry and fresh login after both flows. Check the old password fails. No hosted results yet.
2. Stop on reported MIGRATIONS_FAILED. Obtain ledger, failing version and sanitized SQLSTATE, backup/PITR and tested restoration from the owner. Compare all 15 inherited proposals (including earlier December 3–8 timestamps) to deployed definitions and grants. Preserve December 13 files. Verify support submit RPC, notification outbox, staff authorization, receipt grants, internal-note isolation and effective Realtime publication for support_messages, support_conversations and notifications. Test two member sessions and authorized/revoked staff. Review typing channel policies, worker delivery and actual financial reconciliation. Do not blanket-push migrations.
3. New one-time proposal 20261228200000_password_change_events.sql depends on auth.users(id, encrypted_password), trusted trigger privileges, schema ownership and standard Supabase roles. Inserts event ID, subject ID and timestamp only when the stored hash changes; includes administrative changes or rehashes and does not prove who initiated them. Deny direct client and service-role access. Verify owner, retention, Auth trigger coexistence and latency in a disposable staging clone first. An audit insert failure can block the Auth update. If needed, have the authorized DB owner remove only the new portal_password_event trigger in a reviewed transaction, retain events, and retest Auth. No hosted changes authorized.
4. Require QA, migration and production approvals independently. Only then use the verified member project and reviewed release checkout following docs/release-runbook.md. Confirm previous known-good deployment and rollback access first. Restore the prior portal deployment if authentication, support or account checks regress; retain durable messages and audit history. Do not revert financial data. No deployment in this PR.

## Local verification

Node 24.22.3 / npm 11.19.1. Final npm run lint, type-check, test:portal (127), test:support (75 included), test:db (24), support:worker:build and build all exited 0. 151 distinct tests. git diff --check passed. Initial targeted recovery tests failed before fixes, TypeScript caught a shadowed helper and nullable reference, and a support fixture exposed over-deduplication of rows missing IDs. Corrected and rerun. Auth transport and Realtime are simulated, SQL uses disposable PGlite, build uses offline health and synthetic public configuration (24 routes). Shared Chromium unavailable; browser, hosted Auth, SQL, delivery, provider reconciliation and staging acceptance are outstanding.

## Incremental file inventory

- `api/christmas-campaign.ts`
- `docs/auth-email-staging.md`
- `docs/winter-release.md`
- `shared/memberWinter.ts`
- `src/components/member/PortalShell.tsx`
- `src/components/member/SupportMessagePanel.tsx`
- `src/components/member/WinterWelcome.tsx`
- `src/contexts/AuthContext.tsx`
- `src/hooks/useSupportNotifications.ts`
- `src/hooks/useSupportTyping.ts`
- `src/hooks/useVisibleReceipts.ts`
- `src/index.css`
- `src/lib/passwordLink.ts`
- `src/lib/settingsPassword.ts`
- `src/lib/supportRealtime.ts`
- `src/pages/MemberDashboardPage.tsx`
- `src/pages/SettingsPage.tsx`
- `src/pages/SupportPage.tsx`
- `src/pages/SupportThreadPage.tsx`
- `src/pages/auth/ForgotPasswordPage.tsx`
- `src/pages/auth/Register.tsx`
- `src/pages/auth/ResetPasswordPage.tsx`
- `src/services/supportService.ts`
- `src/types/index.ts`
- `supabase/migrations/20261228200000_password_change_events.sql`
- `supabase/tests/password-events.test.mjs`
- `tests/member-care.mjs`
- `tests/support-role-regressions.mjs`
- `tests/support-workflows.mjs`