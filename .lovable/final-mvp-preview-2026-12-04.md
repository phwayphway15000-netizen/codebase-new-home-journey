# Final MVP pass (client document) — preview result, 2026-12-04

Preview only. Not published. Source document `LMS Ko David.pdf` was NOT available in the workspace; items were implemented from the owner's written summary. Exact Myanmar guidance wording and Messenger/Viber contact details could not be taken from it.

## Student
| Item | State | Evidence |
|---|---|---|
| Payments / Redeem hidden everywhere in student UI (routes and server code kept) | Done | Browser as QA A at 390 and 1280: no such text or link; course page tests |
| Menu = My Courses + All Courses, full labels on mobile | Done | Browser at 390 and 1280 |
| Browse / Back → /courses | Done | All Courses opens /courses; sign-in "Back to courses" → /courses |
| Sign-up requires Viber/phone, saved on profile | Done in code + database | Unit test; browser shows required/invalid messages; no real account created, so the stored value was not observed |
| Existing users unaffected | Done | Column optional; 14 profiles, 0 with phone, none changed |
| No-course dashboard: no 0/0/0, no Continue, Myanmar guidance + contacts above priced courses | Done, wording provisional | Component test only (QA A has a course) |
| With courses: cards + exactly one Continue | Done | Browser: one "Continue learning" at 390 and 1280 |
| Course cards show price + access days (home, catalog) | Done | Browser: "75,000 MMK · 30 days access" |
| Mobile course page: price + enrollment contact directly under title | Done | Browser at 390: positions title 301 < panel 487 < image 905 |
| Active access: Continue learning, no payment CTA | Done | Browser as QA A |
| Dynamic document title | Done | Browser: "AI Marketing Strategy | Collin AI Marketing Academy" |
| /how-it-works rewritten (Page/Viber → email → sign in) | Done | Browser; homepage steps, FAQ, terms and picture guide updated too |

## Admin (isolated tests at the time of writing; owner browser evidence for Overview and Settings was added later — see "Owner browser evidence" below)
| Item | State |
|---|---|
| Four menu items: Overview, Students & Access, Courses & Lessons, Settings; all visible on mobile; sign out in top bar | Done |
| Progress moved into student profile with % | Done (per course, needs existing progress permission) |
| Progress/loading box removed from Courses | Done (the per-course Student progress block) |
| Settings hub: Homepage, Team (Super Admin), Reports, System (Super Admin) | Done |
| Payments, Redeem codes, Announcements hidden from menu, pages kept | Done |
| Overview Grant quick action | Already present, kept |
| Students & Access: search name/email/phone; All Students / Pending Grants tabs; edit/cancel; extend/revoke | Done |

Permission notes: Settings opens for Super Admins and for staff with Homepage or Reports permission; such staff see only their section. Reports still follows the existing Reports permission rather than becoming Super Admin only, to avoid changing the live permission model. Team and System remain Super Admin only.

## Database
One additive change: optional phone on profiles (format-checked), filled by the account-creation step from sign-up data. No existing row changed.

## Tests
650 passed, 1 skipped; build OK.

## Made up / waiting on client
- Myanmar no-course guidance: my own wording as default; owner text can be published in Settings.
- Messenger / Viber contacts: none configured, so the support email button shows instead. Enter them in Settings → System.

## Corrections after the client PDF was read by the owner (2026-12-04)

The owner read the 6-page `LMS Ko David.pdf` directly and supplied the corrections below; this section supersedes any earlier statement that the document's wording was unavailable.

- Reports & audit is Super Admin only: `/admin/reports` route gate, Settings card, Overview "Recent activity", the admin aggregate read and the `audit_events` read rule (managed migration `0026_audit_reports_super_admin_only`, policy now requires `security.manage`). Earlier rule is recorded in the policy comment for rollback.
- The `reports.view` staff permission is still defined; no grants were removed (staff grant rows unchanged).
- No-course guidance now uses the client's exact Burmese sentence, shown above the course cards.
- Student menu labels: "My courses" and "All courses"; Sign out stays outside those two items.
- Messenger / Viber links: still not supplied; enrollment falls back to the support email until the owner saves real links in Settings.

Checks: 655 tests passed, 1 skipped; build OK. New tests cover staff vs Super Admin on the direct `/admin/reports` address and on the audit read. Browser (QA Student A, 390 and 1280): student denied on `/admin/reports`, direct audit read with a student session returned zero rows, no Payments/Redeem buttons, active course shows Continue learning, no-access course shows contact. No admin session was available at that time, so Super Admin and staff screens were not browser-reviewed then (the owner later reviewed Overview and Settings; see "Owner browser evidence" below). Not published. Accounts, orders, codes, enrollments and grants unchanged.

## Admin menu and Settings permission check (follow-up, same day)

Base commit `13d8759`. Preview only; nothing published; no account, password, grant, enrollment, progress or payment record changed.

Added `src/components/academy/AdminNavigation.test.tsx` (17 rendered tests, mocked access results — not a genuine signed-in session):

- Super Admin: desktop and phone menus list exactly Overview, Students & Access, Courses & Lessons, Settings, in order, with the expected addresses.
- Staff `enrollments.manage` only: Students & Access only. Staff `cms.manage` only: Settings only. Staff `reports.view` only: no items. Student: no admin items; own menu is My courses / All courses.
- Sign out is outside the phone-hidden desktop menu and present for every identity, including those with an empty menu.
- Payments, Codes, Announcements, Progress, Team, Homepage and Reports never appear as primary items; no items render while access is unknown.
- Settings cards: Super Admin gets Homepage, Team, Reports & audit plus System and audit history; `cms.manage` staff get Homepage only; `reports.view` / `enrollments.manage` staff get no cards, no System form and no audit rows even when rows are supplied.
- Direct `/admin/reports`: opens for Super Admin; "Access unavailable" for `reports.view`, `cms.manage`, `enrollments.manage`, a broad staff mix and a student. `reports.view` staff and students open no admin page.
- Overview "Recent activity" renders for Super Admin only.

Fix in scope: the Settings subtitle no longer mentions team/reports to staff who cannot open them ("Sections you can manage.").

Read-only live check: the only `audit_events` policy is SELECT for `lms_has_permission('security.manage')`. The `reports.view` permission and all grants are retained.

Results: 672 tests passed, 1 skipped (99 files + 1 skipped); type check clean; production build OK.

At the time of this check no signed-in admin browser session was available. Superseded in part: the owner later reviewed Overview and Settings in a browser as a Super Admin (see "Owner browser evidence" below). Staff screens, Students & Access and phone widths remain test-only. This is not E2E.

### Sweep of every place the rule applies (read or run this turn)

Rule: only what the signed-in person may open is offered, and audit records reach Super Admins only.

| Place | Result |
| --- | --- |
| Desktop + phone admin menu (`Workspace`) | Follows; tested per identity |
| Settings cards, System form, Audit history (`AdminSettings`) | Follows; tested |
| `/admin/reports` page guard (`admin.tsx` + `PermissionGate`) | Follows; tested |
| Overview "Recent activity" | Follows; tested |
| Aggregate admin read (`getAdmin`): audit, settings, devices | Read: `security.manage` only |
| Live `audit_events` read rule | Queried: `security.manage` only |
| Team history (`team-access.functions`, live `team_access_audit` rule) | Read/queried: `staff.manage` / Super Admin only |
| Refused admin address | **Fixed**: was a bare message with no menu or Sign out; now keeps the person's own permitted menu (student menu for students) and Sign out |
| Overview "To do today" links | **Fixed**: items now appear only when the person may open the linked page |
| Student dashboard "Admin workspace" button | Goes to Overview; staff without Overview now land on the refusal screen with their menu (see fix above) |

Final results after these fixes: 675 tests passed, 1 skipped; type check clean; build OK. Admin browser review was blocked when this was written; it is now partly covered by the owner's review of Overview and Settings below. Not E2E.

## Owner browser evidence (Overview and Settings only)

Recorded at commit `b96ecaf`, as reported by the owner. The owner signed into the current preview through the normal email and password form as `thawzinaung107@gmail.com` (pinned Super Admin). No mutations were performed.

Directly observed on `/admin` (desktop):

- Exactly four navigation links: Overview, Students & Access, Courses & Lessons, Settings.
- Sign out visible.
- Grant access button and Recent activity visible to the owner.

Directly observed on `/admin/settings` (desktop):

- Cards: Homepage, Team (Super Admin only), Reports & audit (Super Admin only).
- System, Audit history and the setting editor visible.

Limits of this evidence:

- It covers the Super Admin view of Overview and Settings on desktop only.
- Students & Access was **not** browser-reviewed: the attempt to open it was rejected by an automatic safety review because it could expose private student records.
- Staff identities (`enrollments.manage` only, `cms.manage` only, `reports.view` only) remain covered by rendered tests only, not a browser.
- Phone-width admin screens remain covered by rendered tests only.
- Courses & Lessons, Team, Reports & audit and the refused-address screen were not part of this review.
- This is not full E2E.

Documentation-only update: no app code, database, account, permission or publication change.


## Eight client MVP fixes — 2026-12-05 (preview only, not published)
Continues from `1729d55`. No database, configuration, permission, account or record change; no private records were read. Old features are hidden through `src/lib/mvp.ts` (`legacyPayments`, `overviewActivity`), not deleted.

1. Overview shows only Students and Published courses (two-column on phone and desktop). Pending payments and Approved revenue are hidden.
2. "Grant access by email" is the first section under the Overview heading, before the figures, for `enrollments.manage` and Super Admins only, with an "Open Students & Access" link.
3. Recent activity is no longer on Overview for anyone. Reports & audit stays under Settings → System for Super Admins.
4. "To do today" never lists receipt or code tasks, whatever data or rights exist; access-ending and ready-lesson tasks and the empty state remain.
5. All Students shows "Progress: N% · X of Y lessons" per student (phone included) for `progress.view`. Completed / eligible lessons are summed across the student's courses and rounded down, as in the profile. States: No course yet, Loading progress…, Progress unavailable (with Try again), No lessons yet, and a true 0%. One list-wide request pages the existing per-course report (100 per page, caps 50 courses / 20 pages); the server requires `progress.view` plus `students.view` or `enrollments.manage`. No schema change.
6. The admin student profile no longer has Payments or Redeem codes sections or their empty headings. Course access, progress, extend/revoke and Grant history are unchanged.
7. Settings is split into General (contacts, guidance, support, public content), Homepage, Team and System. General, Team and System need Super Admin as before; homepage staff see only Homepage. Audit rows are no longer repeated in Settings. Saving and publishing are unchanged.
8. The System checklist now covers enrollment contacts, course price/access days, lesson playback protection and manual checks (email grant, verified sign-up, phone playback) that are always "not confirmed". Payment readiness, receiving instructions and their warnings are hidden.

Checks: 712 tests passed, 1 skipped (102 files); typecheck clean; build OK. New/updated tests: `AdminOverviewMvp.test.tsx`, `AdminNavigation.test.tsx`, `AdminStudentsPage.test.tsx`, `student-progress-summary.test.ts`, `admin-todo.test.ts`, `launch-readiness.test.ts`.

Not tested: no signed-in admin or staff browser session was available, so these screens were checked with rendered tests on made-up data only, not in a browser at phone or desktop width; the new progress request was not run against the live report; saving a General setting was not exercised.

## How it works redesign (2026-12-05, unpublished preview)
- Homepage section, its hero entry button and /how-it-works now share one Burmese three-step guide ("သင်တန်း ဘယ်လိုအပ်ရမလဲ") with the same-email note. The English 4-step guide and the always-open picture guides were removed; help for account setup, watching a course and password reset is collapsed and opens from /how-it-works#guide-account, #guide-payment and #guide-password.
- Full page actions: course list, Messenger, Viber (published settings, support email only when neither is published or settings fail to load), sign in / create account, or My courses when signed in.
- Browser evidence (signed out, local preview, 360/390/1280 px): steps, note, contact hrefs (https://m.me/collin.consulting.mm, viber://chat?number=%2B959784746749, not launched), links, closed help, hash-change and direct-hash opening, link from the sign-in page, no horizontal overflow or clipped text, all targets at least 44 px.
- Not checked: signed-in view in a browser (covered by a unit test only), the optional guide video (no published video), real phones, and launching Messenger/Viber. The outdated sign-up screenshot was dropped from help rather than recaptured. No data, settings, permissions or deployment changed.
