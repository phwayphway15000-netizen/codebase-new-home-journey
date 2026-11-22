# Lesson progress stays zero — diagnosis 2026-11-22

## Root cause (FIXED in preview, not published)
`SegmentTracker` (src/lib/watch-segments.ts). Bunny's player sends `pause` right before `ended`, and our bridge forwards `ended` twice (first without a time, then with `getCurrentTime`). `pause` closed and cleared the open segment, so `ended()` had nothing to close and **no `ended=true` report ever reached the server**. Server rule (`lms_record_watch_segment`) needs `p_ended AND p_to >= duration-2 AND unique coverage >= 90%`, so completion could never trigger even with 30/30 watched.
Server RPC, 90% rule, range merge, timing check, RLS and admin query were correct; admin shows 0 because zero `completed_at` rows exist (admin and student both read `lesson_watch_stats.completed_at`, same canonical data).

## Fix
`ended()` now always sends exactly one zero-length ended marker at the real playhead (after pause, untimed+timed ended dedupe, reset on replay). It adds no watched seconds; the server still decides from verified coverage. No change to server rules, Bunny signing, 30-second links or referrer protection.
Tests added: pause-before-ended, untimed ended, replay. Suite: 463 passed / 1 skipped.

## Live data (read 07:41 UTC, unchanged)
- f53559b2 / Audience Research with AI (30s): watched {[0,30)} = 100%, position 30, completed_at NULL — would complete under existing rules once ended is received.
- f53559b2 / Introduction to AI Marketing (162s): 74s = 46% — correctly NOT complete.
- lesson_progress 3 rows, watch_stats 2 rows; nothing modified.

## Not done / blocked
- Backfill of the single 30/30 row: evidence (100% coverage + position at end) supports it, but no ended event was ever recorded. Needs owner OK: `update lesson_watch_stats set completed_at = '2026-11-22 07:27:37.767047+00' where user_id='f53559b2-...' and lesson_id='fabfd915-...' and completed_at is null` — impact: that student 1/5 lessons in AI Marketing Strategy, admin shows 1 completion.
- `lesson_progress.completed` stays legacy (not used for % per completion policy); changing it needs a migration.
- Real browser E2E blocked: no QA student credentials in this session (password reset needs owner consent). Bunny production domain allowlist (previous report) may still block playback on lms.aitoolsbydavid.space.
- Live site needs publishing to receive the fix.

## Amendment (07:45 UTC) — stale end-playhead hardening (preview, not published)
Residual bug: the first untimed `ended` used a stale last-known time (e.g. 26s on a 30s lesson, below the server's duration-2 cutoff) and dedupe discarded the accurate `ended(30)` that followed.
- Bridge: when the player supports getCurrentTime, `ended` is held until the correlated timed reply (exact origin + frame + listener id; forged/foreign replies ignored). Bounded 1.5s untimed fallback; a late timed reply is still delivered. Destroy cancels the fallback.
- Tracker: at most one corrective zero-length end marker per playthrough, only for a strictly higher genuine time; reset on replay. End markers never add coverage; a timed end far past the last timeupdate is treated as a seek gap. Server still requires 90% unique coverage, is idempotent on completed_at.
- Player: queued final reports are no longer dropped on immediate lesson navigation; still dropped if the cached account changes.
- Tests: pause→untimed→timed(30) with stale 26 (fails on prior code), bounded correction, seek gap, unresponsive fallback, bridge wait/forged/fallback+late/destroy. Suite 470 passed / 1 skipped.
- Still blocked: real browser E2E (QA credentials), 30/30 backfill approval, publishing, Bunny domain allowlist. No DB changes.
