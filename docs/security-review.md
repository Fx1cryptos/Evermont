<!-- coderabbit-ai-generated:v1 -->

# Security review — local candidate

- Auth: Supabase auth-js 2.118.0 accepts current_password. The existing settings flow uses a fresh isolated password session, checks portal user before and after verification, and disposes the verifier. Added email continuity, response ID and active-attempt checks. Wrong credentials, policy, same password, rate limits, recent login, MFA and unknown failures get safe messages. A passwordless identity needs recovery or provider access. A fresh verifier can lack the portal's MFA level; do not relax provider policy. Live failure cause unknown without sanitized provider codes and staging reproduction.
- Login email: compare confirmed Auth user against same-browser expiring request and ignore returned implicit tokens for email changes. Secondary contacts have separate owner-scoped service RPC, audit, digest expiry, throttled retry, verified primary and password confirmation for sensitive changes. Shared addresses still possible across members; obtain owner policy. Validate origin, Gmail sender and send permission in staging.
- Support: API verifies bearer and current staff role. Member receipts scoped to owned tickets and visible IDs. RLS restricts direct access; internal notes via authorized management only. OPERATIONS view only; SUPPORT, ADMIN and SUPER_ADMIN management. Scoped realtime invalidates cached queries. AI uses topic signals and approved content with human handoff; validate provider redaction and cost settings before use. Staff-role API requires SUPER_ADMIN, verified AAL2 and expected role; audit and existing owner protection retained. No alternate management endpoint.
- ADMIN account opening and funding permissions intentionally removed from UI and corrected in forward SQL. Reports follow existing Super Admin API. Preview gate is not authorization. Credits service requires Super Admin and reason, checks nonnegative units and retries; never money. Hosted policy and role-revocation verification outstanding.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:7532bc71119f795bbf98243fedc0c7f3d40ef43fd040703867a88269cd26b1dd -->

## Credits: assurance at the API boundary

For issue, adjust and revoke, admin-center authenticates the original bearer with Supabase getUser, looks up that user's current SUPER_ADMIN role and requires a verified factor from the Auth user record. It verifies the same bearer with getClaims, requires matching subject and aal2, and supplies only the authenticated ID as actor. A challenge in the panel helps TOTP users step up; the server does not accept identity or assurance assertions from form fields. Missing factor information fails closed. AAL2 is session assurance, not per-operation approval or proof of a fresh challenge.

The service-role RPC cannot derive the end user's assurance from its own JWT. Keep post_evermont_credits service-only and the key confined to trusted servers. Its role lock, member lock, request binding, nonnegative check and transactional audit remain in place. Every future service caller must enforce the same guard. Credits are noncash and never posted to funded accounts.

Comparison: the December 27 proposal gates opening, settlement verification, financial decisions, posting and reversals through require_financial_operator in an end-user claims context. Staff role changes check matching subject and AAL2 at the API before a service RPC. Neither path separately checks current factor enrollment like Credits. Verify revocation latency, factor removal, effective grants and gateway claim validation in staging. No migration or provider configuration change for this correction.

## Dependency audit

<!-- /coderabbit-ai-generated:v1 -->

Original portal main lock, npm audit --json exit 1: 2 critical, 8 high, 3 moderate affected package entries (including propagated findings). The separate homepage lock was unavailable. Below are direct advisory records as reported by npm, then dependency paths including propagated entries. Scope classifies dependency trees, not proof of browser reachability.

Package|Severity|Scope|Registry advisory
---|---|---|---
cross-spawn|critical|build/dev|[cross-spawn: Command injection on Windows when spawning batch files](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
cross-spawn|high|build/dev|[cross-spawn: Argument injection on Windows via backslashes before a double quote](https://github.com/advisories/GHSA-m6qr-m48x-3xhh)
cross-spawn|high|build/dev|[cross-spawn: Command injection on Windows when the command is not a plain program name or path](https://github.com/advisories/GHSA-w3gc-668g-rf8f)
esbuild|moderate|build/dev|[esbuild enables any website to send any requests to the development server and read the response](https://github.com/advisories/GHSA-67mh-4wv8-2f99)
minimatch|high|build/dev|[minimatch has a ReDoS via repeated wildcards with non-matching literal in pattern](https://github.com/advisories/GHSA-3ppc-4f35-3m26)
minimatch|high|build/dev|[minimatch has ReDoS: matchOne() combinatorial backtracking via multiple non-adjacent GLOBSTAR segments](https://github.com/advisories/GHSA-7r86-cg39-jmmj)
minimatch|high|build/dev|[minimatch ReDoS: nested *() extglobs generate catastrophically backtracking regular expressions](https://github.com/advisories/GHSA-23c5-xmqv-rm74)
minimatch|moderate|build/dev|[minimatch has potential denial of service via globparts amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249)
minimatch|moderate|build/dev|[minimatch: minimatch.escape() output matches more or less than the literal input](https://github.com/advisories/GHSA-c859-jr93-m5j4)
postcss-selector-parser|moderate|build/dev|[postcss-selector-parser: Quadratic complexity in selector parsing allows CPU exhaustion](https://github.com/advisories/GHSA-67xj-gfww-g738)
semver|moderate|build/dev|[node-semver has Regular Expression Denial of Service (ReDoS) in range parsing](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)
semver|moderate|build/dev|[node-semver has Regular Expression Denial of Service (ReDoS) in range parsing](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)
vite|moderate|build/dev|[Vite Vulnerable to Path Traversal in Optimized Deps `.map` Handling](https://github.com/advisories/GHSA-4w7w-66w2-5vf9)
vite|moderate|build/dev|[launch-editor: NTLMv2 hash disclosure via UNC path handling on Windows](https://github.com/advisories/GHSA-v6wh-96g9-6wx3)
vite|moderate|build/dev|[launch-editor: escapeCmdArgs() omits % escaping on Windows](https://github.com/advisories/GHSA-698v-4r3x-3vcv)
vite|moderate|build/dev|[launch-editor: Editor CLI flag misinterpretation causing arbitrary command execution for some editors](https://github.com/advisories/GHSA-r825-w8mm-5pxw)
vite|high|build/dev|[launch-editor: `fs.existsSync()` existence check can be bypassed on Windows](https://github.com/advisories/GHSA-587h-7wmj-h5pm)
vite|low|build/dev|[Vite: Cross origin script execution through Vite custom middleware](https://github.com/advisories/GHSA-9jrq-w75r-8gcw)
vite|moderate|build/dev|[Vite: Files outside `server.fs.allow` could be served when project paths match system paths on non-Windows machine](https://github.com/advisories/GHSA-rq7h-c2jc-7f22)
vite|moderate|build/dev|[vite: `server.fs.deny` bypass on Windows alternate paths](https://github.com/advisories/GHSA-fx2h-pf6j-xcff)
vite|critical|build/dev|[Vite: Network-exposed development server permits remote code execution](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)
ws|high|runtime dependency|[ws: Memory exhaustion DoS via unbounded automatic pong responses](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)

### Dependency paths

- @typescript-eslint/eslint-plugin (high): @typescript-eslint/eslint-plugin
- @typescript-eslint/parser (high): @typescript-eslint/eslint-plugin → @typescript-eslint/parser; @typescript-eslint/parser
- @typescript-eslint/type-utils (high): @typescript-eslint/eslint-plugin → @typescript-eslint/type-utils
- @typescript-eslint/typescript-estree (high): @typescript-eslint/eslint-plugin → @typescript-eslint/type-utils → @typescript-eslint/typescript-estree; @typescript-eslint/eslint-plugin → @typescript-eslint/utils → @typescript-eslint/typescript-estree; @typescript-eslint/parser → @typescript-eslint/typescript-estree
- @typescript-eslint/utils (high): @typescript-eslint/eslint-plugin → @typescript-eslint/type-utils → @typescript-eslint/utils; @typescript-eslint/eslint-plugin → @typescript-eslint/utils
- cross-spawn (critical): eslint → cross-spawn
- esbuild (moderate): vite → esbuild
- minimatch (high): @typescript-eslint/parser → @typescript-eslint/typescript-estree → minimatch; eslint → @eslint/eslintrc → minimatch; eslint → @humanwhocodes/config-array → minimatch; eslint → file-entry-cache → flat-cache → rimraf → glob → minimatch; eslint → minimatch; eslint-plugin-react → minimatch
- postcss-selector-parser (moderate): tailwindcss → postcss-nested → postcss-selector-parser; tailwindcss → postcss-selector-parser
- semver (moderate): @typescript-eslint/eslint-plugin → @typescript-eslint/utils → semver; @typescript-eslint/eslint-plugin → semver; @typescript-eslint/parser → @typescript-eslint/typescript-estree → semver; @vitejs/plugin-react → @babel/core → @babel/helper-compilation-targets → semver; @vitejs/plugin-react → @babel/core → semver; eslint-plugin-react → resolve → node-exports-info → semver; eslint-plugin-react → semver
- viem (high): viem; wagmi → @wagmi/connectors → viem; wagmi → @wagmi/core → viem; wagmi → viem
- vite (critical): @vitejs/plugin-react → vite; vite
- ws (high): viem → isows → ws; viem → ws

Compatible lockfile remediation without force updated viem/ws, cross-spawn, semver and selector parser. npm selected TypeScript ESLint 6.15 instead of 6.21 to avoid the flagged minimatch dependency. Pinned Vite 6.4.6 (plugin-react 4.7 peer range includes it), esbuild 0.25.12; removed unrestricted development hosts. Final npm audit exit 0, zero reported findings. Verify Node version compatibility on CI. Deprecated ESLint 8, legacy config packages, inflight, glob and rimraf remain tooling debt; migrate separately. npm ci warns about script coverage: core-js 3.51.0 prints a funding banner and does not require approval for portal functionality. esbuild checks its platform binary. Review pinned scripts before explicit approval under stricter CI policies; do not allow all scripts globally. Optional fsevents is platform-specific.
