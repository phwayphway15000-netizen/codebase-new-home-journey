# Phase 3 — focused client admin workflow

## Scope and decision
Inspected AdminPages, CourseLessons, Workspace, existing publishing/upload schemas and the original four-stage admin plan. Split course list, status chips, drag reorder plus arrows, direct upload, floating progress, payment review drawer and mobile bottom navigation already exist; they were not rebuilt. A replacement wizard was avoided in favor of grouping the same fields plus a review step. Student Phase 2 files are unchanged.

## Exact files changed
- `src/components/academy/AdminPages.tsx`: use the focused course editor; select saved course for subsequent lesson work. All other admin screens unchanged.
- `src/components/academy/CourseEditor.tsx`: details → price/access → visibility grouping; editable title-based link suggestion for new courses only; unsaved details preview before save/publication; back/cancel and discard confirmation; loading lock and inline failures. The existing course schema remains authoritative. Existing price approval checkbox and clearing approval on price change remain.
- `src/components/academy/course-editor-feedback.ts`: sanitized, actionable frontend error text and new-course link suggestion.
- `src/components/academy/CourseLessons.tsx`: clearer upload/preparation feedback and auto-publication consequences; accessible Button file picker; rename misleading Cancel to Pause upload; floating upload panel above mobile navigation; publish/unpublish confirmation; failed edits/delete confirmations stay open without claiming success. No provider or authorization code changed.
- `src/components/academy/CourseEditor.test.tsx`: review-before-save, price approval clearing, failed-save retention/retry, and safe dismissal.
- `src/components/academy/CourseLessons.test.tsx`: publish confirmation through existing server action and failed-edit retention, alongside existing direct-upload tests.
- `roadmap.md`: Phase 3 scope and evidence.

## Verification
- Baseline: 165 tests PASS, 1 mutating integration test SKIPPED.
- Final: 171 tests PASS, 1 mutating integration test SKIPPED. Existing mocks verify one presigned upload on double submission, processing publication prevention, device-free authorization, payment/redeem rules and cache isolation.
- Automatic build/type diagnostics: build OK after changes. No manual production build or deployment performed.
- Signed-in actual admin UI at 390×844 and 1280×1800: new-course title/link, review, back to retained fields, discard/keep editing, saved-course review, invalid file blocked, lesson visibility confirmation and cancel PASS. No save/upload/publish/delete/reorder requests intentionally triggered. Screenshots inspected.
- Settled repeat: zero page errors, zero failed requests, zero horizontal overflow. First run cancelled a deferred icon request while navigating off the homepage; waiting for the homepage to settle eliminated it at both sizes, and the asset independently returned 200.
- All content routes inspected for their existing per-route metadata; no routing/head changes needed for this phase.

## Unchanged / not tested / risks
No server functions, database schema, RLS, secrets, Google OAuth, enrollment, course/lesson security checks, payment/redeem rules, upload defaults or student UI changed. No records or provider videos created/deleted. No publication or Phase 4 work.

Actual course-save readback, owned video transfer/preparation and actual publish/unpublish were NOT exercised because they mutate shared data or provider resources. Those paths were covered by mocked unit tests, not claimed as real integration proof. A fresh Google OAuth round-trip, real streaming and full security scan were not performed. Existing enrollment/protection rules remain in unchanged server code; these UI improvements do not certify a production security audit.

The preview is a **course-details review**, not an admin streaming player; no protected video URLs or playback bypass introduced. Category and cover image still use the existing input functionality. Automatically publishing a ready uploaded lesson remains the existing default and is now explained, not silently changed. All lessons remain subject to existing preparation/protection checks.

Root AGENTS.md is at its size budget; no additional architecture rule saved. The focused editor remains presentation-only and calls the existing course save function.

Rollback: revert this Phase 3 commit's presentation files/tests only; no database/provider rollback is needed.