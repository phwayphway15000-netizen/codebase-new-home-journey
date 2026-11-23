# Progress permission scope hardening — 2026-11-23

## Result
PASS — CODE/STAGING ONLY. No production application, deployment, authentication changes, account/grant/role/progress/course/enrollment writes, password resets or provider changes.

Live read-only pg_policies inspection confirms progress.view remains in profiles_admin_read and enrollments_read. Live pg_proc inspection confirms both progress RPCs remain STABLE SECURITY DEFINER with search_path=public and an authenticated progress.view guard. The concern is direct access beyond the report projection, including unrelated profile emails and enrollment/source-code metadata. Existing default-zero staff have no such grant; the staged fix is not active protection yet. Approval is needed before applying it to production.

## Narrow future change
Two ALTER POLICY USING statements only, preserving policy identity, SELECT command, roles and permissive behavior. No new policies, grant widening, table/function changes or DML. Direct broad access retains students.view, enrollments.manage and orders.view; pinned Super Admins satisfy those same existing permission checks. enrollments_read preserves user_id=auth.uid(); separate Users read own profile stays unchanged. Users update own profile retains its explicit USING and WITH CHECK(auth.uid()=id). WITH CHECK is not supported on SELECT policies, so none is added to the changed policies.

The future managed migration should submit the forward file byte-for-byte in a single managed transaction after owner approval and a fresh policy preflight. Missing/changed policy preconditions must stop rollout. It is intentionally outside the applied migration directory/history.

### Exact forward SQL
```sql
-- PROPOSAL ONLY: not applied. Future managed migration must run transactionally.
-- Alter only existing SELECT policies; self-profile policy and all writes stay unchanged.
-- SELECT policies do not support WITH CHECK (existing UPDATE checks are untouched).
ALTER POLICY profiles_admin_read ON public.profiles
  USING (
    public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
  );

ALTER POLICY enrollments_read ON public.enrollments
  USING (
    user_id = auth.uid()
    OR public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
  );```

### Exact separately approved rollback SQL
Rollback restores the original exposure and must never be automatic; use only with separate owner approval if a verified compatibility issue requires it. It is a new forward compensating migration, not history rewriting.
```sql
-- PROPOSAL ONLY: separately approved rollback, never automatic.
-- Restores the reviewed pre-hardening SELECT predicates, including broad progress access.
ALTER POLICY profiles_admin_read ON public.profiles
  USING (
    public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
    OR public.lms_has_permission('progress.view')
  );

ALTER POLICY enrollments_read ON public.enrollments
  USING (
    user_id = auth.uid()
    OR (public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
    OR public.lms_has_permission('progress.view'))
  );```

## Frontend dependency review
- admin/progress loads public academyQuery for the course picker, not the aggregate adminQuery or a profile directory. Progress-only users see published courses; draft-course visibility still requires courses.view. No extra permission is needed for published-course progress.
- AdminCourseProgress reads names/emails from getCourseProgress -> lms_admin_course_progress and passes that returned name to drilldown. It never requests broad profiles/enrollments.
- getAdmin already omits profiles/enrollments unless students.view, enrollments.manage or orders.view is allowed. Narrowing direct RLS therefore aligns with the existing server data filter.
- getDashboard reads only the caller's profile/enrollments; those self paths remain permitted.
- Existing progress RPCs provide their authorized course report projection through SECURITY DEFINER, not caller-wide profile SELECT. They are deliberately unchanged, including authentication, permission, pagination and search checks. No new data exposure or report guard change is proposed.

## Isolated PostgreSQL TEST results — not real E2E
src/lib/team-progress-scope.sql.test.ts runs the repository schema through 0021 into PGlite in memory. Test-only local fixture identities reuse pinned IDs; these are not hosted accounts or sessions. No Cloud mutations or provider requests occur. A local lesson fixture bypasses readiness triggers solely to construct a published-ready report row; production triggers remain untouched.

11 tests PASS:
1. Reproduce the original direct profile/enrollment exposure, then assert both return no unrelated rows after applying exact prospective SQL locally.
2. progress.view sees its own profile only and no unrelated enrollment.
3. Unchanged RPC returns the enrolled learner's exact name/email, total=1, pagination/search and lesson drilldown; another course's learner is excluded.
4–6. students.view, enrollments.manage, orders.view each retain broad direct reads and each lack progress RPC authorization when granted alone.
7–8. Both pinned Super Admins retain all three direct-read permission paths and report access.
9. Student own profile/enrollment and display-name update work; email mutation and unauthorized progress RPC denied.
10. Every other policy, existing WITH CHECK and relevant function definition remains identical.
11. Rollback restores all original policies exactly, then reapplying forward denies unrelated reads again.

Existing team-cutover SQL tests continue documenting the currently applied broad policy; they are not rewritten to pretend production is hardened.

## Optional preview PermissionGate fix
Background 15-second polling previously replaced authorized children with a loading state, unmounting unsaved drafts. Retain current authorized children during a pending refresh; initial unresolved access still renders no private content. A returned revocation hides children immediately; a refresh error fails closed. Server/RPC/RLS authorization remains authoritative for every action. No client grant, stale-cache authorization expansion or server guard changes.

PermissionGate regression tests PASS: unresolved gate, grant/revoke, typed unsaved draft survives poll and disappears on refresh failure. Genuine signed-in staff draft testing remains UNVERIFIED; no sessions minted or passwords changed.

## Validation
- Full suite: 569 passed, 1 pre-existing skipped; 89 files passed, 1 skipped.
- Harness automatic build: latest build OK (2026-11-23T02:14:27Z); no manual build/typecheck run.
- PREVIEW signed-out admin/progress hard navigation at 390 and 1280 redirects to /auth; no page errors or horizontal overflow; screenshots visually checked. This is not authenticated role E2E.
- No publish. No production policy application. Only read-only policy/function queries were issued against Cloud.

## Approval needed
Explicit owner approval is required to apply only team-progress-scope-hardening.sql through the managed migration tool. Recheck current predicates and unchanged permission/RPC guards first, verify resulting policy predicates and preserved self/report access afterward; do not assign any staff permissions as part of that operation. Rollback and publishing require separate approval.

## Commit
This report is included in the request commit; obtain its exact ID with git log -1 and the completion message.
