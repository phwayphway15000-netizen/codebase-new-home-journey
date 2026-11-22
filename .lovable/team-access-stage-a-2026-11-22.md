# Team Access cutover — Stage A (2026-11-22) — STOPPED, DDL NOT APPLIED

Status: STOPPED before migration. No database change. Latest applied migration remains 0020 (disabled preparation).

## Validated PASS (read-only, live)
- Every legacy has_role-admin policy targeted by the cutover exists live (22 public/storage policies incl. course/lesson cover, receipts); course_covers_admin_insert, lesson_covers_admin_insert, announcements_insert also present; codes_metadata_read does NOT exist (CREATE is valid).
- Live lms_has_permission falls back to has_role(auth.uid(),'admin') while disabled, so old admins keep access after cutover until activation.
- All live has_role callers pass auth.uid(); app server calls pass the caller's own ID, so the new `_user_id=auth.uid()` restriction is compatible.
- Team tables empty; no memberships/grants.

## BLOCKER (FAIL)
- Live `anon` and `authenticated` hold table-level SELECT on public.redeem_codes, including code_hash (has_column_privilege = true). Today hashes are hidden only because the table has zero policies.
- Staged SQL adds column GRANT + codes_metadata_read policy without revoking the table grant, so applying it as written would let every legacy admin (and later enrollments.manage staff) read code hashes directly through the API.

## Correction (code only, not applied)
- database-proposals/team-access-cutover.sql: `REVOKE SELECT ON public.redeem_codes FROM anon, authenticated;` before the column GRANT.
- src/lib/team-cutover.sql.test.ts: mirrors the live table grant. Original SQL fails the hash-secrecy test; corrected SQL passes.
- The app's admin code listing selects only safe columns, so it keeps working after the revoke.

## Tests/build
- Full suite 548 passed / 1 skipped; build OK.

## Next gate
- Re-approve the corrected SQL for Stage A, then apply it via managed migration with config still disabled. Publish/activation stay blocked.
