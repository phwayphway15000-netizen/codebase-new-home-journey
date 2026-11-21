# Phase 2 — automatic watch position, preview only

## Phase 1 real-E2E status
**BLOCKED, not passed:** latest discovery found 8 real accounts, no verified dedicated test student/course, and 1 preexisting progress row. No test identity/enrollment/course was created. That row remains untouched by this work; read-only count at the end is still 1.

## Implemented
- Verified Bunny's Player.js iframe transport and added a narrow bridge requiring exact player origin, exact iframe source, version/context, listener correlation, readiness URL and finite position payloads. Messages target the exact player origin, never `*`; no player URLs or tokens logged or saved to progress.
- Listen before setting iframe URL to avoid missed-ready initialization. Subscribe to advertised play/pause/timeupdate/ended events; callback-correlated getCurrentTime on play/pause/ended. Missing readiness/tracking support produces honest notice, not simulated progress.
- Save only the most recent cursor, floored to seconds and bounded by known lesson duration. Periodic events coalesce over 15 seconds; one write in flight, no unbounded queue. Pause/end/hidden-tab/pagehide/lesson departure attempt a flush; retry uses latest cursor. Offline failures stop automatic retry loops and can recover on explicit Retry or browser online event.
- Query mutation scopes serialize same-account/same-lesson writes across local frame remounts. Requests recheck cache identity before dispatch; responses update only their original account/lesson and cannot replace newer timestamped progress.
- Restore the saved cursor after verified ready and advertised seek support. Ignore pre-seek zero events while awaiting a matching position; failed/unavailable seek is reported. Near-end cursors start from the beginning. No autoplay introduced.
- Saved position and existing In progress outline use acknowledged progress rows; completion percentages remain strictly manual-completion based. Ended does not mean Completed. Manual complete and incomplete remain unchanged by position events.

## Backend compatibility / no migration
- New authenticated position-only server action rejects extra identity/completion/token fields, verifies published-ready lesson and stored duration, then calls existing `lms_save_progress_v2` with **p_completed=false**. Caller-scoped progress readback returns the authoritative saved row; private/no-store response.
- Existing RPC independently checks authenticated identity and started/unexpired/unrevoked enrollment with published course/lesson. Phase 1 trigger protects either explicit manual choice; NULL untouched rows cannot auto-complete from this action.
- Existing RPC, manual RPC/trigger, RLS, schema, storage, provider settings and production frontend are unchanged. No managed migration applied or staged. Existing deployed player behavior is therefore unchanged until a separately authorized frontend publication.
- The ready check is an additional server read; existing RPC does not lock video readiness. A concurrent admin readiness change is not transactionally covered. No shared migration was justified for a non-certifying cursor. Enrollment is enforced by existing RPC rather than expanded security architecture.

## Provider evidence
Read-only official documentation and exact hosted CDN artifact inspected by research agent:
- https://bunny.net/docs/stream/playback-api
- https://bunny.net/docs/stream/player/javascript
- https://bunny.net/docs/stream/player/nextjs
- https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js — context `player.js`, transport version `0.0.11`; JSON-string postMessage, addEventListener/removeEventListener/getCurrentTime/setCurrentTime and callback listener IDs.
- https://bunny.net/docs/stream/token-authentication
- https://bunny.net/docs/stream/player/signed-embeds

Upstream SDK validates origin but not source and has a global ready cache; using the inspected narrow protocol avoids those gaps without loading a similarly named incompatible npm SDK. Protocol changes must fail closed and need re-verification.

## Evidence
- Baseline: **310 tests passed / 1 intentional live-mutating skip**.
- Full final regression: **340 passed / 1 intentional skip**, 56 passing suites. Includes isolated actual PostgreSQL migration/RPC tests with revoked/expired/future/unrelated/signed-out position denial, position-only server tests, invalid/sibling-origin event rejection, callback correlation, throttling/serialization/retry, manual priority, account-switch late response, background flush and resume behavior.
- Actual LearningPage, TrackedLessonPlayer, LessonCompletion, LearningOutline and StudentCourses at **320/390/768/1280 × 1800**, using mock server functions and a separately intercepted cross-origin mock iframe implementing the documented transport. Layout wrapper and navigation replaced by inert fixture to avoid sign-in/real-account activity.
- Each width: position 23 acknowledged; reload requests seek to 23; ended at 100 preserves manual Complete; manual Incomplete gives My Courses 0 of 2 / 0%; second-lesson failed position save → keyboard Enter Retry succeeds; two separate lesson cursors; 44px retry button; no horizontal overflow, page errors or real server write attempts. Screenshots visually reviewed under `/tmp/browser/watch-phase2/`; no real provider video loaded.
- Automatic preview compilation **build OK**. No manual build/typecheck invoked (managed harness owns compilation).

## Exact limitations
- **Real enrolled playback/E2E remains BLOCKED:** no authorized verified dedicated fixture. No login impersonation, account creation, enrollment creation, Cloud progress writes, uploads or provider check refresh performed. No real cross-browser synchronization or phone/browser media test claimed.
- Background/tab-close flush is best effort through the supported server-function path; abrupt shutdown can lose the most recent unsaved cursor. No raw internal server-function fetch/keepalive workaround, offline persistent queue or unload guarantee added.
- Cross-browser conflicting cursors use existing last-commit semantics, not a new global ordering rule. Browser cache refresh on re-entry/visibility remains Phase 1 behavior, not realtime push.
- Seek command has no documented acknowledgement API; matching timeupdate confirms a restored cursor, with bounded timeout. Real seek behavior of the authenticated provider frame remains untested.
- Thirty-second signing and thirty-second access recheck are unchanged. Existing frame is not navigated on successful access rechecks. SDK commands do not refresh tokens; continued streaming/seek after expiry depends on provider behavior and remains unverified. Open security finding unchanged.
- Watch position is self-reported cursor state, not proof of watched duration/attendance; seeking can move it. There is deliberately **no automatic completion**.
- No production publication, business rules, auth configuration, payments, button-only receipts, private covers or unrelated account records changed.
- Root AGENTS.md has only 35 bytes available; a new architecture rule was not saved there rather than condensing user-owned rules. The narrow transport and position-only action decisions are recorded in this report.

## Rollback
Revert the preview tracked-player integration to the previous iframe to stop position events; keep existing progress/schema/manual choices intact. No destructive cleanup needed: this task created no live rows/files/provider resources.