# Team Access post-activation QA — 2026-11-23

## Exact outcome

**PARTIAL / SAFETY STOP.** Fixed the reproduced protected-navigation hydration defect in preview and removed unnecessary aggregate admin reads from the parent/sidebar. Independently confirmed an active backend permission-scope concern. Stopped further permission remediation rather than changing active policies, grants, or production. No publication, migration, account creation, session minting, impersonation, password reset, or live mutation occurred.

## Genuine sessions

**BLOCKED:** sandbox reports `signed_out`, with no injected session. No genuine currently authorized owner/staff browser session was available. Browsers were used signed out only. Actual Super Admin sign-in/staff management and zero-grant staff authenticated UI/API proof remain unverified. Isolated permission contexts below are explicitly **TEST**, not real E2E.

## Material active permission-scope concern — FAIL / owner review required

Read-only live `pg_policies` confirms `progress.view` alone grants SELECT across all profiles and enrollments, alongside progress/watch rows:

- `profiles_admin_read`: includes `lms_has_permission('progress.view')`.
- `enrollments_read`: includes the same disjunct in addition to self ownership.
- `progress_read`, `watch_stats_read`: self OR progress permission.

This exposes student email/profile and access metadata through the direct authenticated data interface without `students.view` or `enrollments.manage`. The reporting RPCs already offer narrower course-scoped paginated outputs. `getAdmin` omits these arrays for progress-only callers, but that omission cannot constrain direct database access.

The existing isolated matrix explicitly encoded progress-only profile reads. A new diagnostic runs actual migrations 0020/0021 and demonstrates unrelated enrollment/profile reads with only progress permission; it asserts the observed defect, not approval of this scope. No genuine production staff read was performed. **Current exposure precondition is absent:** there are zero staff grants; owners intentionally have broad access. This is a latent overbroad grant boundary, not evidence of data exfiltration.

As requested, no forward migration or broad security repair was attempted. Before assigning `progress.view`, decide whether its scope intentionally includes the full directory/access metadata. If reporting-only is intended, separately authorize a narrow forward policy change retaining owner reads and secure reporting RPCs. Do not use a frontend-only filter as the security fix.

## Code-review findings

| Area | Evidence / result |
|---|---|
| Parent admin loader | Previously unconditionally fetched aggregate `adminQuery` before leaf gate. Removed in preview; screens fetch their existing dependencies after authorization. No broad aggregate leakage established. |
| Workspace | Previously fetched admin data for every admin screen just for payment badge. Now enabled only with validated `orders.view`; hidden/cached badges cannot surface without that permission. |
| `getAdmin` | Dataset-by-dataset filters confirmed. TEST cases for progress/reports/announcements/CMS each query only their allowed datasets. No unrelated orders/students/settings/codes/provider data returned. |
| Reports-only | Returns latest 200 full audit rows; screen displays action/time. Intentional reports policy, but additional audit fields require confidentiality review. |
| Announcements-only | Dedicated permission-checked functions/query; no dependency on courses/orders/dashboard permission. |
| CMS-only | CMS aggregate subset and CMS save permission work structurally without unrelated module grants. No real save attempted. |
| Progress-only | Uses public course picker plus progress-authorized RPCs. Non-public courses cannot be selected; unresolved workflow limitation, not fixed after safety stop. |
| Gate polling | `isFetching` unmounts authorized children every access refresh (15 seconds/focus), potentially losing unsaved drafts. Confirmed review defect; unchanged after safety stop. |
| Permission-version cache | Gate clears `['admin']` and invalidates `['team']`, but announcements prefix is separate; cleanup is asynchronous and local to gate instance. Further preview hardening deferred. |
| Cross-user cache | Existing per-QueryClient ownership transition awaits cancellation and complete cache clear before exposing changed identity. Same-user refresh preserves reads. Existing tests pass; no cross-account leakage established. |
| Server guards | False/error permission results fail closed; missing-RPC legacy compatibility only. Current schema has RPCs, so ordinary denials cannot regain legacy admin access. |
| Response caching | `getAccess` and permission-checked writes use private/no-store. `readAccess`/aggregate itself lacks explicit no-store: hardening opportunity, no observed cache disclosure. |
| Hidden workflow dependencies | Codes-only picker lacks course dataset; payments-only course labels/readiness depend on missing course/settings arrays. Do not resolve by silently adding grants. Deferred after safety stop. |

## React #418 reproduction, root cause and preview fix — PASS

Before edits, both live and localhost reproduced hydration recovery on signed-out hard navigation to `/admin/team`, `/admin`, `/dashboard`; direct `/auth` had no warning. Development diagnostic showed server `<Suspense>` replaced by client auth `<main>`.

Cause: managed protected layout is `ssr:false`; its browser guard redirects before React's initial hydration. Router's current match becomes `/auth`, while the original server document still contains the protected client-only boundary. Keying the outlet alone cannot reconcile these different initial trees.

Fix: serialize a request-specific `initialClientOnly` flag using supported router `dehydrate`/`hydrate`, and preserve a root `ClientOnly` boundary for the initial protected document through hydration even after redirect. Keep public pages' SSR content, immediate public loading, auth identity isolation, existing child-route key, and managed protected gate unchanged. No suppression of hydration warnings or weakened auth guard.

Regression tests render server HTML then hydrate with the already-redirected auth child, assert no recoverable errors, and assert public server content remains. Gate TEST cases assert unresolved access hides content and actual revoked permission hides a previously allowed page.

## Validation

- **PASS:** full suite, **557 passed / 1 skipped**, 88 passed test files / 1 skipped. Includes real isolated PostgreSQL engine executing actual applied migration path, single-grant RLS matrix, transactional grants/revocation/pinned owners, hash secrecy, server per-action denial, identity cache isolation, hydration and gate regression.
- **PASS:** automatic preview compilation latest entry `2026-11-23T02:10:47Z` reports `build OK`; intermediate typing errors corrected. Hosted CLI status refers to the previous committed build, not a newly published release; not used as proof of these uncommitted changes.
- **PASS:** preview 16 browser cases (390/1280 × home/courses/about/auth/reset-password/admin/team/admin/dashboard), no page/console errors, no horizontal overflow, nonblank content. Protected paths land at normal `/auth` form. Screenshots inspected at phone/desktop. Public home also retains no-JavaScript server content.
- **FAIL, existing production only:** same three live protected hard navigations still emit React #418; preview fix has not been published.
- **BLOCKED:** genuine owner/staff role E2E, actual grant/revoke UI, signed-in draft persistence, real direct API deny checks; no session available and no new credentials allowed.

## Read-only production state and preservation

Observed: enabled=true, 2 owners, 2 active staff, **0 grants**, 4 team audit rows, 13 auth users, 4 enrollments, 2 watches, 3 legacy progress. `code_hash` SELECT false for anon and authenticated.

Live catalog query counts **47** permission-based policies across public + storage, **0** policies calling legacy `has_role` directly. This query counts all permission policies, not just the earlier 37 replacement subset.

Sanitized baseline fingerprints (MD5 is a comparison checksum, not a credential):

| Records | Fingerprint |
|---|---|
| Auth identity/password hash/timestamp aggregate | `3686d1dfc44f5351ae0aa515e7f48c73` |
| Enum roles | `60384666add5af580cb31a19a8558a40` |
| Enrollment JSON rows | `02a7bc239b7355c08add8d6617b09f79` |
| Watch JSON rows | `03c88688877adb23e48d55fca9d81240` |
| Legacy progress JSON rows | `e7ca021cbedc7d30ee0cbf3fb3a4fc54` |

These use a defined row-JSON ordering and are not comparable to older reports with different formulas. No Bunny settings or other application rows were written.

## Changed files

Preview: `src/router.tsx`, `src/routes/__root.tsx`, `src/components/academy/InitialDocumentBoundary.tsx`, `src/routes/_authenticated/admin.tsx`, `src/components/academy/Workspace.tsx`.

Tests: InitialDocumentBoundary/PermissionGate tests, `src/lib/permission-actions.test.ts`, `src/lib/team-cutover.sql.test.ts`, `src/test/app-routing.test.tsx`. Documentation: this report, `roadmap.md`, agent-authored root boundary rule in `AGENTS.md`.

**Release withheld.** Next action is owner review of the active progress permission scope and an existing genuine owner session; no automatic rollback or publication.