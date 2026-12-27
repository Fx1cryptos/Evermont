<!-- coderabbit-ai-generated:v1 -->

# Draft: harden member authentication, funding, support and operations

**BLOCKED for production.** Review branch coderabbit/evermont-production-hardening-20261227 targets main c3fab9076d270ec9c494512336b7038ce569e8b2. No hosted changes or rollout.

## Integration

Remote integration 7d936eb960b6ebfdf64464ce5cde83ac42b22f94 was 13 ahead and 56 behind; merge base 2b70bb0e14321a91f9ee61783f11abb5a9c7bfbc. Rechecked recovered source tree digest and the earlier package:

- Recovery f7100218a85db83a37b031762246504c2ab22e32; bundle SHA-256 f37de634679e2b2cf468bb3d8a28e66bfe075827dc15a7803658ab1cc249ca4d
- Patch SHA-256 a4d9df4ef84046f13b575816ff08d134d63ed0fbb7ba1e21c959f19662e73992
- ZIP SHA-256 f8cc2732aa382c93baf24ba9e3399adea3a98d93e311707920233c828041a130

Patch check against current main rejected as expected. The historical branch alone produced three merge-tree conflicts; no old merge was applied. Ported from the verified final tree. The 12 reported overlaps were handled as follows:

- App and AdminLayout: retain ADMIN dashboard routing and old opening URL alias; restrict financial screens, retain queue/AI/automation and managed roles.
- SiteHeader: retain main branding, seasonal controls, public links and portal origin; show dashboard link for restored session.
- Dashboard and Transactions: replace demo output with scoped history, currency-aware pending/recorded amounts and explicit unavailable states. Compared PR #81 at 6660072fc0fdaa95ba967c2f29ae82759273e520; brought across quick actions and notification failure handling while keeping the newer keyed member shell, activation controls and messages. Full visual redesign remains a separate PR and requires a future rebase; no changes to that PR.
- AccountOpeningPage and BalanceManagementPage: match trusted authorization, return actual opening amount, prevent verifier approval and restrict pending submission.
- All three December 13 migrations and both existing account/funding fixtures retained byte-for-byte. Separate forward migration and fresh/upgrade fixtures. Restored supporting roles, messaging, AI, notification, username, contact and credits dependencies.

## Impact and gates

Super Admin plus MFA for funded mutations; three separate actors, independently recorded receipt, scoped atomic posting, normalized uniqueness, compensating corrections. No evidence of actual provider settlement or complete double-entry reconciliation. Keep operations gated. See docs/supabase-migration-review.md for ordered prerequisites, earlier missing versions and failure gates. Hosted history, RLS, Realtime, MFA, Auth, Gmail, backup/PITR, provider checks and browser acceptance remain unverified. Do not run bulk migrations. See docs/security-review.md for npm advisories and auth limitations; docs/staging-acceptance.md and docs/release-runbook.md for manual checks, monitoring and recovery.

Vercel login unavailable. Portal READY is owner-reported. Public project failure is consistent with absent explicit VITE_SUPABASE_URL in its build scope or wrong source/root. Check both project assignments separately; no environment changes.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:78cbd534e1c501439dbcc6d014277bd6a1071abe9e1ec36bd4267a296c489159 -->

## Credits assurance follow-up to c575f3c93f85cde7270b96472c3e91b38001f941

Issue, adjust and revoke now require an authenticated Super Admin with a verified factor and matching AAL2 bearer claims at the API. The panel supports authenticator step-up. The service-only RPC and all migrations are unchanged. See security-review.md for the trust boundary.

Fresh local npm run checks: lint, type-check, test:portal (117 passed), test:db (22 passed), test:support (72 passed within portal), build (offline production mode) all exited 0. An initial type-check exited 2; restricting the new factor field to the authentication result preserved the existing Gmail caller. Tests use synthetic Auth transport and disposable PostgreSQL, not hosted identities. No live Credits posted.

Still blocked: confirm hosted factor visibility, token refresh after step-up, expiry, revocation, direct API denials, service-only execution and audit consistency in authorized staging. Confirm historical migration state and resolve MIGRATIONS_FAILED before any release.

## Earlier baseline evidence

<!-- /coderabbit-ai-generated:v1 -->

Node 24.22.3, npm 11.19.1, isolated checkout, synthetic transport/health fixtures and PGlite only. No results carried over from the previous baseline.

|Command|Exit|Result|
|---|---:|---|
|npm audit --json (original main)|1|13 affected package entries|
|npm audit fix --package-lock-only --ignore-scripts --fetch-retries=1|1|2 remaining; no force|
|npm install -D -E vite@6.4.6 --package-lock-only --ignore-scripts --no-audit|0|controlled tooling update|
|npm ci --no-audit --no-fund|0|lockfile install; script warnings documented|
|npm audit --json (candidate)|0|0 reported|
|npm run lint|0|src ESLint|
|npm run type-check|0|TypeScript|
|npm run test:portal|1 then 0|114/116 initially; legacy SDK response and seasonal router fixture corrected; 116/116 final|
|npm run test:db|0|22/22, including two financial scenarios|
|npm run test:support|0|71/71; subset of portal|
|npm run support:worker:build|0|worker compilation|
|npm run build|0|production mode with synthetic public key and offline health response; 24 routes; not a hosted Vercel build|
|Static migration checks|0|28 unique versions, 84 routine declarations scanned; preserved historical SQL|
|git diff --check|0|no whitespace errors|

Shared Preview: offline HTTP 200 only. Chromium registration failed with browser_runtime_chromium_executable_missing. Vercel whoami exited 1 (login needed). A Vite dependency discovery race on fixture server shutdown was addressed by disabling discovery in the two short-lived SSR loaders. No assertions removed. Full hosted migration-chain and provider acceptance remain separate gates.
