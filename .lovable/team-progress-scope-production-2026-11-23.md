# Production progress scope hardening — 2026-11-23

## PASS — approved production migration applied
Managed migration: `0022_team_progress_scope_hardening`, applied once by Lovable's own migration facility to this project's Lovable Database. No separately connected backend, ad hoc SQL, manual DDL, rollback or frontend publication.

## Fresh preflight
Source HEAD: 58c88b31. Working tree was clean; approved proposal unchanged. Prior applied migration 0021 hash `4aa74bf7d8c5e434cf787ff156ba3e8f275b6214ffbc156e102d8464438e94b6` matched repository SQL and live history. Managed history inspection found no inconsistencies before application.

Fresh pg_policies matched the expected authenticated SELECT PERMISSIVE policies including progress.view. Independent own-profile SELECT/UPDATE policies and explicit UPDATE WITH CHECK were present. Both report RPCs were SECURITY DEFINER with search_path=public. Configuration enabled; exactly the two pinned owners and two active staff; zero staff grants. No unexpected preflight changes were observed. Sequential preflight cannot rule out external concurrent writers, but postflight fingerprints matched every preserved object checked.

## Exact scope
Submitted the reviewed SQL without reauthoring: two ALTER POLICY USING statements, removing only progress.view from profiles_admin_read/enrollments_read. No policy creation, no grant edits, no RPC modifications, no DML. Own enrollment predicate retained; independent own-profile policies unchanged. Super Admin access remains through existing students.view/enrollments.manage/orders.view permission checks.

The managed file contains the entire original 720-byte source plus one trailing newline added by the managed facility (721 bytes). SQL statements and comments are identical; no semantic differences. Historical proposal comments remain verbatim and do not describe its now-applied status.

Applied file SHA-256 and live history hash: `16220c0b6a3d82fa3d46bd659199e85fb26593cf53b2d8f32fe7ea94667426e7`.
Live drizzle history row id=23, created_at=1795406157645; tag 0022 is the managed journal identifier.

## Independent live postflight — PASS
- Both targeted policy quals no longer mention progress.view; each remains authenticated SELECT PERMISSIVE.
- enrollments_read retains user_id=auth.uid(), students.view, enrollments.manage and orders.view.
- Users read own profile remains auth.uid()=id. Users update own profile retains both USING and explicit WITH CHECK(auth.uid()=id).
- All other policy definitions unchanged by aggregate fingerprint.
- Report RPCs plus lms_has_permission/lms_is_super_admin definitions unchanged by fingerprint.
- All public/storage table ACLs and column ACLs unchanged. Direct table SELECT and code_hash column SELECT return false for both anon and authenticated via privilege inspection, not empty information_schema rows.
- Counts unchanged: 13 auth users, 16 legacy role rows, 2 pinned Super Admins, 2 active staff, 0 grants, 4 team audit rows, 4 enrollments, 2 watch rows, 3 legacy progress rows; team enabled remains true.

### Before = after fingerprints
| Object | MD5 |
|---|---|
| Auth users | cc6441701fa1e885c035c7d35c4b54e8 |
| User roles | f7d6879bf385f652776d6d58c5e79aa6 |
| Enrollments | 510dc8da065d0a8c03aaa290ddb2bee0 |
| Watches | 34b17772c37febcc70116a3c230f828a |
| Legacy progress | babafd22e09895b6dc283fa72139ed0d |
| Super Admin membership | 49fe5382d78238f68734488916de7379 |
| Staff membership | 95dfdb7b1b9a34d4dba99e06b7ee847a |
| Team audit | c8fbdb27dfc9a3923151ccba7e33dd24 |
| Report/permission RPCs | 75d1df39baefd3b995286bba00541fa5 |
| Other policies | 1fe34b7fad19995aa53541ffeba77aa3 |
| Public/storage table ACLs | c9718ba349763bccc409db9180d96c87 |
| Public/storage column ACLs | 8ecca069c7ed305dc53d4882b93e1acc |

## Tests — PASS, isolated TEST only
20 tests pass both before and after application: team-progress-scope.sql.test.ts (11) and team-cutover.sql.test.ts (9). Isolated in-memory PostgreSQL runs the full prerequisite migration schema. Tests prove prospective direct denial, legitimate report names/emails, own reads/update check, both owners and retained permissions, unrelated policy/function preservation and rollback equivalence. The rollback test executes only in memory; no production rollback was run. Existing cutover tests intentionally model pre-hardening state, not the now-hardened production policy.

Automatic harness build OK at 2026-11-23T03:56:12Z. No manual build was run; no frontend source edits this turn. Managed types refresh produced no source diff.

## BLOCKED / not claimed
Genuine signed-in owner/staff E2E was not performed or claimed. No sessions minted, no grants assigned, no password/account changes. This task verifies managed DDL and independent SQL preservation plus isolated regression tests, not authenticated live UI behavior.

## No forbidden actions
No invitations, emails, provider/Bunny changes, enrollment/progress edits, frontend publish or rollback. Changes to the repository are tool-generated migration history and this report/roadmap only; existing frontend source and proposal files preserved.
