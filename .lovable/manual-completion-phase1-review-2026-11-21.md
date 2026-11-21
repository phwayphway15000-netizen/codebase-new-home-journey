# Manual lesson completion — Phase 1

## Applied, not staged
- Managed migration `drizzle/migrations/0016_manual_lesson_completion.sql` applied to the existing shared Lovable Cloud database; generated types refreshed by the managed tool.
- Added nullable `lesson_progress.manual_completed`, `lms_preserve_manual_completion()` BEFORE INSERT/UPDATE trigger, and `lms_set_lesson_completion(uuid,boolean)`.
- RPC derives `auth.uid()`, locks enrollment/course/lesson against concurrent revocation/unpublication, checks current time after locking, and requires published course, published-ready lesson and started/unexpired/unrevoked caller enrollment.
- Exact-state retries use UPSERT without modifying position; identical committed choices do not change timestamps. No user ID or watched position accepted from the browser.
- Explicit manual value overrides automatic completion in the trigger. Existing position-save function definitions/signatures and NULL legacy automatic behavior are unchanged; both legacy write paths are covered by the trigger.
- No existing rows updated/backfilled, table grants/policies changed, storage/provider/auth/payment changes or frontend publication. Read-only readback confirms nullable boolean, RPC/trigger, authenticated execution, anonymous execution denied and **0 progress rows**.

## Student interface
- Completion control below the selected lesson: Mark as Complete / Mark as Incomplete; confirmed status only, Saving state, friendly error and explicit retry of the same requested choice.
- Per-account/per-lesson mutation keys block repeated clicks even after switching away and returning during a save. Late success updates its original lesson only; identity and timestamps guard the cache.
- Student lists, My Courses and dashboard counts share the published-ready curriculum; percentages use unique completed lessons / eligible lessons. Protected cover rendering and separate navigation remain intact.
- Student screen mount and returning to a visible tab refresh the caller's durable progress; mutations acknowledge into cache and invalidate the exact student query. No automatic video tracking, seek/resume integration or write polling.

## Verification
- Baseline: 277 pass / 1 intentional live-mutating skip.
- Final full Vitest: **310 pass / 1 intentional skip**, 52 passing suites.
- 17 tests execute the actual applied migration and existing v2 position RPC in isolated PGlite PostgreSQL: complete at zero, incomplete/position preservation, idempotency, manual-vs-legacy priority, NULL compatibility, authenticated execution/anonymous denial, owner RLS/direct-write denial and anonymous/unrelated/revoked/expired/future/draft/not-ready/null-request cases.
- 9 completion tests use real TanStack Query with mocked writes: cache/count source, retry of incomplete choice, acknowledgement-only state, double-click, late lesson response, departed-account isolation, disabled access, visibility refresh, pending save remount and newer cross-device state protection.
- Additional shared denominator/percent tests and existing learner/payment/cover/playback regressions pass.
- Managed build diagnostics: build OK after final source/test edits; separate manual TypeScript/build commands are prohibited by the project harness, so no standalone TypeScript result claimed.
- Actual LearningPage/StudentCourses/Workspace rendered with intercepted mock services at **320/390/768/1280 x 1800**. Complete/incomplete, Saving, error/Retry, keyboard Enter, reload/readback, lesson switch, matching My Courses 1 of 2 / 50%, and 44px completion buttons passed. No page errors/overflow/network writes; external requests and POSTs were blocked. Screenshots reviewed under `/tmp/browser/manual-completion/`.
- The browser fixture explicitly disables video playback; its unavailable-video panel is expected and is not evidence of a real playback failure.

## Limits / compatibility
- No real student completion write, image upload, provider check or playback performed. Durable two-device persistence is supported by the existing shared progress table, but not exercised with real accounts.
- Concurrent conflicting manual choices use last committed choice. Locking protects authorization during commit, but simultaneous real revocation/manual-click races were not executed; tests cover refusal after access is revoked.
- No offline queue; an uncertain failed response can be retried idempotently. Cross-device synchronization refreshes on screen entry/visibility and normal Query focus behavior, not continuous push updates.
- A signed-in browser may show previously fetched access until refetch, but every completion write reauthorizes transactionally and fails closed. An inactive student may still read their own historical progress under unchanged RLS.
- Completion is self-reported learning checklist state, not evidence of video attendance or certificate qualification.
- No production frontend publish. Shared additive migration is active independently of preview frontend changes. Playback link lifetime, open Bunny finding, current auth, private covers, receipts and payments remain unchanged.
- Root AGENTS.md note addition was declined by its existing size budget; no user-authored rules were condensed or moved. The structural decisions are documented here.

## Non-destructive rollback approach
Disable/remove the preview completion controls first if rollback is needed. Leave additive schema and saved choices intact; no destructive rollback run. Restoring automatic override semantics would require a separately approved managed migration replacing trigger behavior, not deleting progress.