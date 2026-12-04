# Grant Access by Email — phase 1 (2026-12-04)

Not published. No grants, enrollments, accounts, roles or permissions were created or edited.

## Database (managed forward migrations)
- `0023_grant_access_by_email` — new `access_grants` table (RLS on, staff-read policy on `enrollments.manage`) and functions `lms_grant_access_by_email`, `lms_update_pending_grant`, `lms_cancel_pending_grant`, `lms_activate_pending_grants`, internal `lms_grant_check_input`. Byte-identical to `database-proposals/grant-access-by-email.sql`.
- `0024_access_grants_least_privilege` — post-apply check found platform default privileges on the new table (authenticated insert/update/delete, anon select; RLS already blocked them). Revoked; now authenticated SELECT only, anon none.
- Function execute: anon denied on all five; authenticated allowed on four; the input checker is internal only. All SECURITY DEFINER functions pin `search_path=public`.

## Production snapshot (read-only)
| | Before | After |
|---|---|---|
| Accounts / enrollments / codes / orders | 14 / 4 / 6 / 5 | 14 / 4 / 6 / 5 |
| Enrollment fingerprint | a427c84a…9c4a | a427c84a…9c4a |
| Existing policy fingerprint (54 policies) | 5bab6f93…dbe6 | 5bab6f93…dbe6 (+1 new policy) |
| Existing function fingerprint (42) | 86ffecc4…1dcf | 86ffecc4…1dcf (+5 new) |
| Role rows / staff / staff grants / Super Admins | 17 / 2 / 0 / 2 | 17 / 2 / 0 / 2 |
| Progress / watch / audit rows | 3 / 4 / 104 | 3 / 4 / 104 |
| Access grants | — | 0 |

## Behaviour
- Verified account (matching `auth.users` email with `email_confirmed_at`): enrolled immediately for the course's access days.
- Otherwise: Pending. Activated inside `getStudent` on that account's own verified entry; duration starts then. Locked and idempotent; repeat calls never reset expiry.
- Any existing same-course enrollment (active, ended or revoked): conflict, nothing changed. A pending grant that meets an existing record at sign-in is marked "Not applied".
- Course must be published with positive access days; otherwise refused (or stays pending at activation).
- Paid requires a payment note; granted-by comes from the session, never the client.

## Files
New: `src/lib/access-grants.ts`, `access-grants.functions.ts`, their tests, `access-grants.sql.test.ts`, `src/components/academy/GrantAccess.tsx` (+test), `database-proposals/grant-access-by-email.sql`, migrations 0023/0024.
Changed: `src/lib/lms.functions.ts` (activation call in `getStudent`), `AdminPages.tsx` (Overview), `AdminStudentsPage.tsx`, `AdminCoursesFeatured.test.tsx` (mock), `AGENTS.md`, `roadmap.md`, generated types/journal.

## Tests
- Full suite: 596 tests, 595 passed, 1 skipped; build OK.
- 10 isolated PostgreSQL tests: permission denial (student, zero-grant staff, other permissions, anon), validation, verified/unverified, pending activation once, duplicate/expired/revoked untouched, wrong-email edit/cancel, no cross-account claim, Super Admin grant, RLS reads.

## Limits
- Isolated PostgreSQL is single-connection: retries/idempotency are tested sequentially; true parallel tabs rely on the advisory locks and the unique pending index, not a concurrent run.
- No owner/staff/student session was available: signed-in browser view of the new screens and a real grant → sign-up → activation were NOT run.
- Viber reply is English and links to https://lms.aitoolsbydavid.space/auth.

## Follow-up fixes (2026-12-04, unpublished)
- Route/menu: `/admin/students` now opens for `students.view` OR `enrollments.manage` (`routePermissions`/`canOpenRoute` in `src/lib/permissions.ts`), used by the admin layout gate and Workspace menu. Overview stays `dashboard.view`; Team/Settings stay super-only. Server/SQL checks unchanged.
- Grant history: `listGrantHistory` (guarded by `enrollments.manage`/Super Admin, RLS `access_grants_manage_read`), 25 per page, search on email/note/phone, status and type filters; read-only UI on Students & access. Payment note labelled staff-entered, not verified settlement.
- Viber reply: pending + verified existing account => sign-in wording.
- No migration. Production read-only: 0 grants, 4 enrollments (fingerprint d311844ea94a6883b0662efe7ec78261), authenticated SELECT only, anon none.
- Tests: 611 passed / 1 skipped; build OK. No genuine signed-in E2E.
