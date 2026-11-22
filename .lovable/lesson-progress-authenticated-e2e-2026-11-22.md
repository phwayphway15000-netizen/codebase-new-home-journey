# Authenticated live lesson-progress E2E — 2026-11-22

## Result

**PASS: real enrolled playback → natural EOF → authenticated segment save → student 20% → authenticated admin 20% and Completed drilldown.** No code fix or publication was necessary. **FAIL: blanket zero-console-errors requirement** because two Bunny infrastructure DNS lookups failed; playback and saving still succeeded. No core requested flow is blocked.

All activity occurred in one uninterrupted sandbox session, 10:45–11:00 UTC, using the existing published custom hostname `https://lms.aitoolsbydavid.space`. No provider configuration, role, enrollment, catalog, payment, deletion, new account, fake watch, backfill, or deployment operation was performed. Only the two approved temporary password changes and genuine playback-generated updates to the one approved existing student's existing lesson pair were performed.

## Exact identities and password scope

- Student `f53559b2-a7d8-4e33-94b7-e0c6c0b4cb79`: exact email matched owner-designated existing account; email verified; student role; two active enrollments (Strategy and Content Creation).
- Admin `e672b652-4b55-4e64-9385-b1e673b18cc1`: exact existing QA-admin email matched; email verified; existing student and admin roles; no enrollment.
- Official trusted server-side SDK `auth.admin.updateUserById(id, {password})` executed **once per exact approved ID**, both HTTP 200. No SQL password edits, Auth creation, confirmation, role write, password-reset email or other-account Auth mutation.
- Independent cryptographically strong temporary passwords stored only in `/tmp/browser/lesson-progress-live/credentials.json` (0600), parent directory 0700. Genuine session files are likewise 0600. No passwords, tokens, signed URLs or credential hashes are recorded here or in repository files. Ephemeral credentials may disappear on sandbox reset.
- Both accounts signed in through normal live Email/Password forms in separate Chromium contexts. Normal Auth `/user` readback returned the exact IDs and verified-email status. Caller-scoped role reads returned the expected roles. No managed impersonation/minted session was used.
- First form attempt ran before hydration settled: the email input was reset and no password grant was dispatched. Subsequent normal form sign-ins passed. Selector/frame/control-discovery retries reused the same passwords; **no repeat reset**. Later browser contexts restored only the sessions already obtained through those genuine form sign-ins, on this origin only.

## Real custom-origin player evidence

| Check | Status | Observed evidence |
|---|---|---|
| `getLessonPlayback` for approved lesson | PASS | HTTP 200; supported transport decoded to `available=true`, no denial reason, signed player present. Initial raw-text boolean detector did not understand transport encoding; later decoded inspection corrected it. |
| Actual Bunny iframe navigation | PASS | HTTP **200**, 10:55:13.928 UTC. Request **Referer `https://lms.aitoolsbydavid.space/`**. Actual hostname `player.mediadelivery.net`; no signed URL logged. |
| Player ready | PASS | At 10:55:16.364: real HTML video `readyState=4`, time 0, paused; provider duration 30.233333 seconds, LMS duration remains 30. |
| Real uninterrupted watch | PASS | Clicked actual Bunny `play` control; natural EOF at 30.233333. No synthetic events, direct video-time assignment or fabricated reports. |
| 30-second recheck, no forced cutoff | PASS | Second app playback authorization HTTP 200 at 10:55:44.776; same iframe remained, natural EOF reached, final observation after 35.54 seconds. Does not certify longer-video/revocation cutoff behavior. |
| Real player events | PASS | Passive observer checked exact player origin and iframe source. 115 timeupdate messages; ready/play/pause/ended and correlated timed replies observed. |
| Exact EOF ordering | PASS | Final timeupdate 30.233333 at 10:55:46.752; pause 10:55:46.767; untimed ended 10:55:46.769; correlated getCurrentTime replies 30.233333 at 10:55:46.770. |
| Final authenticated end report | PASS | At 10:55:48.331 HTTP 200, `{from:30.233333,to:30.233333,ended:true}`; server returned `{watchedSeconds:30,completed:true}` for exact lesson. Zero-length EOF marker adds no coverage. |
| Actual seek protection | PASS with limitation | On this same already-completed lesson only, replay then actual `seek forward 10 seconds` control twice. Reports closed pre-seek segments and restarted at zero-length 13.38627 and 24.103704 markers; **no segment spanning either seek gap**. Coverage remained `[0,30)`, 30 seconds. Already-full coverage cannot independently demonstrate incomplete-course percentage rejection; regression suite covers it. |
| No 403 | PASS | No HTTP 403 observed in the final real run; iframe/video loaded and played. No allowlist/security changes made by agent. |
| No console errors | FAIL | Two `net::ERR_NAME_NOT_RESOLVED` console errors. Read-only passive follow-up identified `edgezone-am.bunnyinfra.net` and `edgezone-kz.bunnyinfra.net`; Bunny metrics probes also aborted. Real player and progress remained functional. No application exception/hydration error in final signed-in run. |

Real segment response timestamps (UTC), all HTTP 200 and `watchedSeconds=30, completed=true`:

| Time | from → to | ended |
|---|---|---|
| 10:55:16.945 | 0 → 0 | false |
| 10:55:32.514 | 0 → 15.053432 | false |
| 10:55:47.375 | 15.053432 → 30.194147 | false |
| 10:55:47.795 | 30.194147 → 30.233333 | false |
| 10:55:48.331 | 30.233333 → 30.233333 | **true** |
| 10:55:52.814 | 0 → 0 | false |
| 10:55:56.380 | 0 → 3.386144 | false |
| 10:55:56.827 | 13.38627 → 13.38627 | false |
| 10:55:57.308 | 13.38627 → 14.103704 | false |
| 10:55:57.735 | 24.103704 → 24.103704 | false |
| 10:56:01.405 | 24.103704 → 28.080159 | false |

Because completion existed before this run, early responses correctly already returned `completed=true`; this is **not a newly completed lesson** and does not prove the first-ever incomplete→complete transition. No such additional lesson write was authorized. Watch telemetry is not proof of attention.

## Real student/admin UI and read-only RPCs

- Student My courses before and after rewatch: **1 of 5 lessons completed, 20% completed** for AI Marketing Strategy. Content Creation remains 0 of 2 / 0%; never opened its player.
- Learning outline: **1 of 5 lessons completed · 20%**, Audience Research **Completed**, position saved at EOF 0:30.
- Actual admin Courses & lessons → Strategy → Student progress: exact student row **1 of 5 completed · 20%**; last activity updated only for approved target.
- Actual admin drilldown: Audience Research **Completed · 100% watched**; Introduction remains **In progress · 45% watched** (74/162); other lessons Not started.
- Admin UI server calls returned HTTP 200. Additional genuine admin-session `lms_admin_course_progress` RPC HTTP 200: exact student `{completed:1,total:5,total_count:1,last_activity:'2026-11-22T10:56:01.566647+00:00'}`.
- Genuine admin-session `lms_admin_student_lesson_progress` RPC HTTP 200: target `{watched_seconds:30,position_seconds:28,completed_at:'2026-11-22T07:27:37.767047+00:00'}`.
- Genuine student-session calls to both read-only admin RPCs denied, HTTP 400 / `P0001`. No cross-account test writes.
- Student direct RLS reads: two own watch rows, two own cursor rows, two own enrollments; no other user's rows. Admin authorized reads: two watch rows, three cursor rows, four enrollments. Roles read only own rows for each caller.
- 390px and 1280px: student My courses/player and admin progress/drilldown screenshot evidence inspected; no horizontal overflow. Mobile drilldown displays all five statuses clearly. Screenshots remain under `/tmp/browser/lesson-progress-live/`; no credentials were included in captured screenshots.
- Known signed-out hard-navigation React #418 from previous report remains separate; no app code was changed, and this run does not claim to fix it. A preliminary testing-script `wait_for_function` null-element exception was a harness error, removed by using actual element handles; it is not a final app exception.

## Preservation readback

Counts before and after: **13 accounts, 3 admin roles, 4 enrollments, 3 legacy progress rows, 2 watch rows, 1 canonical completed, 0 legacy completed**.

| Scope | Before | After | Result |
|---|---|---|---|
| Other 11 Auth updated_at, exact owner `:`/`|` formula | `1b35f11a298d8d3b998721c7ff8b88ce` | same | PASS |
| All other watched rows, excluding exact approved pair | `7e744726e9d7c3469513f3a01cf36f1c` | same | PASS |
| All other legacy progress rows, excluding exact approved pair | `4fa6de2c9ec61229df4a8757d1ff22c3` | same | PASS |
| All enrollment rows | `39c56d16c358126633d1fc6ecf818e88` | same | PASS |
| All role rows | `b873910404e12991d3251e1ba92076a1` | same | PASS |
| All legacy rows | `ccdd9d8e1d779f338ddee4f6c67824e5` | `e7ca021cbedc7d30ee0cbf3fb3a4fc54` | EXPECTED: approved target cursor/time only |
| All watch rows, independent row_to_json empty-delimiter formula | `29171a0545148dffb3ceb70b9c45228b` | `61410074e7077ea292821a8124d32931` | EXPECTED: approved target report/time only |

Owner provided all-watch hash `a9fdf44e8b1ace668f6456d81de9a01d` did not match our explicit row_to_json empty-delimiter formula **before password resets/playback**. No claimed match: the supplied all-watch hash has no specified formula; independent baseline plus exact other-row preservation is the comparison used. The supplied other-11 and legacy baselines matched exactly.

Target canonical `watched={[0,30)}`, `watched_seconds=30`, original `completed_at=2026-11-22 07:27:37.767047+00` **unchanged**. `last_report_at`/`updated_at` advanced to 10:56:01.217456 from real playback. No additional completion and no backfill.

Target legacy cursor reached 30 at real EOF; subsequent approved same-lesson seek/replay/pause left saved position **28** at 10:56:01.566647. `completed=false`, `manual_completed=null` remain unchanged. This saved-position update is authorized natural playback, not completion mutation. Other lesson records are fingerprint-identical.

Notifications were dismissed only without marking read. Admin lesson poster/cover read requests are classified separately from playback authorization; generic body matching in preliminary network output mislabeled these read-only calls as playback. No other lesson player was started and no other progress-write request was issued.

## Regression/build and remaining limits

- **470 tests passed / 1 intentional skipped**, 79 files passed / 1 skipped; fresh full Vitest run 10:56:23 UTC.
- Managed hosted preview build for HEAD `2cafc9f11aacac4492398aa4476a84fb22392aed`: **succeeded, in sync**. Local latest observability entry **build OK**. No manual build/typecheck and no deployment.
- Final successful browser run: **26/26 concrete checks PASS**; zero 403, zero app page exceptions; DNS-console caveat explicitly FAIL above.
- Longer videos, new incomplete→complete live transition, revoked access cutoff, cross-device playback, and physical phone behavior were not tested; scope permitted only the existing completed 30-second lesson.
- No further approval is needed to explain these results. Any frontend fix/republication, provider setting change, extra lesson writes or account cleanup requires separate owner approval.