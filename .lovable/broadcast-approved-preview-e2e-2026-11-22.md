# Approved broadcast preview remediation and real QA

## Scope / preservation
Executed 2026-11-21 23:59 through 2026-11-22 00:11 UTC against localhost preview and the existing shared pre-launch test backend. No frontend publication, paid resource, provider change, migration, deletion, existing password reset, existing role edit, payment/course/enrollment/progress change, or email/SMS.

## Fixes
- `announcementSchema.expires_at` now uses Zod ISO datetime validation with `offset: true`. Accepts Z, +00:00, positive and negative offsets; rejects invalid calendar/time/offset values and timezone-less/ambiguous input. Nine concrete expiry regressions pass.
- Genuine admin login then exposed a second popup bug: the outgoing keyed `/auth` subtree could claim a login after the browser pathname changed but before its tree was replaced. Eligibility now follows the mounted subtree's route identity. Popup display is committed within an active, guarded Web Lock claim, so cancelled effects cannot consume an unseen popup. Two new regressions exercise cancellation and outgoing-auth-tree behavior.
- Root keyed auth boundary, auth providers, RLS, 0018 and 30-second playback/security finding unchanged.

## Identities / safe writes
- Two existing disposable students reused as records; no duplicate students created:
  - A `c24dc9d4-50e2-4295-8d32-a92331677619`
  - B `d9705f15-3514-48af-935d-afeb0399fed2`
- Their temporary credentials from the previous turn were erased by sandbox reset. No injected student session is available. No password reads, resets or impersonated/minted student sessions used. Fresh A/B E2E therefore BLOCKED.
- Created exactly one confirmed disposable QA admin through official Admin Auth create-user API (HTTP 200), reserved random `example.invalid` mailbox, generated strong password stored only under protected `/tmp/browser/broadcast-approved/admin_credentials.json` (0600). No email sent.
- Admin ID `e672b652-4b55-4e64-9385-b1e673b18cc1`. Owner-approved narrowly scoped privileged insert added only this new user's admin role; existing two admin roles unchanged. Actual browser signInWithPassword returned HTTP 200 and real JWT sessions.

## REAL BROWSER E2E — completed
Performed using the new QA admin in normal preview UI, including its student/dashboard workspace with zero enrollments. Second browser session is the SAME QA admin, NOT student B; do not describe same-account checks as multi-account receipt isolation.
- Initial explicit login loads existing `Drinks` notice with database +00:00 expiry and shows latest popup.
- Admin `/admin/announcements` compose → Preview → Publish Broadcast created exactly ONE labeled QA row:
  - ID `f9ef8acb-e4c5-4643-b939-749ca2821aed`
  - Title `[E2E TEST] Academy Broadcast Verification — 2026-11-22`
  - Clearly QA-only body, no customer/payment/course action.
- A second already-active real QA-admin browser session's unread badge changed to 2 within 10 seconds without reload or bell click, before 60-second polling. Opening bell showed QA notice. This exercises realtime refresh for this admin identity, NOT student-specific realtime authorization.
- New broadcast did not open an unsolicited mid-session popup.
- Logout → normal fresh password login showed the latest QA notice; actual Mark read & close saved its receipt.
- Another logout/login showed the same latest QA notice even though read.
- Popup itself fits 320/390/768/1280; 390/768/1280 page has no overflow. At 320 the unrelated dashboard's existing Redeem/Admin workspace button group overflows behind the popup; popup fits, but full-page mobile QA is PARTIAL. No unrelated dashboard change made.
- Reload and real existing-client `auth.refreshSession()` did not reopen dismissed popup.
- Two same-context tabs showed exactly one popup after a separate explicit password login.
- Admin UI Unpublish on QA row hid it from actual bell/feed.
- Reused SAME QA row (no duplicate insert), set real imminent expiry, republished it via UI to exercise expiry, and waited for actual elapsed time. Notice disappeared without page reload.
- Archived same expired QA row through actual admin confirmation UI. It remains retained; authenticated feed excludes it.
- Actual admin history at 320/390/768/1280 has no horizontal overflow. Final archive/history run captured zero console/page errors and 19 server-function responses, all HTTP 200.
- Browser screenshots inspected: before publish, published admin list, realtime notice, read re-login popup at four widths, expiry hidden, archived history at four widths.

## REAL STUDENT / API INTEGRATION — blocked or prior evidence only
- Fresh A/B bell, separate-account read isolation, re-login, student CREATE/UPDATE denial and student realtime after these fixes NOT RUN: missing original ephemeral credentials, no authorized reset.
- Previous-turn integration remains historical evidence only: A own receipt 201, B receipt read empty/forge 403, student announcement insert 403. No fresh student UPDATE denial claim.
- Own QA-admin authenticated feed checked archived notice absence; this does not establish student RLS.
- No mocks accepted as E2E.

## Tests / build
- Full Vitest suite: 67 files passed, 1 intentionally skipped; 420 tests passed, 1 skipped. Includes 11 new regressions. These are separate unit/isolated PostgreSQL/mock UI evidence, not a substitute for blocked students.
- Latest observed preview build: build OK at 2026-11-22T00:02:44Z after source fixes. Earlier transient missing-IIFE syntax error was corrected before the successful build; no outstanding build error.
- Head metadata on root/content route sources retained; no SEO edits.

## Final read-only database verification
| Item | This-turn baseline | Final |
|---|---:|---:|
| Accounts | 12 | 13 |
| Original accounts excluding all QA | 10 | 10 |
| Admin roles | 2 | 3 (new QA only) |
| Original admin roles | 2 | 2 |
| Enrollments | 4 | 4 |
| Announcements | 1 | 2 |
| Receipts | 1 | 2 |
| Legacy progress | 1 | 1 |
| Watch stats | 0 | 0 |
| Latest migration ID | 19 / 0018 | 19 / 0018 |

New QA receipt composite key: user `e672b652-4b55-4e64-9385-b1e673b18cc1`, announcement `f9ef8acb-e4c5-4643-b939-749ca2821aed`.
Prior receipt unchanged: user A `c24dc9d4-50e2-4295-8d32-a92331677619`, existing notice `03034da0-94a7-4f08-a7e5-4b95f1e6da40`.
New QA notice final state: archived; expires_at `2026-11-22T00:09:00+00:00`. Existing original notice unchanged.

## Remaining authorization
- To finish genuine A/B E2E: separately authorize resetting passwords ONLY for the two named disposable QA student IDs, or supply an approved secure sign-in mechanism. Do not request passwords in chat or duplicate students.
- Cleanup needs separate explicit approval for QA rows/accounts; none deleted. QA admin credential file is temporary and can be lost on another sandbox reset; never commit it.
- Publish the corrected frontend only on separate explicit owner instruction. The publicly accessible pre-launch site still runs its previous frontend and therefore still has the date/popup bugs until published.