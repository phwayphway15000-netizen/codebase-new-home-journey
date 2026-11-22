# Three-identity real realtime broadcast E2E

## Scope / execution

Executed 2026-11-22 00:45–00:57 UTC using fixed localhost preview, initial HEAD `42fec0b`, and the existing shared pre-launch test backend. **Final genuine browser run: 82 checks PASS, zero FAIL.** No mocked responses or impersonated/injected/minted JWT sessions were used. Unit tests are reported separately below.

Exactly these existing confirmed identities were used in independent browser contexts:

- QA admin `e672b652-4b55-4e64-9385-b1e673b18cc1`: student + admin roles.
- QA A `c24dc9d4-50e2-4295-8d32-a92331677619`: student only.
- QA B `d9705f15-3514-48af-935d-afeb0399fed2`: student only.

All three had zero enrollments before and after. Official trusted server-side SDK `auth.admin.updateUserById(id, {password})` succeeded exactly once per approved ID, HTTP 200 each. Only those three password-update calls were issued. Independent cryptographically random temporary passwords remain only in `/tmp/browser/three-identity/credentials.json` (0600) under a 0700 directory. They are not logged, printed, committed, screenshot or sent to chat; no credential/secret hashes were produced. Sandbox reset can erase them. Retests reused these same passwords without any further reset.

## Real browser results

| Requested check | Final result | Actual evidence |
|---|---|---|
| Three normal password sign-ins and identity/role validation | PASS | Each real form password grant HTTP 200; real JWT session user ID matched exact QA account; caller-authenticated `has_role` true only for QA admin. |
| Existing QA notice edited / previewed / republished | PASS | Genuine QA-admin `/admin/announcements` UI Edit → future expiry → Preview → Publish Broadcast on exact existing UUID `f9ef8acb-e4c5-4643-b939-749ca2821aed`. No Compose or new notice insert. |
| Students already logged in, zero courses | PASS | Both genuine independent sessions established before publication, initial bell unread 0, feed contained Drinks only. |
| Real subscribed realtime before publication | PASS | Each app notification channel `joined`; separate bounded read-only observation channel reported `SUBSCRIBED`, captured real postgres UPDATE for exact QA UUID. Observer only recorded UUID/event/time, never content/tokens. |
| Both bell badges update without reload | PASS | Final run A 1.939s, B 3.652s after publish start; unread 0 → 1; well before 60-second polling fallback. Real UPDATE events and exact UUID/title verified. Initial pre-fix run also delivered in 2.002s / 3.728s. |
| No unsolicited modal from mid-session broadcast | PASS | Both had zero dialogs before explicitly opening bell; title then visible in bell and caller-scoped feed. |
| A read through UI; B unaffected | PASS | A clicked QA-row Mark read, own unread 1 → 0; B stayed 1. |
| B own read through UI | PASS | B clicked its own QA-row Mark read, own unread 1 → 0. |
| Distinct own receipts / cross-user privacy | PASS | Both own-JWT SELECTs return exact caller/QA-notice receipt, opposite-user receipt queries empty. Two new student/QA receipt keys retained. |
| Forge another user's receipt | PASS | Both own-JWT upserts forbidden, HTTP 403. |
| Student announcement CREATE | PASS | Both valid draft INSERT probes forbidden, HTTP 403; no row created. |
| Student announcement UPDATE | PASS | Final both own-JWT updates target actual QA row using same existing title (safe even if policy failed), returned HTTP 200 / empty rows. No Drinks update attempted. Initial safe nonexistent-target probe alone was not sufficient evidence; replaced with actual QA-row check. |
| Read latest QA notice reappears on distinct explicit login | PASS | Both real Logout → password Sign in show latest QA popup although own receipt already exists; JWT identities validated again. |
| Refresh does not reopen popup | PASS | Both real signed-in reloads, no popup. |
| Token refresh does not reopen popup | PASS | Actual existing browser client's `auth.refreshSession()` succeeds for each exact student; no popup. |
| Route / second-tab bootstrap / focus no popup | PASS | Both navigate My courses, open another dashboard tab, switch focus without popup. |
| Two open tabs, one popup per explicit login | PASS | Actual Logout/Sign in with another same-origin tab open; final A counts `[1,0]`, B `[1,0]`. One winning tab shows latest QA. |
| 320 / 390 / 768 / 1280 popup and bell | PASS | Both real student sessions; bounds assertions and inspected screenshots, readable titles, no horizontal overflow on student dashboard. |
| Admin archive same notice via UI | PASS | Genuine confirmation and Announcement archived status; row retained, not deleted. |
| Students promptly lose archived notice without reload | PASS AFTER PREVIEW FIX | Both bells deliberately open with QA visible before archive. Data-free broadcast hints observed in real clients; authenticated feed refreshed and removed QA. A 7.174s, B 8.225s from archive start (includes confirmation/navigation/save time); both still show Drinks. No postgres archive UPDATE received because new row is intentionally invisible to students. |
| Unexpected console/page errors | PASS | Zero final errors in all three browser contexts. Permission-probe windows produced exactly two expected 403 console diagnostics per student; bounded separately, not hidden from arbitrary UI stages. |
| Retain users / notice / receipts, no cleanup | PASS | All IDs and receipt keys retained; final QA status archived. |

The existing QA content/title remained clearly labeled `[E2E TEST]`; final expiry is `2026-11-23T00:53:00+00:00`, final archived update timestamp `2026-11-22T00:55:20.522085+00:00`. Drinks `03034da0-94a7-4f08-a7e5-4b95f1e6da40` was never edited.

## Genuine bug, diagnosis and minimal preview fix

Initial real run failed a **test-harness assumption**: it waited for the popup on the signing-in tab, although the second tab can legitimately win the Web Lock. The harness now checks the combined dialog count; no application change for this correct behavior. The authorized safety archive still ran after that interruption.

The next genuine run exposed a separate **application refresh bug**: publication arrives via postgres realtime, but an archive changes the row so it no longer satisfies student SELECT RLS. The student therefore cannot receive that archive UPDATE; its cached bell stayed stale until polling/focus. This was a real failed E2E, not reported as passing.

Preview-only fix:

- Successful admin saves emit only an empty shared broadcast refresh hint; no announcement content, IDs, caller identities, receipt data or auth tokens are broadcast.
- Student receiver always re-reads its existing authenticated/RLS-scoped feed. The hint cannot grant access or supply content. Public-room hints are deliberately untrusted, coalesced and rate-bounded (at most one invalidation per two seconds per mounted user); spoofing can prompt a bounded read, never a write or popup.
- Shared room is reference-counted so overlapping auth/outlet lifetimes reuse one subscription and tear it down after the last listener. Failed hint delivery does not turn a successful save into a false error; existing polling/focus remains fallback.
- Existing schema, RLS, grants, authorization, enrollment, popup claims and 30-second playback/security finding unchanged. No migration, provider setting or permission change.
- Repeated authorized republishing reused the exact same QA notice, always archived afterward. Across three passes there were three republishes and three archives, no insert/delete. Password resets were not repeated.

Final full real three-identity run passed publication, reads/privacy, all session/responsive checks and real archive removal. No further E2E blocker remains for the requested flow. Broadcast hints depend on successful official admin UI sends; server-side/offline changes still use polling/focus fallback. No durability or tamper-proof attendance claim.

## Database preservation

| Item | Baseline | Final |
|---|---:|---:|
| Auth users | 13 | 13 |
| Admin roles | 3 | 3 |
| Enrollments | 4 | 4 |
| QA enrollments | 0 | 0 |
| Announcements | 2 | 2 |
| Receipts | 3 | 5 |

- Other-10 timestamp fingerprint, exact owner-matching formula `md5(string_agg(id::text || ':' || updated_at::text, '|' ORDER BY id))` excluding three QA IDs: before **`aea1a97fb0e721ed422e2b34be37589f`**, after **same**, confirmed twice. PASS for this measured timestamp fingerprint, **not a claim of independently verifying every auth field/password unchanged**.
- All-role fingerprint unchanged: `b873910404e12991d3251e1ba92076a1`.
- All-enrollment fingerprint unchanged: `39c56d16c358126633d1fc6ecf818e88`.
- Drinks original title/status/expiry/update timestamp unchanged; SQL readback explicitly confirms. Published, expiry `2026-11-25T23:29:00+00:00`, updated `2026-11-21T23:30:11.171653+00:00`.
- New receipts are only A/QA and B/QA; existing A/Drinks, B/Drinks and QA-admin/QA keys retained. Repeated authorized QA-read tests updated only the QA students' QA read timestamps.
- No account creation, role/enrollment/course/payment/storage/progress writes, email/SMS, paid resources, deletion or cleanup.

## Tests / preview / records

- Fresh full Vitest suite: **424 passed / 1 intentionally skipped**, 68 files passed / 1 skipped. Four additional tests cover data-free payload, shared-room teardown, delivery failure and authenticated archive refetch; admin tests assert hints only follow successful saves.
- First focused run had one incorrect fetch-count assertion (opening bell also explicitly refetches); corrected to isolate the actual hint fetch, full suite then passes. This was test accounting, not another app bug.
- Latest observed preview harness diagnostics: **build OK at 2026-11-22T00:55:43Z**. No manual build/typecheck. Content-route metadata inspected, unique existing `pageHead` metadata retained, including index's own head. No SEO edits.
- Sanitized results/scripts/screenshots remain temporary under `/tmp/browser/three-identity`. Screenshot inspection includes mobile QA popup, student bell/realtime content, archived disappearance and final admin archived list; no credentials shown or committed.
- Only minimal preview fix, tests, architecture rule, roadmap and this nonsecret report committed. No frontend deployment/publication occurred; old publicly deployed bugs are not claimed fixed.

Separate historical QA-admin dashboard button-group overflow at 320 was outside this student/notification fix and not changed. Student dashboard and notification widths passed. No fresh elapsed-expiry test was requested or performed in this run; future expiry and actual final archive were exercised.