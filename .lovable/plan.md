# Admin and student UX audit (read-only) and phased proposal

Nothing has been changed. This is an audit plus a proposal. Approving it starts only Phase A, and each phase is checked and reported before the next one starts (same rule as the earlier 4-stage admin upgrade).

## Already built (not proposed again)
From the 4-stage admin upgrade, and confirmed in the code:
- Payment filters with a pending count
- Receipt drawer with zoom and next/previous
- Expiry presets and reject presets
- Ready-to-send code message
- Course list with lessons beside it, status chips, drag reorder, floating upload
- Student search and profile drawer with device reset and access actions
- Phone bottom bar and sticky "Approve & issue code"
- Student receipt preview tile
- Redeem double-submit guard and the "already redeemed" success message
- 30-second playback re-check

## Confirmed code observations

### Student
1. **Lesson player** (`StudentPages.tsx` `LearningPage`)
   - Every lesson needs a manual "Check playback" click. The page always opens on the first lesson.
   - There is no Next/Previous lesson button and no lesson numbering.
   - The lesson list shows no done or not-done markers.
2. **Progress copy** (`LearningPage`)
   - Shows a raw "Saved position: N seconds" or "Automatic progress and completion are disabled until verified player events are integrated."
   - That is technical wording a student cannot act on.
   - A progress-saving server function exists (`saveProgress` in `lms.functions.ts`), but the player never calls it.
3. **Sample video on paid lesson pages** (`SamplePlayback.tsx`, used inside `LearningPage`)
   - The "Temporary stock footage" block appears under every paid lesson and competes with the real lesson.
4. **My courses** (`StudentCourses`)
   - Shows "ACTIVE ACCESS" and a count of completed lessons.
   - "Resume learning" opens the course at lesson 1, not at the last lesson watched.
5. **Devices page** (`DevicesPage`)
   - Three paragraphs of session wording ("sign-in session", "Older active sessions still use a slot").
   - Device removal uses the browser's built-in confirm pop-up.
6. **Payments page** (`PaymentsPage`)
   - Errors come back as raw server messages (`e.message`).
   - There is no visible numbered path: pay → upload slip → wait → get code → redeem.
7. **Support**
   - There is no support contact anywhere in the student area. The email only appears in the site footer.

### Admin
8. **Confirm pop-ups**
   - Reject payment, replace code, revoke code, revoke access and reset device all use the browser's built-in confirm pop-up (`AdminPages.tsx`, `AdminStudentsPage.tsx`).
   - These pop-ups are small on phones, don't match the site design, and don't say who or what is affected.
9. **Raw errors**
   - `errorToast` shows raw server or database messages to admins.
10. **Lesson upload message** (`CourseLessons.tsx`)
    - The toast says "Bunny is processing the video". Admins don't know what "Bunny" is.
11. **Overview** (`AdminOverview`)
    - Shows counts plus "Open" buttons. There is no "what to do today" list.
12. **No admin first-time guide**
    - There is no checklist (set price → approve price → add lesson → publish course → review payments).

## Suggestions by priority

| # | Where | Change | Priority | Risk |
|---|---|---|---|---|
| S1 | LearningPage | Open on the first lesson not yet completed, and check playback automatically when a lesson is picked (still read-only, no device registration) | High | Low. Uses the same playback check, so security is unchanged |
| S2 | LearningPage | Next/Previous lesson buttons, "Lesson 3 of 8", and done ticks in the list | High | Low. Display only |
| S3 | LearningPage | Replace the technical progress copy with a plain line, and hide the sample video once a course is unlocked | High | Low |
| S4 | StudentCourses | Progress bar, and "Resume" opens the last lesson watched | Medium | Low |
| S5 | PaymentsPage | Numbered 4-step guide with the current step highlighted, plus plain-English errors | High | Low. Payment rules unchanged |
| S6 | DevicesPage | Short "You can watch on 2 devices" card with plain steps, and a styled confirm | Medium | Low. Device rule unchanged |
| S7 | Student pages | "Need help?" contact box (cc@myanants.com) on Payments, Devices and Learn | Medium | None |
| A1 | Admin | One shared confirm dialog that names the student, course or code, replacing the built-in pop-ups | High | Low. The same actions run after confirming |
| A2 | Admin | Error translator: known server errors become plain sentences, everything else becomes "Something went wrong — try again" | High | Low. Must not hide permission refusals |
| A3 | AdminOverview | "To do today" list: pending payments, codes not yet sent, lessons still processing, courses without an approved price | Medium | Low. Read-only |
| A4 | Admin | Setup checklist card shown until the first course is published and priced | Medium | Low |
| A5 | CourseLessons | Plain upload messages ("Video uploaded — getting it ready, usually a few minutes") | Low | None |

## Needs signed-in testing with real people (not provable from code)
- Whether students find the sign-out → sign-in step on the Devices page understandable
- How fast a non-technical admin approves a payment and sends the code
- How readable the receipt zoom is at 390px
- Whether automatic playback checks feel smooth on slow mobile networks
- How easy drag-reorder is on touch screens

## Phases (one at a time, reported before the next)
- **Phase A, student learning:** S1, S2, S3, S4
- **Phase B, student guidance:** S5, S6, S7
- **Phase C, admin safety:** A1, A2, A5
- **Phase D, admin guidance:** A3, A4

Every phase includes:
- Unit tests for any new rule (next-lesson choice, resume target, error mapping)
- The existing test suite
- Browser checks at 390px and 1280px, signed in as student and as admin
- A security scan
- Confirming that non-admin accounts are still refused admin actions and that device and payment gates are unchanged

## Technical details
- No database, schema, permission or secret changes in any phase.
- S1 reuses `getLessonPlayback` (read-only). Registration stays an explicit action on the Devices page.
- S4 uses existing `lesson_progress` rows only. Wiring `saveProgress` to player events is out of scope until verified player events exist.
- A2: a client-side mapping table in `src/lib/`. Unmatched errors are logged to the console and shown in generic wording.
- A1: a shadcn AlertDialog wrapper with the same handlers.
