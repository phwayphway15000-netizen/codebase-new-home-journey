# Targeted QA-admin reset and student realtime E2E: stopped at preflight

## Scope and decision

Owner approved resetting only QA admin `e672b652-4b55-4e64-9385-b1e673b18cc1`, once, and using retained A/B passwords for real preview realtime E2E. Owner explicitly required checking student password availability before Auth mutations and stopping if credentials were missing. At 2026-11-22 00:40–00:41 UTC the previous sandbox's `/tmp/browser/student-approved/student_credentials.json` was absent; `/tmp/browser` was empty. **Stopped before the QA-admin reset or any other write.** No password recovery, duplicate accounts, session minting, impersonation or mock substitute attempted.

## Read-only preflight

| Check | Result | Evidence |
|---|---|---|
| Correct fixed preview source | PASS, SOURCE ONLY | Repository HEAD `c319dc3`; ISO expiry `datetime({ offset: true })`, mounted-route popup gate and guarded popup claim remain present. No new browser render/build test claimed. |
| Exact existing QA admin | PASS | Confirmed account ID `e672b652-4b55-4e64-9385-b1e673b18cc1`; roles student + admin. |
| Existing student A | PASS | `c24dc9d4-50e2-4295-8d32-a92331677619`; student role only, zero enrollments. |
| Existing student B | PASS | `d9705f15-3514-48af-935d-afeb0399fed2`; student role only, zero enrollments. |
| Retained A/B password availability | BLOCKED | Protected temporary credential file absent after sandbox reset. No A/B reset authorized this turn. |
| Nonsecret preflight auth snapshot | PASS | Read-only ID/updated_at/last_sign_in_at/confirmation snapshot for all 12 users excluding QA admin captured by query, no password/token columns read. |
| QA-admin reset exactly once | BLOCKED / NOT EXECUTED | Required student-credential precondition failed; no Admin Auth updates issued, including QA admin. |
| Genuine QA-admin password login / JWT | BLOCKED / NOT RUN | No reset or retained admin password used. |
| A/B real independent password sessions | BLOCKED / NOT RUN | Existing passwords unavailable; no resets or impersonation. |
| QA notice republish through admin UI | BLOCKED / NOT RUN | No signed-in test flow; existing archived notice untouched. |
| Student realtime event, unread/content changes, no unsolicited modal | BLOCKED / NOT RUN | No authenticated browser clients or announcement event this turn. |
| Read isolation, own receipts, student INSERT/UPDATE/forge denials | BLOCKED / NOT RUN | Previous report contains historical real A/B results; not represented as fresh checks. |
| Explicit relogin popup and reload/token/routes/two-tab suppression | BLOCKED / NOT RUN | Historical passing A/B evidence not repeated. |
| 320/390/768/1280, console errors and overflow | BLOCKED / NOT RUN | No fresh browser QA or speculative UI fix. |
| Unpublish/archive QA notice after testing | NOT NEEDED | No republish; QA notice remained archived and expired. No deletion. |

## Database state

Two read-only checks agree: **13 users, 3 admin roles, 4 enrollments, 2 announcements, 3 receipts**. No writes occurred.

- Drinks `03034da0-94a7-4f08-a7e5-4b95f1e6da40`: published, expiry `2026-11-25T23:29:00+00:00`, updated `2026-11-21T23:30:11.171653+00:00`; untouched.
- QA notice `f9ef8acb-e4c5-4643-b939-749ca2821aed`: archived, expiry `2026-11-22T00:09:00+00:00`, updated `2026-11-22T00:11:00.31512+00:00`; untouched.
- Owner supplied timestamp fingerprint excluding QA admin: `db33d5b3489218c949bda35737827810`. Exact serialization/query was not supplied, so no matching comparison is claimed.
- This turn defines its explicit nonsecret timestamp fingerprint as `md5(string_agg(id::text || ':' || updated_at::text, ',' ORDER BY id))`, excluding QA admin: `ff5c7aa73cd84498253d4359454305f7`. This differs in definition from an unspecified owner fingerprint; that alone does not establish account changes.
- Original account `1c38c344-01c3-41fd-9a6b-ec936f631cb5` still has the previously reported `updated_at=2026-11-22T00:29:24.167555+00:00`. No investigation or remediation writes were made.

## Deliverables and remaining permission

Only this nonsecret report and roadmap changed; committed without credentials. No application changes, tests, frontend publication/deployment, emails, paid resources, account creation, role alteration, password update, announcement mutation or cleanup.

To resume the genuinely blocked two-student realtime test, separate fresh approval is needed for resetting the exact existing A/B disposable student passwords, or an approved secure sign-in mechanism available in the execution context. Do not request passwords in chat. The already-approved QA-admin reset does not need renewed approval; it was not executed because the prerequisite failed.