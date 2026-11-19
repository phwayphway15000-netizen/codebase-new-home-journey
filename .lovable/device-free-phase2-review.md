# Device-free learner UX — Phase 2

## Exact root cause
`StudentPages.tsx` initialized a selected lesson, but `getLessonPlayback` ran only in `check()`, after clicking Check playback. The initial message therefore implied unavailable playback despite no authorization attempt. The device banner and stock sample were independently rendered unconditionally. Signed-in pre-edit browser reproduction confirmed the reported combination.

## Changes
- `src/lib/lesson-selection.ts`: published-ready filtering, module/lesson ordering, valid explicit selection, most recently unfinished progress, first incomplete/first fallback; simple actionable error classification.
- `StudentPages.tsx`: automatic authorization on selection, cancellation of late results, loading/empty/error states, appropriate retry/support, no browser token/registration prerequisite. Preserve 30-second fail-closed recheck and avoid replacing a running iframe on successful recheck. Remove Devices screen, counts and enrolled-page sample. Show existing saved progress only; no invented progress integration.
- `learn.$slug.tsx`: optional validated lesson query, replace-only updates, course-keyed state. Hard refresh reauthorizes, never persists signed URLs.
- `devices.tsx`: authenticated legacy URL redirects to My courses.
- `Workspace.tsx`, `AdminStudentsPage.tsx`, `AdminPages.tsx`: remove device menus/counts/reset controls and obsolete checklist copy; all access/payment controls retained.
- `faq.tsx`, `terms.tsx`, `privacy.tsx`, `courses_.$slug.tsx`, OAuth consent: remove obsolete device-limit/registration instructions. Privacy still discloses retained historical registered-device records; no records deleted.
- Two new focused test files; `AGENTS.md` selection rule and `roadmap.md` updated.

## Validation
- Baseline: 151 tests passed, 1 mutating test skipped.
- Final: 165 tests passed, 1 mutating test skipped; automatic type/build logs show build OK.
- Existing enrolled/admin account, 390×844 and 1280×1800: automatic selected lesson authorization returns a short-lived protected iframe; switch to a second lesson and hard refresh retain selection; /devices redirects; dashboard, payments, redeem and admin student details render with no device controls or horizontal overflow. No page exceptions.
- Stable signed-in 33-second observation: zero console errors and failed requests, iframe retained after access recheck. Navigations/reloads produced canceled requests (ERR_ABORTED), separately from stable-page failures.
- Signed-out lesson entry still redirects to sign-in.
- Tests assert no-device initial authorization, eligible-only selection, empty and expired denial, stale/foreign selection fallback, old response rejection, and player closure after 30-second access refusal or network failure.
- Next/Previous were not implemented before this request; no speculative controls added. Existing lesson-list navigation tested.

## Remaining real-user check
Bunny's iframe returns 403 Forbidden for localhost (previously documented referrer restriction); authorization success is not proof of video decoding/playing. Actual play/seek/audio on the allowed preview hostname requires a real browser check there. Security/domain restrictions were not relaxed. Cross-origin provider errors remain visible in the iframe; they cannot safely be inspected by the parent screen.

## Scope and rollback
No schema, auth provider, middleware, RLS, enrollment/payment/redeem logic, secrets, device records or provider configuration changed. Existing Phase 1 RPCs, five-minute token signing and server access checks unchanged. Automatic playback can invoke the existing security-probe refresh when stale. No publication. Rollback is reverting this Phase 2 commit; Phase 1 stays intact.