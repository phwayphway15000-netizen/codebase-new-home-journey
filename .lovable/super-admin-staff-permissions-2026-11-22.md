# Super Admin / staff permissions implementation — 2026-11-22

## Exact status

**IMPLEMENTED IN PREVIEW, NOT ACTIVATED OR PUBLISHED.** Additive disabled preparation migration **0020_team_access_disabled_preparation.sql APPLIED** to shared backend. New tables/functions exist, but all five tables remain empty: **zero Super Admin memberships, zero staff memberships, zero grants, zero enabled rows, zero team audit events**. Existing account/password/role/enrollment/course/payment/progress records were not changed.

**Production is NOT yet secured by granular permissions.** Existing legacy admin policies/RPCs remain effective until the separately approved cutover. Preview preserves ordinary current admin access while preparation is disabled; Team Access stays denied until actual Super Admin activation. No frontend-only elevation of the designated student.

## Architecture delivered

- Separate protected `team_super_admins`, `team_staff`, `team_staff_permissions`, `team_access_config`, `team_access_audit` tables, rather than app_role enum changes. Student/admin enum and legacy memberships remain intact for compatibility/rollback.
- Exactly two allowed Super Admin UUIDs enforced by table constraint; authorization independently verifies UUID membership plus confirmed current Auth identity and the corresponding exact email. No editable metadata, arbitrary email claim, client role, or hardcoded password authorization.
- Owner identities independently confirmed: `8dffb780-59db-4e90-b521-0412200d5b46` / thawzinaung107@gmail.com (current student); `2cf882bb-1c9c-4ea2-9e5f-36a8017380fc` / collin@myanants.com (current admin+student). Both confirmed, previously signed in.
- Other current admins independently confirmed: `1c38c344-01c3-41fd-9a6b-ec936f631cb5` and `e672b652-4b55-4e64-9385-b1e673b18cc1`. Neither changed now.
- Twelve typed delegable keys: dashboard.view, students.view, enrollments.manage, courses.view, courses.manage, lessons.manage, orders.view, payments.review, announcements.manage, cms.manage, progress.view, reports.view. SQL CHECK/validation mirrors the typed catalog and tests exercise every key.
- staff.manage, security.manage, roles.super_admin never delegable. Explicit disabled-stage compatibility retains existing security admin functions; after activation security is Super Admin-only.
- `requirePermission` returns HTTP 403 before privileged action. No legacy fallback on denied/new RPC/network failure; missing-RPC fallback only covers preparation compatibility, never Team Access/Super Admin assignment. Activated SQL helper never uses legacy admin as a grant source.
- Every existing privileged function module wired to specific permission checks: course/lesson writes, payments, codes/access, announcements, CMS/settings, featured controls, covers/posters, video upload/mapping/readiness/security, progress reports.
- Shared admin data filtered before fetching: dashboard.view alone cannot read students, finance, settings, courses, codes. Code metadata uses exact column-level grant + RLS after cutover, never hash/plaintext; legacy service-client metadata read remains only in disabled compatibility stage.
- Protected route permission map; denied routes never mount content. Sidebar/quick navigation includes only allowed pages; role loading gate prevents restricted data flash. Permission snapshot refresh on focus/every 15s, changed grants clear admin cache. Server/RLS recheck grants on each request; already displayed browser data cannot be remotely erased instantly.
- Dedicated Progress and Reports pages permit those grants without requiring course editing. View and edit grants are independent: assign relevant view permission alongside edit/review permission to enable its screen. Related safe identity/enrollment reads are allowed to orders/access/progress workflows, not dashboard-only users.

## Team Access screen

Built directory, exact verified email lookup, duplicate/missing-account/pinned-account protection, 25-row pages/search, active/inactive status, per-module checkbox matrix, Save / Revoke All / Deactivate / Reactivate confirmations, optimistic version protection, retry/error states, unsaved discard confirmation, and audit history showing actor/grantee/old/new grants. Staff cannot appoint themselves or others. Transactions lock per grantee; audit and grants commit together. Deactivation leaves student learning/enrollments unchanged.

**Invitations intentionally not enabled:** no Auth create/invite endpoint or email sends were added. “Add staff” selects an existing verified Academy account; missing/unconfirmed account must first complete normal signup/OTP. This avoids uncontrolled invitation emails/account creation during staged cutover. A real invitation workflow requires separate approval for email dispatch/account creation and recovery-link handling; it is a remaining scoped feature, not claimed implemented.

## Complete staged cutover

`database-proposals/team-access-cutover.sql` is DDL only, **NOT APPLIED**. It replaces 16 privileged RPC/trigger definitions and all 25 legacy-admin policy mappings, preserving public and self-only paths:

- courses/modules/lessons: separate read and manage policies;
- academy_settings security-only, cms_sections CMS permission;
- announcements management plus existing authenticated feed/own receipts;
- profiles/enrollments related authorized workflow reads; orders view; progress/watch stats progress view;
- devices security-only; audit reports;
- Bunny mapping view/lesson-manage, security Super Admin-only (original browser write restrictions retained);
- course covers, private lesson covers and mapping paths with granular checks;
- payment receipt self-only or orders.view;
- transactional payment review/access/codes/lesson/cover/progress RPCs;
- has_role(admin) returns false after activation even if historical membership remains, preventing missed old generic-admin endpoints from bypassing staff rules;
- handle_new_user preserves student/profile/legacy identity linking but suppresses allowlist/legacy admin elevation after activation;
- code metadata only gets listed columns, not code_hash, and reads use enrollments.manage RLS.

**Approval needed, exactly:** authorize the matched preview frontend release and staged backend cutover; authorize appointing the two exact pinned Super Admin memberships; authorize converting the two named non-designated admins to effective staff with DEFAULT ZERO grants (loss of current admin privileges); authorize labeled post-cutover permission QA/grant changes if desired. No password reset is required or approved.

Safe ordering after that approval:
1. Recheck exact four confirmed identities and snapshots, tests/build; preserve current publication reference and role/enrollment fingerprints.
2. Apply cutover DDL through managed migration tool byte-for-byte while enabled=false. Existing compatibility remains effective; no staff grant becomes effective yet.
3. Publish reviewed compatible frontend only with explicit release approval; validate deployed bundle/guards before activation. Old and new frontends still use current admin model in this preparation interval; no claim that staff model is active yet.
4. Execute `team-access-activation.sql` through supported change-data tool, **one transaction** after preconditions. Appoint exactly two pinned owners, initialize exactly two default-zero staff, audit the intentional conversion, enable at transaction end. No old frontend or RPC can bypass staff checks once enabled=true. Historical user_roles stays for rollback, but has_role(admin) is ineffective.
5. Normal genuine owner/staff sign-ins; validate actual direct RLS/action denials, 0 grants and each approved grant, revoke, audit, OTP/payment/playback regressions. No synthetic progress.
6. Do not physically delete legacy role rows without separate cleanup authorization; they are inert after activation. This separate-membership architecture does not require enum migration or destructive role downgrades.

Rollback: staged `team-access-rollback.sql` flips enabled=false only with **explicit owner approval**, restores legacy behavior, retains tables/grants/audit/data. It deliberately restores previous privilege breadth and therefore is NOT a granular-security-preserving rollback. Frontend rollback requires separate publication approval. Never auto-rollback account permissions.

## Validation and limits

- **548 tests PASS / 1 intentional live-mutating skip**, 86 files passed / 1 skipped. Fresh full run 12:22:48 UTC. Existing auth/signup/OTP, Bunny, watch 90%+ended, payments, announcements regressions pass.
- New isolated PostgreSQL preparation tests: 27; complete existing migration/schema + staged cutover tests: 8. Includes all individual grant isolation, zero-grant legacy admin, direct policies, legacy RPCs, no hashes/direct writes, immediate next-request revocation, actor/grantee audit, negative escalation, stale version/duplicate prevention, pinned protection, signup no auto-admin.
- New server/action tests check all ten legacy mutation guards plus denied team handlers and no dashboard-only data reads. Permission rules and fail-closed lookup tests pass. Team UI confirmation/duplicate/pinned/discard tests pass.
- Full historical migrations run in isolated PGlite; **not live mutation/E2E**. SQL layer uses same staged preparation/cutover files. Preparation byte-identical to managed applied 0020.
- Browser UI fixture at 390/768/1280: directory/matrix/confirmations screenshot-inspected, no horizontal overflow, native accessible checkbox controls. **Isolated mocked UI layout check, NOT authenticated E2E.** Desktop fits two-column matrix; phone one-column scrolls vertically. Final fixture checkbox count was recorded after AlertDialog hid the underlying dialog, so that count is not used as evidence; matrix screenshots and actual checked interaction verify controls.
- Actual signed-out preview `/admin/team` redirects to Sign in. **Genuine Super Admin/staff E2E BLOCKED**: signed_out, prior genuine QA session/password files absent after sandbox reset; no new sessions minted, accounts created or passwords reset. More importantly Super Admin memberships/grants are not activated by design. No claim of tested live assignment/revocation/UI readback.
- Latest local managed compilation **build OK**. Hosted build status read during this turn referred to previously committed source, not these uncommitted edits; no false claim of hosted deployment validation.
- Shared readback: 13 accounts, 4 enrollments, 2 watch rows, 3 cursor rows; roles fingerprint `b873910404e12991d3251e1ba92076a1` and enrollments `39c56d16c358126633d1fc6ecf818e88` unchanged. Legacy has_role function unchanged. No business/account/password writes.
- No security finding modified, no Bunny config or 30-second signing change, no publication.

## Exact changed files

Preview implementation:
- src/lib/permissions.ts, permissions.server.ts, access-query.ts, team-access.functions.ts
- src/lib/lms.functions.ts, admin-progress.functions.ts, announcements.functions.ts, bunny-lessons.functions.ts, bunny.functions.ts, course-featured.functions.ts, lesson-cover.functions.ts, lesson-poster.functions.ts
- src/components/academy/TeamAccess.tsx, PermissionGate.tsx, Workspace.tsx, AdminPages.tsx, AdminStudentsPage.tsx
- src/routes/_authenticated/admin.tsx, admin.team.tsx, admin.progress.tsx, admin.reports.tsx

Tests:
- src/lib/permissions.test.ts, permissions.server.test.ts, team-access.sql.test.ts, team-cutover.sql.test.ts, team-access.functions.test.ts, permission-actions.test.ts
- src/components/academy/TeamAccess.test.tsx, AdminCoursesFeatured.test.tsx
- src/lib/lms-functions.test.ts, bunny-mapping.test.ts, bunny-rpc.test.ts, bunny-upload.test.ts, course-featured.functions.test.ts, lesson-cover.test.ts, lesson-poster.test.ts

SQL/documentation:
- database-proposals/team-access-preparation.sql, team-access-cutover.sql, team-access-activation.sql, team-access-rollback.sql, team-access-inventory.json
- this report, roadmap.md, AGENTS.md
- managed/generated updates: drizzle/migrations/0020_team_access_disabled_preparation.sql, meta/_journal.json, meta/0020_snapshot.json, src/integrations/supabase/types.ts, src/routeTree.gen.ts (generated, not manually authored).
