# Lesson tracking release and single backfill verification — 2026-11-22

## Scope and verdict

Read-only verification at approximately 09:38–09:46 UTC. No deploy, backfill, database write, auth-session mint, password reset, impersonation, role/enrollment change, provider change, email, deletion, playback-generated progress, or application-code edit performed. Only this report and roadmap are saved.

| Item | Result |
|---|---|
| A — Live custom-domain tracking release | **PASS by supported publication state and actual public-bundle evidence**, not merely pending acceptance |
| Exact deployment job terminal status | **NOT independently retrieved**; no accessible deployment-status connector. Do not represent a job-status response as obtained |
| B — Canonical backfill/student/admin calculation | **PASS, SQL-derived + executed student helper**, not authenticated UI E2E |
| C — Real enrolled 30-second playback and admin UI | **BLOCKED**: no existing approved authenticated sessions/credentials available |
| D — Exact-origin Bunny 403 | **UNVERIFIED/BLOCKED**, not declared fixed by publication |
| E — Regressions/build/public responsive pages | **470 passed / 1 skipped**, hosted build succeeded; public pages clean at 390/1280 |
| E — Signed-out protected hard-navigation | **FAIL cleanliness**: reproducible React #418 hydration recovery, then usable sign-in page; known from earlier audits, unchanged here |

## A. Deployment and domain evidence

Owner-supplied deployment ID: `dc7648e2-b884-48ad-ba93-ad1cfded0b5d`.
Verified source HEAD before documentation edits: **`b1f2efc40369c247dc9959a649e7612b82264dd7`**.

Supported `get_publish_settings` returned twice:
- `is_published=true`, effective visibility public.
- `published_at=2026-11-22T09:35:13.961968Z`.
- `has_unpublished_changes=false` before this report commit, while HEAD was b1f2efc.

Supported URLs read:
- Primary/custom domain: `https://lms.aitoolsbydavid.space`.
- Lovable hostname: `https://codebase-new-home-journey.lovable.app`.

Actual HTTPS requests distinguish their behavior:
- Custom-domain root **HTTP 200**, remains on the custom domain; live browser pages render.
- Lovable-host root **HTTP 302**, Location `https://lms.aitoolsbydavid.space/`; following it gives HTTP 200. These are not two independently serving root deployments.
- Both requests for `/assets/StudentPages-BftKFtcc.js` resolve to the custom-domain asset, HTTP 200, **37,451 bytes**, SHA-256 **`4a85b11ce8d482c01e4884529b40961f23e34c447d4396e0335532373ca5b796`**.
- Root entry asset is `/assets/index-PcqMR2i5.js`. Traversing its public lazy dependency map identifies the student chunk above, not an old homepage-only bundle.
- Student chunk visibly contains the b1f2efc bridge change: an `ended` event creates its own correlated `getCurrentTime` request, waits for the response, uses a **1500 ms** fallback, retains the request for late correction, and cancels the timer at destruction. It also retains exact-frame/origin validation, account ownership checks and `strict-origin-when-cross-origin` iframe policy.

This establishes that the hardened tracking code is currently served by the custom domain, corroborated by the publication state matching the current source tip. It does **not** fabricate a terminal status for the named deployment ID: the accessible CLI provides preview build status, not published job polling; the supported Lovable API connector connection is unavailable. No new connection or deployment was made.

Supported hosted **preview** build read separately:
- Run `br_15a859c4-f290-5d09-8527-0d9d49359a76` succeeded at `2026-11-22T07:47:42Z`.
- Latest/preview SHA both b1f2efc; `in_sync=true`.
- Build diagnostics empty; failed targets empty.
This preview status is not mislabelled as production deployment status. The new documentation commit is not deployed and does not alter the released application.

## B. Independent database readback and canonical progress

User: `f53559b2-a7d8-4e33-94b7-e0c6c0b4cb79`.
Course: AI Marketing Strategy, `11d019f1-cca8-49c2-97d1-baac20efd108`.
Backfilled lesson: Audience Research with AI, `fabfd915-1e0d-47c1-89c7-7e00957d5a48`.

First and final SELECT reads agree:
- `watched={[0,30)}`, `watched_seconds=30`.
- `completed_at=2026-11-22T07:27:37.767047+00:00`.
- `updated_at=2026-11-22T09:36:14.338988+00:00`.
- Saved position 30; legacy `lesson_progress.completed=false` remains intact.
- **13 accounts, 4 enrollments, 2 watch rows, 1 completed watch row, 0 legacy completed rows**.
- Target enrollment active, expiry `2026-12-18T22:50:25.794082+00:00`.

Preservation fingerprints match the owner's values exactly:
- Other watch row: **`7e744726e9d7c3469513f3a01cf36f1c`**, using `md5(string_agg(row_to_json(s)::text,'' ORDER BY user_id,lesson_id))`, excluding the exact target pair.
- All legacy progress: **`ccdd9d8e1d779f338ddee4f6c67824e5`**, using `md5(string_agg(row_to_json(p)::text,'|' ORDER BY user_id,lesson_id))`.
An initial delimiter-free legacy hash differed; identifying and using the matching pipe-delimited serialization resolved that methodological mismatch. No legacy mutation is indicated.

### Ready lesson set and status

All five remain `published` / `ready`:

| Lesson | Duration (s) | Watched (s) | Canonical completion |
|---|---:|---:|---|
| Introduction to AI Marketing | 162 | 74 | Not completed |
| Audience Research with AI | 30 | 30 | Completed at approved timestamp |
| Campaign Planning | 30 | 0 | Not completed |
| Content and Creative with AI | 175 | 0 | Not completed |
| Measuring and Improving Results | 57 | 0 | Not completed |

Inspected the actual installed definition of `lms_admin_course_progress`. Read-only SQL structurally mirrors its CTEs: ready published lessons for the course; DISTINCT enrolled users; profile join; completed count from `lesson_watch_stats.completed_at IS NOT NULL` restricted to those lessons; ready total; greatest watch/legacy activity; pagination/window total. The target row returns **completed=1, total=5, percent=20**, last activity `09:36:14.338988+00`, total enrolled rows 3. The other two course rows remain 0/5. Display names/emails are omitted from this report; inspection query projected IDs only.

Authenticated RPC was **not called** because no approved admin session existed. This is expressly **SQL-derived**, not an admin-session RPC result.

Executed the real `courseCompletion` helper with the five actual lesson IDs and the independently observed canonical completion timestamps: **`{done:1,total:5,percent:20}`**. `lessonStatus` returns `completed` for the target row. Student query explicitly fetches caller-scoped `lesson_watch_stats`; My Courses uses the helper, LearningOutline uses canonical stats, and AdminCourseProgress displays the RPC's `completed/total`. Legacy booleans are not used for the course percentage. No certificate should appear at 20%; existing certificate tests require 100%.

This is a data-path/source verification, not a claim that the target student's signed-in page was read back. No user was impersonated and no data was injected into live UI.

## C. Real E2E limitations

Browser auth status is `signed_out`. Managed cached session file absent. Previously documented protected three-identity and A/B credential files absent; only this turn's verification files exist under `/tmp/browser`. No passwords/tokens were read, printed or regenerated, no new session minted.

Therefore **real 30-second enrolled playback → ended → save → student UI → authenticated admin UI was NOT RUN and is BLOCKED**. Unit/integration mocks, SQL-derived counts, HTTP 200, or public sample playback are not substituted for that flow. Administrative page content cannot be verified as an admin: signed-out `/admin` redirects to `/auth` and renders the sign-in form. No admin dashboard PASS claimed.

## D. Bunny exact production-origin issue

No signed-in iframe/player request is available in this run, so a fresh actual request's Referer, token age, status, player-ready and ended events cannot be observed. No private media mappings decrypted or arbitrary signed URL minted.

Current stored general security check remains automated/all true, verified at `2026-11-22T07:06:16.357+00`. It does not store the production origin or `siteAllowed`; it cannot certify `lms.aitoolsbydavid.space` allowance. Published logs filtered for `bunny` have no last-hour entries. Unfiltered logs show current public HTTP 200s and earlier opaque RPC HTTP 200s, not iframe response bodies or an exact 403 cause.

The released iframe retains `strict-origin-when-cross-origin`, which ordinarily sends `Referer: https://lms.aitoolsbydavid.space/`. A Bunny 403 error page cannot send player-ready/ended and can cause the tracking-unavailable message. Missing or misformatted exact-host allowlist remains a **suspected**, not confirmed, cause. Signing/expiry/referrer suppression cannot be excluded without a genuine request. Previous detailed diagnosis remains `.lovable/production-bunny-403-diagnosis-2026-11-22.md`.

For a subsequent owner check only: Bunny **Stream → existing library → Security → Domains**, inspect whether Allowed domains includes exactly `lms.aitoolsbydavid.space` (hostname only, no scheme/path/wildcard), and whether Blocked domains conflicts. Nothing changed here. Keep token authentication, referrer protection, 30-second links and existing security finding unchanged. Obtain an approved real session before a fresh exact-origin readiness/player test.

## E. Regression/build/browser verification

- Full `bunx vitest run`: **79 test files passed / 1 skipped; 470 tests passed / 1 skipped**, duration 57.60s, start 09:40:05 UTC. Existing suite includes stale 26→30 EOF correction, pause-before-ended, timed request validation/fallback, seek-gap/no-inflation, same-user cleanup and progress/certificate logic.
- Supported build status/diagnostics above: succeeded, no compiler diagnostics. No manual build invoked and no claim of a new build for this report.
- Live custom-domain browser at **390×1800 and 1280×1800**: `/`, `/courses`, `/courses/ai-marketing-strategy`, `/about`, `/auth`, `/reset-password` all render, no horizontal overflow and no page errors (12 public checks). Screenshots inspected for mobile course detail and desktop sign-in result.
- `/admin`, `/dashboard`, `/learn/ai-marketing-strategy`: access gate correctly reaches usable sign-in, not private content. A fresh independent browser context for each route/width reproduces **one React #418 hydration error per navigation** (six checks). This is a known signed-out protected hard-navigation problem described in previous feature audits, not evidence that tracking/admin analytics fails for authenticated users. Still a release-cleanliness failure, left unchanged under verify-only scope.
- Original multi-page script accumulated pageerror listeners; repeated error counts there were not treated as independent errors. Fresh-context retest establishes the one-per-navigation result.

Sanitized raw evidence/scripts/screenshots are ephemeral under `/tmp/browser/post-deploy`; secrets are absent. Repository report is the persistent evidence summary.

## Fixed versus blocked

**Verified:** hardened EOF code served on primary custom domain; approved single canonical completion present; other watch/legacy hashes preserved; target course calculation 1/5=20%; all 470 tests pass; hosted preview build succeeds; public responsive pages render.

**Blocked/unverified:** deployment-ID terminal API response, genuine enrolled playback/save/readback and signed-in admin render, exact-origin Bunny 403 cause/allowance. **Observed remaining issue:** signed-out protected-route hydration recovery.

Nothing republished or backfilled again. Do not change `lesson_progress.completed`. Next real E2E requires an already-approved genuine session supplied securely; no account reset or enrollment mutation is authorized by this verification request.