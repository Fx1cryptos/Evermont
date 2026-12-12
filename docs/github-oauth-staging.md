<!-- coderabbit-ai-generated:v1 -->

# GitHub sign-in in Staging

The portal offers GitHub sign-in only when built as a Vercel Preview against the pinned Staging Supabase project and opened at the approved origin. Production builds ignore the opt-in. Leave the Production Supabase provider settings unchanged.

1. Confirm the stable Staging portal alias in Vercel. Use its exact HTTPS `*.vercel.app` origin (no trailing slash) as `EVERMONT_GITHUB_OAUTH_ORIGIN` in the Staging Preview scope. Use a branch override if other Previews should stay disabled.
2. Create or use a separate Staging GitHub OAuth application. Set its authorization callback to `https://buwormipuvioeqowwseq.supabase.co/auth/v1/callback`. Save its client settings only in the GitHub provider configuration for Staging Supabase. Leave the GitHub access scopes at the provider defaults.
3. In Staging Supabase Authentication → URL Configuration, add the exact Staging portal origin plus `/auth/callback?provider=github` to Redirect URLs. Keep existing email confirmation and password reset destinations. Do not add the Production portal to Staging.
4. Apply `supabase/migrations/20261128190000_github_member_profile.sql` to Staging only before enabling the Preview opt-in. The RPC creates only the authenticated GitHub user's profile and ignores duplicates. It does not open an account, add funds or assign roles.
5. In the verified Staging Preview, sign in with approved test identities. Cover first login, incomplete profile, repeat login, refresh, denied consent, expired or invalid callback, two-member isolation, and email/password and password links. Record outcomes without capturing tokens or credentials.

Do not set a Production portal opt-in or apply the migration to Production as part of this checklist. Any future activation needs a separate release decision.
