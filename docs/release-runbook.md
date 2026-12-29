<!-- coderabbit-ai-generated:v1 -->

# Release runbook — production-only hosted Supabase

1. Production Supabase is the only hosted database. The former Staging project is retired and must not be restored or referenced.
2. Production Vercel environment only: configure the approved Production project URL, matching public anon/publishable key, and server-only credentials. Keep service-role and provider secrets out of Preview and browser variables.
3. Vercel Preview deployments are isolated static review builds. The build injects empty Supabase URL/key values; sign-in and database-backed features are unavailable. Preview serverless functions must fail closed for Supabase access. Do not add Production or retired Staging credentials to Preview.
4. Local development and automated database tests use disposable local fixtures. Never point test runners at the Production database. Verify production migrations against a disposable PostgreSQL baseline and a verified backup/PITR restore rehearsal before any approved rollout.
5. Before a Production deployment, verify the approved source SHA, lockfile, tests, migration chain, effective RLS/grants/function ownership, Auth/MFA, email delivery, support isolation, Realtime, worker authorization, backup/PITR and desktop/mobile acceptance. Hosted acceptance evidence remains required.
6. Authenticate Vercel CLI privately. Verify team, project ID, repository, root, deployment commit, previous healthy rollback ID and environment scopes. Use the approved project URL and matching public key in Production. No automatic deployment or database operation is authorized by this runbook.
7. Obtain explicit approval before Production deployment, database migrations, or any financial/member-data operation. On regression, preserve evidence and obtain rollback approval; never drop financial or contact history.
