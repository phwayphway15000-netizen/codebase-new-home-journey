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
