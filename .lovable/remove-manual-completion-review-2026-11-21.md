# Manual completion retired from preview

## Implemented
- Removed student Mark as Complete / Mark as Incomplete controls, manual mutation/loading/retry UI, unused manual server-action wrapper and its client/UI tests.
- Kept automatic position tracking, throttled serialized saves, retry-position control, provider message validation, resume seek and account/lesson response protection.
- My Courses, dashboard and learning outline now show **Watch progress · N of M lessons started** with acknowledged saved positions formatted as minutes/seconds (or hours). Started means a positive saved cursor; it does not claim watched duration, attendance or completion.
- Removed completion percentages, progress bars and Completed markers from these student surfaces. Existing completion values cannot influence their watch progress. Showing “percent completed” from positions would be misleading, so no replacement percentage is calculated.
- Resume selection uses the latest eligible positive saved cursor, not historical completion flags. A valid explicit lesson selection still wins; no cursor falls back to first eligible lesson. Outline shows In progress + saved position or Not started.
- Missing provider support no longer mentions removed completion controls.

## Shared-backend audit / retained legacy
- Read-only before and after: **1 progress row, 1 non-NULL manual choice, 0 completed rows**. No account identity or progress row contents disclosed; no live writes or fixture creation.
- `lms_preserve_manual_completion()` only assigns `completed` from non-NULL `manual_completed`; it does **not** alter position. Existing position RPC updates position while preserving historical completion. Therefore legacy override does not interfere with position tracking and **no migration is needed** for this phase.
- Retained `lesson_progress.manual_completed`, `completed`, existing manual RPC `lms_set_lesson_completion`, override function/trigger, grants/RLS and all applied migrations. Retained isolated SQL tests documenting historical compatibility and position-only authorization. Nothing dropped, revoked, erased, backfilled or overwritten.
- Removed preview code cannot call the retired manual wrapper. Existing deployed frontend/artifacts and shared database remain unchanged; there was no production publication. The database manual RPC remains callable by authorized enrolled users, including a previously deployed frontend if it used it. Fully disabling/removing that backend capability would need a separately approved compatibility-reviewed migration; it was not attempted.
- Bunny 30-second signing, authorization checks, open security finding, auth, private covers, button-only receipts and payment flows unchanged.

## Verification
- Full regressions: **330 tests passed / 1 intentional live-mutating skip**, 55 passing suites. Count decreased because obsolete manual UI/action tests were removed; added watch-only semantics and refresh regression coverage. Actual isolated PostgreSQL tests for retained override/RPC and position authorization still pass.
- Managed preview compilation: **build OK** after changes. No standalone build/typecheck invoked under harness rules.
- Mocked actual LearningPage, TrackedLessonPlayer, LearningOutline and StudentCourses at **320/390/768/1280 × 1800**. Real server actions replaced and writes/external requests blocked; cross-origin provider frame is a protocol mock, not real playback. Layout/navigation wrappers are inert fixture wrappers, not a real authenticated session.
- All widths: no manual buttons; saved 0:23 after pause; reload confirmed seek to 23 seconds; ended saved 1:40 without completion; My Courses shows 1/2 started + saved position, no percent/progressbar; second-lesson error → keyboard Enter Retry preserves tracking; retry target 44px; no overflow/page errors/real network write attempts. Screenshots inspected under `/tmp/browser/remove-manual/`.
- Fixture course has no cover, so its screenshot includes missing image fallback; no real cover was fetched/changed and this is not a new production-image diagnosis.
- All content routes retain app-specific metadata; no route/head changes required.

## Limitations
- Real enrolled E2E remains **BLOCKED** without a verified separately approved dedicated test fixture. No real video, cross-device login/persistence, student writes or account creation performed.
- Saved cursor can move backwards on seek/replay and is not cumulative watch time. Background/tab-close flush remains best effort; existing provider expiry/seek limitations remain unchanged.
- Root AGENTS.md remains at its size budget; no user-owned rules condensed. Technical decisions are documented here.
- No production frontend publish or shared-backend change. Full backend retirement remains out of scope, not silently complete.