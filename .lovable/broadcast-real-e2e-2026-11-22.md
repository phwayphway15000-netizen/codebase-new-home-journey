# Owner-authorized shared test-site broadcast checks

Executed 2026-11-21 23:37–23:49 UTC; requested title/date remains 2026-11-22. Owner confirmed every existing account is a test account and shared-backend QA writes are authorized.

## Genuine browser results (no request mocking or injected sessions)
- Published `https://lms.aitoolsbydavid.space` already includes notifications. No publication requested or performed.
- Created exactly two disposable, confirmed student identities through Admin Auth `POST /auth/v1/admin/users`, each HTTP 200; random password only in private temporary sandbox files, never in source/report/chat. Addresses use reserved `example.invalid`, with no delivery to third parties and no signup email. No administrator was created or granted privileges.
- Both students signed in through the actual email/password form on the published site; password token endpoint HTTP 200 and real JWT sessions. Both have zero enrollments.
- Both reached dashboard and could open notification bell.
- FAIL: actual announcement content could not load; settled UI says “Notifications could not be loaded.” Reproduced published and localhost preview.
- FAIL: latest popup absent after initial and separate explicit password logins. Read-and-relogin UI path therefore blocked, not passed.
- Notification feed server-function HTTP 200 contains the existing announcement, but the client rejects it. Evidence-supported cause: `announcementSchema.expires_at` uses `z.string().datetime()` without offset acceptance; database value `2026-11-25T23:29:00+00:00` fails with “Invalid ISO datetime.” No app code was changed during testing.
- Real refreshSession succeeded without popup, and reload showed no popup; these observations do NOT establish popup suppression correctness because the feed is already broken.
- Two-tab login produced no popup, not the required exactly-one popup: FAIL, not a deduplication PASS.
- At 320/390/768/1280: real dialog fits without horizontal page overflow, but notice content fails at every width. Screenshots of final error, not transient loading, captured.
- Student direct announcement insert HTTP 403; no record inserted. Student admin page exposes no Compose control. Did not claim authenticated admin server-function denial solely from the page guard.
- Captured page errors: zero in main real browser run. HTTP 200 is not treated as feature success.

## Real authenticated API integration (not UI E2E)
- Both caller-owned feeds HTTP 200: initially A unread 1, B unread 1.
- A inserted its own receipt via real JWT API: HTTP 201. Readback A unread 0, B unread 1.
- B querying A receipts: HTTP 200, empty array.
- B attempting A receipt insert: HTTP 403.
- UI Mark read blocked by feed validation; API integration results do not substitute for that UI path.

## Retained IDs — cleanup requires explicit approval
- Student A: `c24dc9d4-50e2-4295-8d32-a92331677619`.
- Student B: `d9705f15-3514-48af-935d-afeb0399fed2`.
- Existing announcement (not created/edited by this run): `03034da0-94a7-4f08-a7e5-4b95f1e6da40`, title `Drinks`, published, expiry 2026-11-25 23:29 UTC.
- New receipt composite key: user `c24dc9d4-50e2-4295-8d32-a92331677619`, announcement `03034da0-94a7-4f08-a7e5-4b95f1e6da40`.
- Requested `[E2E TEST] Academy Broadcast Verification — 2026-11-22` was NOT published or created. No existing notice changed.

## Counts and preserved state
| Item | Before | After |
|---|---:|---:|
| Accounts | 10 | 12 (10 original + 2 authorized disposable students) |
| Enrollments | 4 | 4 |
| Admin roles | 2 | 2 |
| Announcements | 1 | 1 |
| Read receipts | 0 | 1 (QA A only) |
| Legacy progress | 1 | 1 |
| Watch statistics | 0 | 0 |

Managed migration-history inspection: consistent through `0018_in_app_announcements`; database latest migration id 19 / created_at 1795256522320 matches journal. No migration, credential reset, role mutation, deletion, storage write, email/SMS, domain/config/security-finding change, or frontend publication.

## Isolated/mock evidence
34 existing announcement tests passed: 11 helper unit tests, 14 isolated PostgreSQL tests, 6 mocked notification UI tests, 3 mocked admin UI tests. These do not override real populated-feed failure. No full-suite or new build claim made for this audit-only turn.

## Exact outstanding approvals/blockers
- No injected administrator session or supplied existing password login; did not mint/impersonate an existing administrator. One existing admin has a password, aggregate only; its credential was neither read nor reset.
- Request explicit approval to create ONE additional disposable QA administrator, granted through the trusted server-only admin-email allowlist and existing auth trigger, then sign in normally with a generated password. Existing admin roles stay untouched. Do not promote either QA student; preserve two students for account isolation.
- The localized preview timestamp validation fix needs authorization to proceed as remediation; never weaken authorization or change 0018. Its observed failure currently blocks real bell/read/popups even with an admin.
- Admin compose/publish through browser, realtime new broadcast, archive/unpublish visibility and elapsed expiry remain NOT RUN. No substitute admin SQL broadcast was inserted.
- No cleanup performed. Ask separately before deleting the two QA accounts or receipt.

Browser evidence and sanitized HTTP/test results are under `/tmp/browser/broadcast-real/`; source report contains no credentials. Earlier test-harness selector failure (two Sign in buttons) was corrected by scoping to the form. Earlier transient loading screenshots and provisional assertions are superseded by final settled-error captures; do not count them as content PASS.