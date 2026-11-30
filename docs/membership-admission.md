<!-- coderabbit-ai-generated:v1 -->

# Membership admission: Staging acceptance and implementation prerequisites

The current membership form creates a human support conversation. Its reference is the confirmed conversation ID. Staff can request additional information in the same thread. A resolved ticket, portal registration, verified email or Supabase Auth invitation is not a decision to admit someone or provision a financial account.

## Verify the current path

On an authorized Preview linked to Staging project `buwormipuvioeqowwseq`, use two approved synthetic members and a separate authorized staff identity. Record the deployment SHA, timestamps, conversation reference and pass/fail outcomes; omit message contents and credentials.

1. Submit a membership inquiry as A. Interrupt the response and retry the unchanged draft. Verify exactly one conversation, first message and logical notification exist.
2. Open the reference in the authorized staff inbox. Verify its member association, status and unread marker. B must not see the conversation or its messages.
3. Reply from the inbox. Refresh as staff and A; verify the same reply, receipt and status persist. Verify a staff-only note never appears to A or B.
4. Confirm the designated administrator using the authenticated UID and its existing SUPER_ADMIN role. No test requires a new role or a real financial transaction.

## Separate admission decision (not implemented)

Before implementing, obtain the reviewed Staging schema and migration history and inventory existing application, invitation, audit and onboarding structures, effective role grants, policies, triggers and unique constraints. Confirm authorized admission roles, eligibility criteria, expiration policy and data retention with the owner.

- **Review:** Link a decision to the inquiry and verified applicant identity. Record reviewer UID, reason, time and decision separately from editable support messages. Support reply permission alone must not confer approval authority.
- **Invitation:** Only an authorized server operation may issue or revoke an invitation after review. Bind it to the applicant, store only a digest of the single-use secret, and record expiry and issuer. Keep redemption secrets out of logs and analytics.
- **Redemption:** Require the matching verified identity, a valid unexpired invitation and an atomic transition from issued to redeemed. Reject concurrent reuse, revocation and account switches.
- **Application:** Persist submission and approval or rejection independently of redemption. Preserve an audit history and enforce access on the server and through RLS.
- **Onboarding:** After approval, invoke an approved account-opening operation once. Enforce unique account numbers and deduplicate retries by application ID. A support ticket or invitation must never credit a ledger.
- **Acceptance:** Test unauthorized decisions, wrong recipients, expiration, revocation, simultaneous redemption, duplicate onboarding and rollback on audit failure on an isolated verified schema before any hosted change.
