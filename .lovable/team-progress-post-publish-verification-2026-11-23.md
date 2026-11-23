# Post-publication verification — 2026-11-23

## PASS — served production frontend and live policy state
User-reported deployment: 25f211e2-cc8c-42ad-b18e-fcd6a70f88b6, queued as PENDING for HEAD 803bf57b134bcfa7c6e6925a03808311ce9bd35e. Repository matches that full HEAD (the supplied shortened value omitted the final e).

No redeploy, frontend changes, database writes, password resets, session minting, grant changes, invitations, email, provider changes or rollback occurred. Only this report and roadmap were edited.

## Hosting/release evidence
- Custom production https://lms.aitoolsbydavid.space is connected, primary, published; public DNS matches expected routing and verification state is verified.
- Real Chromium requests successfully used HTTPS with normal certificate validation. This is observed browser TLS success, not a separate certificate-expiry audit.
- Lovable hostname returned HTTP 302 to custom HTTPS domain, then HTTP 200.
- All 18 requested production hard navigations returned HTTP 200 and rendered usable nonblank content.
- Actual downloaded production asset `/assets/index-Dxyrpijk.js` contains router dehydrate `initialClientOnly` serialization, hydrate assignment, and RootComponent initial boundary selection from serialized context. This is served-code evidence, not an inference from repository HEAD.
- Downloaded minified code includes `dehydrate:()=>({initialClientOnly:e.state.matches.some(e=>e.ssr===!1)}),hydrate:t=>{e.options.context.initialClientOnly=t.initialClientOnly===!0}` and RootComponent reads `t.options.context.initialClientOnly` before rendering the document boundary.
- Browser behavior independently matches the hydration fix: protected signed-out hard navigations no longer throw React #418.

## BLOCKED — deployment terminal status / exact artifact attribution
No read-only deployment-by-ID terminal-status tool was exposed in this session; no deployment API was invoked or retried. Domain publication state does not prove this specific deployment ID is SUCCESS. Served code and clean hard-navigation behavior prove the hydration fix is live, but do not establish a cryptographically exact whole-bundle/commit match or terminal state of that specific deployment. The lazy protected PermissionGate chunk was not loaded in signed-out checks, so its production contents were not independently inspected. Repository regression tests cover its refresh fix; genuine signed-in polling behavior is unverified.

## Real browser smoke — PASS (signed out, not authenticated E2E)
Fresh independent Chromium context for each route and width; no restored storage, credentials or injected sessions. Widths 390 and 1280, height 1800. Each URL was opened via a new hard navigation, network-idle settled, then observed for two additional seconds. Console warning/error, pageerror, requestfailed and HTTP >=400 responses were captured throughout. All were empty in these checks. No horizontal overflow. Page screenshots were reviewed individually and as a contact sheet; sign-in form visibly appears on all protected redirects.

| Path | 390 | 1280 | Final destination |
|---|---|---|---|
| / | PASS | PASS | / |
| /courses | PASS | PASS | /courses |
| /about | PASS | PASS | /about |
| /auth | PASS | PASS | /auth |
| /admin | PASS | PASS | /auth |
| /admin/team | PASS | PASS | /auth |
| /admin/progress | PASS | PASS | /auth |
| /dashboard | PASS | PASS | /auth |
| /my-courses | PASS | PASS | /auth |

React #418: ABSENT in all 18 cases, including all 10 signed-out protected hard navigations. This observation covers the checked browser/window durations, not all possible authenticated transitions or future user sessions.

## Read-only production database — PASS
- Team config enabled.
- Exact pinned owners: 2cf882bb-1c9c-4ea2-9e5f-36a8017380fc and 8dffb780-59db-4e90-b521-0412200d5b46.
- Exactly two active staff: 1c38c344-01c3-41fd-9a6b-ec936f631cb5 and e672b652-4b55-4e64-9385-b1e673b18cc1; zero staff permissions.
- Counts: users 13, legacy role rows 16, team audits 4, enrollments 4, watches 2, legacy progress 3; unchanged from prior production verification.
- Both profiles_admin_read and enrollments_read no longer contain progress.view; retained students.view, enrollments.manage, orders.view. Enrollment own predicate user_id=auth.uid() retained.
- Independent Users read own profile and Users update own profile preserved, including explicit WITH CHECK(auth.uid()=id).
- Both report RPCs remain SECURITY DEFINER, search_path=public. Report/permission RPC definition hash `75d1df39baefd3b995286bba00541fa5` matches prior approved pre/post migration baseline, preserving their authenticated permission guards.
- Latest database migration row id=23 / created_at=1795406157645, hash `16220c0b6a3d82fa3d46bd659199e85fb26593cf53b2d8f32fe7ea94667426e7`, matches managed 0022_team_progress_scope_hardening.
- has_table_privilege SELECT on redeem_codes=false and has_column_privilege SELECT code_hash=false for anon and authenticated; verified through actual privilege introspection, not missing information_schema rows.

## Tests/build status — PASS
Focused regressions rerun: 16 tests passed (InitialDocumentBoundary 2, PermissionGate 3, isolated PostgreSQL scope 11). These are isolated TEST contexts, not real role E2E. Latest available harness build entry is build OK at 2026-11-23T03:56:12Z. No manual build/typecheck or redeploy run. Production browser success is separate evidence that live assets load/run; local harness status is not the requested deployment's terminal status.

## BLOCKED — genuine authorized role E2E
LOVABLE_BROWSER_AUTH_STATUS=signed_out. No genuine authorized owner/staff session available; no credentials/session minting/reset used. Super Admin management and zero-grant staff denial were not exercised as signed-in real users. Do not treat signed-out redirects or isolated SQL tests as those E2E checks.

## Remaining issues / next decision
No runtime/network/overflow failure was observed in requested smoke. Remaining unverified items: deployment terminal status by ID, exact full-artifact commit attribution, and genuine signed-in owner/staff management/denial/polling checks. No permission changes or further publication are needed or authorized by this verification turn.
