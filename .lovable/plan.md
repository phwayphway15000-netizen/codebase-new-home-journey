# Phase 3 Plan: Automatic Lesson Completion + Admin Learning Progress (design only)

Status: planning only. No migrations, no real student writes, no publish. Builds on: Phase 1 manual controls removed from preview; Phase 2 watch-position tracking/resume kept (`saveWatchPosition` -> `lms_save_progress_v2` with `p_completed=false`).

## 1. Completion policy (needs your approval)

Separate two things:
- **Watch cursor** = where the student is now (already saved in Phase 2, used for resume).
- **Verified watched time** = seconds the server has accepted as actually watched, built from small heartbeats.

Proposed rule (defaults, you can change):
- Player sends a heartbeat about every 15 seconds while playing, with the segment watched (`from`, `to`).
- Server accepts a segment only if: length <= heartbeat interval + 5s grace, and server wall-clock since the last accepted heartbeat is at least segment length minus tolerance (blocks fast-forward/seek-skip and fake bursts).
- Accepted segments are merged into non-overlapping ranges per student per lesson (rewatching does not double count).
- Lesson becomes **Completed** when unique watched coverage >= **90%** of the lesson duration (short lessons under 60s: >= 80%).
- Completion is **sticky** once reached (rewatching or seeking back does not undo it).

Honest limits (will be shown in admin help text):
- Bunny player events come from the student's browser; they can be scripted. This proves "the browser reported real-time playback", not attention or attendance.
- Muted/background tabs, playback speed >1x: proposal treats 2x as allowed (wall-clock check scaled by max 2x); approval needed.
- Bunny offers no server-side per-viewer watch report we can rely on, so no stronger guarantee is possible without proxy streaming (out of scope, tied to open finding).

## 2. Legacy data strategy
- `completed` + `manual_completed` (Phase 1) stay in the table untouched; no drops.
- Choice for approval: (A, recommended) historical manual completions still count as Completed, labelled "marked complete (earlier)" in admin; or (B) ignore them and require watch evidence.
- Existing `lms_save_progress_v2`, playback RPCs and the Phase 1 trigger stay unchanged; production frontend keeps working on the old schema because every change is additive.

## 3. Backend (one additive migration, shared backend -> separate approval before applying)
- New table `lesson_watch_segments` (user_id, lesson_id, start_s, end_s, accepted_at) or a compact merged-ranges column on a new `lesson_watch_stats` table (user_id, lesson_id, watched_seconds, ranges jsonb, last_heartbeat_at, completed_at, completion_source 'watch'|'manual_legacy'). Recommend the stats table (bounded size).
- GRANT select to authenticated; RLS read = owner or admin; no direct insert/update/delete.
- RPC `lms_record_watch_heartbeat(p_lesson, p_from, p_to)` SECURITY DEFINER: caller from `auth.uid()`; locks the stats row `FOR UPDATE`; checks active started/unexpired/unrevoked enrollment, published course+lesson, video ready; validates bounds vs duration and wall-clock; merges range; sets `completed_at` once; also sets `lesson_progress.completed=true` for compatibility. Idempotent on retries (same segment merges to no change).
- Rate limit inside RPC (ignore heartbeats faster than 5s apart).
- Admin read RPCs (admin checked via `has_role`): `lms_admin_course_progress(course, page, page_size, search)` and `lms_admin_student_lesson_progress(course, student)`; return counts, percent, last activity; no receipts, codes or tokens.

## 4. Student UI
- Per lesson: Not Started / In Progress / Completed.
- Course percent = completed ready-published lessons / total ready-published lessons (shared helper, same number in My Courses, outline, dashboard).
- No manual buttons. Tooltip: "Completes automatically after you watch most of the lesson."

## 5. Admin UI
- Admin -> Courses -> course -> **Progress** tab: paginated (25/page) student list with search, completed X of Y, percent, last activity, status filter.
- Click a student -> lesson drilldown: status, watched %, last activity, completion source.
- Privacy: only display name + email already visible to admins; no IP/device data collected.

## 6. Tests
- PGlite SQL tests: auth/enrollment/published/ready denial, revoked/expired, seek-skip rejected, overlap merge, threshold, sticky completion, concurrency (parallel heartbeats), legacy row handling, RLS and admin-only reads, pagination.
- Mocked Bunny event tests for heartbeat timing, pause/seek/ended, retry.
- UI tests for status/percent consistency; admin list/drilldown; responsive 320/390/768/1280.
- Real E2E stays blocked until a dedicated test student/course is approved.

## 7. Rollout / rollback
1. Approve policy choices below.
2. Approve applying the additive migration to the shared backend.
3. Preview frontend only; production keeps old behavior.
4. Rollback: stop calling the heartbeat RPC in frontend; revoke EXECUTE on new RPCs; data retained (no drops).

## Decisions needed from you
1. Threshold 90% (80% under 60s)? 
2. Allow up to 2x playback speed?
3. Count old manual completions (A) or not (B)?
4. Completion sticky forever?
5. Admin page size 25 and fields shown OK?
6. Later: approve the shared-backend migration and a dedicated test account for real E2E.
