# Grant Access by Email: genuine signed-in Student leg (QA Student A)

Executed 2026-12-04 ~05:00–05:10 UTC against the localhost preview at source commit `ea16ace` and the existing shared pre-launch backend. Real browser, normal email+password form, real JWT. No minted/injected/mocked session, no impersonation, no application code change, no publication.

## Preflight (read-only)

- Account `c24dc9d4-50e2-4295-8d32-a92331677619`, `broadcast-qa-a-ac843ae84089@example.invalid`: email confirmed, exactly one role `student`, not team staff, not Super Admin.
- Grant `bc1ec549-1795-4c10-b5a9-8ef921294089`: `free`, `activated`, granted and resolved by pinned owner `8dffb780-…`, linked to enrollment `cd6b1c68-634e-4907-88ea-fb3a3ca419a9`.
- Enrollment `cd6b1c68-…`: course `11d019f1-…` (AI Marketing Strategy), starts `2026-12-04T04:49:06.612251Z`, expires `2027-01-03T04:49:06.612251Z` (exactly 30 days), not revoked, no source code.
- Totals: 14 accounts, 5 enrollments, 1 grant.

## Authorized password update

- Official server-side `auth.admin.getUserById` identity recheck (exact ID, email, confirmed) then `auth.admin.updateUserById(id, { password })` executed exactly once for this single ID: HTTP 200. The script refuses a second run.
- Cryptographically random temporary password held only in a mode-0600 file inside a mode-0700 temporary directory. It may disappear when the sandbox resets. No password, token or key appears in source, logs, screenshots, this report or chat.
- No other account was read through the Admin API or written.

## Genuine browser results

| Check | Result | Evidence |
|---|---|---|
| Sign-in via normal preview form | PASS | Password grant HTTP 200; JWT user ID equals QA A; lands on `/dashboard`. |
| Signed-in identity | PASS | Browser session subject equals QA A; greeting shows "Disposable Broadcast QA Student A". |
| Dashboard | PASS | Active courses 1; AI Marketing Strategy, ACTIVE ACCESS, 0 of 5 lessons, "Access until 1/3/2027". 1280 and 390, no overflow. |
| My Courses | PASS | Same single course and expiry. 1280 and 390, no overflow. |
| Learning page entitlement | PASS | `/learn/ai-marketing-strategy` shows "Access until 1/3/2027", five lessons, player frame issued. |
| Negative entitlement | PASS | `/learn/ai-content-creation` (no access) shows "Course access is not active", no player frame. |
| No admin grant controls | PASS | Student menu only: Overview, My courses, Payments, Redeem code. `/admin`, `/admin/students`, `/admin/team` each show "Access unavailable". |
| No other student's data | PASS | Caller-authenticated reads with the browser's own session return only own enrollment, own profile, own role; 0 grant rows, 0 orders, 0 audit rows, 0 team rows. |
| Reload | PASS | Same enrollment ID, start and expiry. |
| Real sign-out and second sign-in | PASS | Sign out clears the stored session, `/dashboard` redirects to `/auth`; second password grant HTTP 200, same identity, same enrollment ID/start/expiry. |
| Browser page errors | PASS | None. |
| Video playback / progress | NOT EXERCISED (by instruction) | Requests to the video provider were blocked in the test browser (2 blocked); QA A has 0 watch rows and 0 progress rows afterwards. Entitlement is shown by the issued player frame, not by playing video. |

Observation only, not changed: the public course page `/courses/ai-marketing-strategy` still shows "Continue to payment" and the price to a student who already has active access.

## Preservation (same read-only query before and after)

| Item | Before | After |
|---|---|---|
| Accounts / enrollments / grants | 14 / 5 / 1 | 14 / 5 / 1 |
| QA A grant row | activated, `updated_at` 04:49:06.612251Z | identical |
| QA A enrollment row | `cd6b1c68-…`, expires 2027-01-03T04:49:06.612251Z | identical (no duplicate, no expiry reset) |
| Other enrollments fingerprint | `a427c84a4ea64a5d5396bd4417dd9c4a` | same |
| Roles fingerprint | `dbf9846d2565ba9d8892a00ef12634c0` | same |
| Team staff fingerprint / grants / Super Admins | `1bcce1f5…` / 0 / 2 | same |
| Watch stats fingerprint | `8886df5fb7bc08aa3a44c752518b3e4b` | same |
| Legacy progress fingerprint | `05b0132447293d8512bdb9e32a7e7ea2` | same |
| Orders fingerprint | `80a63100962b8be2f5031299e3d88eca` | same |
| Redeem codes fingerprint | `046ede90a8ffb1a279b9514f42cbf82f` | same |
| Other 13 accounts: credential + update-time fingerprint | `0030aa605444b58dbc925dc707b34a2a` | same |

The other-enrollments fingerprint uses this report's own formula (whole rows ordered by ID), so it is not comparable with the value `c03390750949918e72b5fd7b1215f20a` quoted in the request; that value was not re-derived.

## Limits

- Preview only; the published site was not tested or updated.
- Video playback and progress saving were deliberately not exercised.
- Announcement receipt and audit totals (11 and 105 after) had no before value captured, so they are not certified unchanged.
- The pending-grant path (grant to an unregistered email, then signup, verification and first-entry activation) is still covered only by isolated tests.
- QA grant and enrollment were left in place; no cleanup.
