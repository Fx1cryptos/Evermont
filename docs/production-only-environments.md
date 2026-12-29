# Production-only hosted database policy

## Decision
Evermont uses the existing approved Production Supabase project as its only hosted database. The paused Staging project is retired for cost reasons and is not a dependency.

## Environment boundaries
- **Vercel Production:** may use the approved Production Supabase URL, matching public anon/publishable key, and server-only credentials.
- **Vercel Preview:** static review only. Vite injects empty Supabase URL and key values. Browser authentication and database-backed features are unavailable. Serverless helpers reject Supabase access when VERCEL_ENV is preview.
- **Local development:** use disposable local Supabase/PostgreSQL fixtures or the existing offline mode. Never point tests at Production.
- **Database tests:** use disposable local PostgreSQL/PGlite fixtures. No production writes, migrations, or member-data reads.

## Operational controls
1. Configure Production-only scope for SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, support provider secrets, and any other privileged credentials.
2. Configure Production-only scope for the public Supabase URL and publishable/anon key. Do not place them in Preview.
3. Remove retired staging variables and OAuth origins from Preview environment configuration.
4. Keep Preview deployments non-authoritative; never use them to approve financial or member-data workflows.
5. Verify effective Production RLS, grants, function ownership, Auth/MFA, support isolation, Realtime, backup/PITR and migration history before release.
6. Do not deploy or modify hosted environment settings without explicit approval.

