# Grant Access follow-up: course page for students who already have access

2026-12-04, ~05:07–05:20 UTC. Preview only; nothing published, no migration, no configuration change.

## Defect fixed

A signed-in student with active access saw the course price and "Continue to payment" on the public course page.

- New caller-scoped server function returns only the signed-in visitor's own state for one course (`active`, `expired`, `revoked`, `none`) and an end date. It starts any pending email grant first (idempotent, same rule as the dashboard), reads only the caller's own record and decides with the server clock.
- Course page panel: active → "Your access · Active · Access until <date>", "Continue learning" (opens the learning page) and "My courses"; no price, payment or redeem action.
- No access → unchanged price, "Continue to payment" / "Payment not open" and redeem action. Expired or revoked → same purchase actions plus a plain notice. Signed-out → unchanged.
- While the check is in flight neither payment nor learning is offered; if the check fails the purchase actions stay with a pointer to My courses, never "Continue learning".
- Result is keyed by account and course and never cached, on top of the existing account cache isolation. Server-rendered public content is unchanged (the check runs only in the browser after sign-in is known).
- Payment submission rules were not changed.

## Grant implementation audit

Reviewed grant, edit, cancel and activation database functions, the route/menu permission rule and history list: permission checked in server function and database function, actor taken from the session, per-email and per-account-course locks, existing same-course record returned as a conflict without change, activation idempotent. No reproducible defect found; no change made.

## Files

- `src/lib/course-access.ts`, `src/lib/course-access.functions.ts`, `src/components/academy/CourseAccessPanel.tsx` (new)
- `src/routes/courses_.$slug.tsx` (uses the panel)
- `src/lib/course-access.test.ts`, `src/components/academy/CourseAccessPanel.test.tsx` (new, 21 tests)
- `src/lib/AGENTS.md`

## Tests

- Full suite: 632 passed, 1 skipped (95 files). Build OK.
- New tests cover active, no access, expired, revoked, check pending, check failed, signed-out (which includes an unverified pending-grant holder), payment not open, per-account cache key, own-record-only read, activation failure tolerance and error sanitising.
- Isolated database grant tests are part of the suite and unchanged; no database function changed.

## QA Student A credential

The temporary password from the earlier run was gone (temporary folder wiped). After confirming that, the official server-side admin call was run once for `c24dc9d4-…` only (identity rechecked first, HTTP 200). Password kept only in a 0600 file in a 0700 temporary folder.

## Signed-in preview regression (real password sign-in, real JWT = QA A)

| Check | Result |
|---|---|
| Signed-out course page: price + "Sign in to enroll" | PASS |
| Enrolled course (1280 and 390): "Continue learning", "Access until 1/3/2027", no price/payment/redeem, no overflow | PASS |
| "Continue learning" opens the learning page with access and a player frame | PASS |
| Course without access: purchase actions kept, no "Continue learning" | PASS |
| Learning page for course without access: denied, no player | PASS |
| Reload | PASS |
| Sign out, then course page: public price/sign-in again, session cleared | PASS |
| Second sign-in: same result, same enrollment ID/start/expiry | PASS |
| Page errors | none |

## Real lesson playback (QA A)

- Preview: BLOCKED by design. The video provider answers 403 to the preview address; only the live domain is allowed. Not worked around.
- Live site (existing published build, which does not contain this fix): the licensed player and video segments loaded with HTTP 200 and "Introduction to AI Marketing" played for about 12 seconds, then paused.
- Recorded: one watch row for QA A, 12 unique seconds, not completed. Student pages afterwards: lesson "In progress", course 0 of 5, 0%.
- Observation, not investigated: no resume-position row was written for that short play, so the card shows "Saved position 0:00".
- Admin progress screen: BLOCKED, no admin session available (no admin credential was reset or used). Database evidence only.

## Pending-grant signup/OTP E2E

BLOCKED: no controlled, readable QA mailbox exists. Covered by isolated tests only.

## Records before / after

| Item | Before | After |
|---|---|---|
| Accounts / enrollments / grants | 14 / 5 / 1 | 14 / 5 / 1 |
| QA A grant and enrollment rows | activated; `cd6b1c68-…`, expires 2027-01-03T04:49:06.612251Z | identical |
| Other enrollments | `a427c84a4ea64a5d5396bd4417dd9c4a` | same |
| Roles / team staff / staff grants / Super Admins | `dbf9846d…` / `1bcce1f5…` / 0 / 2 | same |
| Other students' watch stats / progress | `8886df5f…` / `05b01324…` | same |
| QA A watch rows / progress rows | 0 / 0 | 1 / 0 (from the playback above) |
| Orders / redeem codes | `80a63100…` / `046ede90…` | same |
| Other accounts' credentials | `778378e7…` | same |
| Courses / lessons | `2f2feee2…` / `1813103f…` | same |
| Announcement receipts / audit entries | 11 / 105 | 11 / 105 |
