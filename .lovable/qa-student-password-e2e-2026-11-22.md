# Approved two-student genuine preview E2E

Executed 2026-11-22 00:26–00:35 UTC against localhost preview, source commit `646b4bd`, and the existing shared pre-launch test backend. No mocked responses, injected/minted sessions or impersonation were used. No application fix was necessary; only this report and roadmap changed.

## Identity and authorized password updates

- A: `c24dc9d4-50e2-4295-8d32-a92331677619`.
- B: `d9705f15-3514-48af-935d-afeb0399fed2`.
- Both verified beforehand as confirmed accounts, exactly one `student` role each, zero enrollments. The protected script independently rechecked these conditions before any update.
- Official server-side SDK `auth.admin.updateUserById(id, { password })` executed exactly once for each named ID, both HTTP 200. No other Auth write operation was called, no SQL password operation and no email dispatch.
- Independent cryptographically random passwords were retained only in `/tmp/browser/student-approved/student_credentials.json`, mode 0600, inside a mode-0700 directory. The file contains only the two approved accounts' test credentials. No credentials, tokens, password fingerprints or provider keys appear in source, logs, screenshots, report or chat. These temporary files may disappear when the sandbox resets.
- QA admin `e672b652-4b55-4e64-9385-b1e673b18cc1` was not reset or used: its prior temporary password file no longer exists. No accounts created or deleted, no role changes, no enrollment/course/payment/progress/storage changes.

## Genuine browser results

| Requested check | Result | Evidence / limitation |
|---|---|---|
| A/B new passwords in normal preview sign-in form | PASS | Each actual password grant HTTP 200; real JWT user IDs match exact approved IDs; lands on `/dashboard`. Repeated real logout/login also passes. |
| Zero-enrollment students see bell and current notice | PASS | Both see `Drinks`, ID `03034da0-94a7-4f08-a7e5-4b95f1e6da40`; feed total 1. Initial A unread 0 (pre-existing receipt), B unread 1; accessible bell labels match. |
| A actual read action; B unaffected | PASS | A clicked **Mark read & close** on its login popup; own receipt timestamp advanced. B stayed unread 1. A's initial already-read state was not falsely represented as a new unread-to-read transition. |
| B own read action / receipt | PASS | After isolation check, B clicked **Mark read & close**; one caller-owned receipt persisted, history shows Read after another real logout/login. |
| Each reads only own receipt | PASS | Real caller-authenticated table reads; A sees own record, B initially none and then its own after UI save. Opposite-user queries return empty. |
| Student announcement INSERT denied | PASS | Valid draft insert payload using own JWT returns 403 for both students; no announcement created. Initial test payload had a nonexistent `created_by` field and returned 400: invalid harness input, corrected and genuinely rerun, not accepted as RLS proof. |
| Student announcement UPDATE denied | PASS | Both own-JWT updates targeting existing Drinks return HTTP 200 with empty returned rows; title/timestamps unchanged. Attempt intentionally uses the existing title to avoid content damage if a policy were broken. |
| Forge opposite student's receipt | PASS | Both own-JWT upserts with opposite user ID return 403. |
| Latest notice pops again on distinct login, even read | PASS | A read notice pops on fresh login; subsequent final A/B sign-ins after both receipts exist again show Drinks. |
| No popup on reload | PASS | Both genuine signed-in reloads. |
| No popup on token refresh | PASS | Existing browser client's actual `auth.refreshSession()` succeeds for both exact IDs; no popup. |
| No popup on route change, tab bootstrap or tab focus | PASS | Both navigate to My courses, open another dashboard tab and switch focus without popup. |
| Exactly one popup across two open tabs on explicit login | PASS | Fresh normal password login with another same-origin tab already open: A dialog counts `[0,1]`, B `[1,0]`; winner shows Drinks. |
| Popup / bell history at 320, 390, 768, 1280 | PASS | Genuine sessions; viewport bounds assertions plus inspected screenshots, no clipping/overflow. |
| Student dashboard overflow at all four widths | PASS | A/B student-only dashboards have no horizontal overflow, including 320. Prior QA-admin dashboard action-group overflow is a separate historical finding, not retested or fixed because no QA-admin login is available. |
| Expired archived QA notice excluded | PASS | Both real authenticated feeds omit `f9ef8acb-e4c5-4643-b939-749ca2821aed`, still archived, expiry `2026-11-22T00:09:00+00:00`. |
| Student live notification subscriptions | PASS, LIMITED | Both real notification channels report `joined`. This is connection evidence, NOT proof that a new broadcast propagates. |
| QA-admin publishes/re-publishes QA notice while A/B active | BLOCKED | QA-admin password lost after sandbox reset; reset/impersonation unauthorized. No publication/republication attempted, no duplicate notice created. |
| Both students receive an actual broadcast update without reload, no unsolicited modal | BLOCKED | Requires the preceding authorized real QA-admin login and QA-only mutation. Idle no-popup checks pass but do not substitute for broadcast-event verification. |
| Fresh student unpublish / elapsed-expiry / archive event propagation | BLOCKED | Existing archived/expired exclusion passes; historical admin tests are not claimed as new two-student E2E. |
| Unexpected browser errors | PASS | Final genuine UI runs have zero page/console errors. Permission probes deliberately produced exactly two expected 403 browser-console messages per student; excluded only within those explicitly bounded probes. |

Existing Drinks body is owner-authored Burmese content; it was displayed faithfully and not rewritten during this test. Application controls remain English.

## Counts and preservation

| Item | Before updates | Final |
|---|---:|---:|
| Auth accounts | 13 | 13 |
| Accounts excluding approved A/B | 11 | 11 |
| Enrollments | 4 | 4 |
| A/B enrollments | 0 | 0 |
| Admin roles | 3 | 3 |
| Notices | 2 | 2 |
| Receipts | 2 | 3 |

- Only new receipt: B / Drinks. A / Drinks read timestamp intentionally updated through UI. QA-admin / archived-QA receipt retained untouched.
- Enrollment fingerprint remains `39c56d16c358126633d1fc6ecf818e88`; complete role fingerprint remains `b873910404e12991d3251e1ba92076a1`.
- Non-secret auth-record fingerprint for the 11 excluded accounts was captured before writes: `cf1d656c16a2a0c47ad5c3eb663b7b7f`; final `24ffd053ec7572ce7e4ed2fa03908966`, stable across two final reads. **STRICT ALL-FIELDS PRESERVATION: NOT VERIFIED / fingerprint mismatch**, not a PASS.
- A non-QA account `1c38c344-01c3-41fd-9a6b-ec936f631cb5` has `updated_at=2026-11-22T00:29:24.167555+00:00`, during testing; its last sign-in is still 2026-11-21. Automatic existing-session activity is a possible explanation, not an established root cause. No non-QA admin update was issued by these scripts. Auth audit read returned no matching non-QA actions in the interval; absence is not proof of unchanged credentials. The baseline aggregate does not identify every changed field, so do not claim all 11 records unchanged or their passwords independently verified unchanged.
- Drinks and archived-QA notice retain exact titles/statuses/expiry and original update timestamps. No records deleted, dropped or cleaned up.

## Verification artifacts and regressions

- Protected ephemeral execution: reset script, genuine Playwright scripts, sanitized result JSON and screenshots under `/tmp/browser/student-approved/`; credentials separate, 0600. Browser screenshots taken only after leaving password forms. Screenshots inspected for mobile popup, dashboard, own read state and mobile/desktop bell history.
- Final follow-up, two-tab and visual checks passed. Earlier invalid INSERT harness probe and expected console diagnostics were corrected/classified and rerun; no app bug was found.
- Fresh focused Vitest run: 2 files, **28 passed** (`announcements.test.ts`, `NotificationCenter.test.tsx`). Full suite **not rerun**; prior 420 passed/1 skipped is historical evidence only.
- Latest preview diagnostics: **build OK**, observed 2026-11-22T00:27:41Z. No manual build/typecheck, no application changes, no frontend release.
- Source remains reviewed `646b4bd`; report/roadmap committed separately. Published test frontend was not updated; previously observed public bugs remain outside this preview QA.

## Remaining blockers

1. Genuine A/B broadcast mutation/realtime/expiry event E2E needs secure real QA-admin password sign-in, or separate explicit reset authorization for that exact QA-admin ID. Do not request passwords in chat.
2. Strict 11-account all-fields preservation cannot be certified due to the observed fingerprint change. No unauthorized remediation was attempted.
3. Known QA-admin-only dashboard overflow at 320 remains historical and separate; student layouts passed.

No publication, email/SMS, new account, paid resource, migration, provider/RLS/auth-setting change, security-finding change or deletion occurred.