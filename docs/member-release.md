<!-- coderabbit-ai-generated:v1 -->

# Evermont member dashboard, live alerts and account security

Draft for development review only. This branch includes six hardening commits through 3494cd6c039062e2a1f930283d22bce1f0ed7aca on main c3fab9076d270ec9c494512336b7038ce569e8b2, including Credits MFA. Review inherited changes separately using docs/production-readiness-report.md and docs/supabase-migration-review.md. PR #81 is independent. No Windows workspaces or uncommitted changes from those checkouts were available.

## Findings and implementation

1. The dashboard could show old pending amounts after refresh failure, and did not handle a rejected profile request. Keep account retrieval, history, profile and pending errors distinct; offer retries and move account cards above service links. Use account-scoped transaction links, retain confirmed zero, suppress sample rows, and wrap narrow screens.
2. The bell polled; Alerts took a separate snapshot and counted the visible page only. Use one shell feed for the latest 20 alerts and the exact unread count across all pages. Filter INSERT and UPDATE by user_id. Treat events as invalidation only; serialize reads and discard superseded responses. Refresh on receipt writes, reconnect, tab return and network recovery. Fall back to 30-second visible-tab polling on channel failure; reconcile every five minutes while connected. Support messages retain their separate counter.
3. Reuse the existing Supabase Auth change form in Profile and Settings. Check the verifier's address and identity, present safe provider errors, and verify a confirmation redirect against the original signed-in member and a pending address digest. Confirmation in another browser or after the one-hour local correlation window requires a fresh status check. The private verification client has no persistence or URL detection. Password changes still require the current password and provider acceptance. Clear the current password and hide fields after submission.

## Database prerequisites and recovery

Proposed only: supabase/migrations/20261228160000_member_alerts_email_sync.sql. No hosted SQL executed. The three December 13 migration files are unchanged. Stop until the owner reconciles the reported MIGRATIONS_FAILED version, SQLSTATE, installed migration history, existing triggers, grants and backup/PITR restore evidence. Never push all recovered files by timestamp.

- Compare staging and production catalogs independently with separate authorization. Confirm profiles(id,email), auth.users(id,email,email_confirmed_at), notification_preferences(user_id) and notifications(id primary key,user_id,created_at,read,read_at,type,title,message,action_url). Verify non-null owner IDs and read flags, user_id matches auth.uid(), and no extra sensitive columns are exposed. Review existing notification producers and whether any depend on member write grants or staff-wide reads. This change assumes trusted producers and trusted profile provisioning, not direct browser inserts. Preserve preference-specific grants and policies; the new restrictive policy only caps access.
- Verify the migration owner can manage the publication and attach the Auth trigger. Confirm Postgres 15+, replica identity, realtime INSERT/UPDATE, public.notifications membership, required columns and filters. Check effective table and column grants, inherited roles, RLS and function owners. Only read/read_at should be writable by members on alerts. Test two identities with real Realtime sessions, direct owner reads and denied foreign reads/updates. Verify no private payloads on other channels and no duplicated counts after reconnect.
- Check for preexisting profile drift, email constraints and competing triggers before staging. No backfill. The profile sync follows confirmed Auth changes only; conflicts abort the transaction. Confirm verified provisioning RPCs still work and direct profile identity edits fail. Require confirmed email, Secure Email Change, allowed portal origins plus /auth/callback?intent=email-change, working confirmation templates and delivery. Test both inboxes, duplicate address, stale links, switched accounts, password policy, MFA, sign-out and sign-in with the new credentials.
- Only after review and separate approval, rehearse the single forward migration on a compatible staging copy. Record prior definitions, grants and publication membership. An error rolls back the transaction. If deployed later and a regression appears, suspend affected actions, restore the compatible app, and use a reviewed forward correction based on the saved catalog. Do not relax ownership or delete notification or financial history.

## Acceptance and deployment gates

Shared Preview could not launch Chromium. Test 320, 390, 768, 1024 and 1440 px with keyboard, screen reader, zoom, long names, currency amounts, route reloads, drawer focus and Escape, masked balances, alerts, two tabs, offline recovery, receipts, Profile and Settings. Inspect console and failed requests privately. Reconcile staging ledgers, approvals, staff MFA, support privacy and notification delivery before release.

No deployment authorized. For a later separately approved rollout use an authenticated Vercel CLI in a clean checkout of the reviewed SHA. Verify the team, project ID for evermont_credit_union, root, environment and previous known-good deployment ID. Stop on any mismatch. Keep evermont-public-homepage separate. Match VITE_SUPABASE_URL and the publishable client key to the authorized environment; check server-only credentials privately. Keep .vercel ignored. Following staging signoff and explicit approval:

    npm ci --no-audit --no-fund
    vercel project inspect evermont_credit_union
    vercel pull --yes --environment=production
    vercel build --prod
    vercel deploy --prebuilt --prod

Verify deployment identity, redirects, sign-in, account data and alert delivery. Monitor failed Auth updates, notification latency and failed reads without logging identities, credentials or message content. If rollback is authorized, use vercel rollback <verified-prior-deployment-url> and repeat smoke checks. See docs/release-runbook.md for the inherited gates.

## Local checks

Node 24.22.3 and npm 11.19.1, clean isolated install. Final checks exited 0:

- npm ci --no-audit --no-fund
- npm run type-check and npm run lint (initial payload type and regex lint errors corrected)
- npm run test:portal: 120 passed; first pass 119/120 due to the new router test loader; corrected and reran.
- npm run test:support: 72 passed, included in portal
- npm run test:db: 23 passed, including repeated migration against disposable PostgreSQL and two owners
- npm run build: 24 public routes prerendered, offline health fixture and synthetic client key. Vite noted mixed static/dynamic imports.

143 distinct passes. Mocked Auth transport, React renderer, simulated channels and disposable PGlite are local evidence only. Vite returned HTTP 200 for /login; browser_runtime_chromium_executable_missing blocked shared Preview. No hosted acceptance, SQL, merge or deployment.

## Files relative to the Credits MFA parent

- docs/member-release.md
- src/components/member/LoginEmailSettings.tsx
- src/components/member/PortalShell.tsx
- src/hooks/useNotifications.ts
- src/index.css
- src/lib/settingsEmail.ts
- src/lib/settingsPassword.ts
- src/pages/MemberDashboardPage.tsx
- src/pages/ProfilePage.tsx
- src/pages/SettingsPage.tsx
- src/pages/auth/EmailConfirmedPage.tsx
- src/pages/member/AlertsPage.tsx
- src/services/notificationService.ts
- supabase/migrations/20261228160000_member_alerts_email_sync.sql
- supabase/tests/member-alerts.test.mjs
- tests/auth-races.mjs
- tests/member-release.mjs
- tests/settings-email.mjs
