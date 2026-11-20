# Compact lesson card grid — preview only

- Read-only live schema inspection confirms lessons have no thumbnail/image column. Current data contract delivers no provider preview image. Cards therefore use a consistent semantic surface and video icon placeholder, not invented imagery, persisted thumbnails or provider URLs.
- `src/components/academy/CourseLessons.tsx`: replace dense rows with compact rectangular cards, 16:9 placeholder region, prominent two-line title, separate publication/video indicators and length; container-width 1/2/3/4 columns. Entire visual card body is an accessible Button opening the existing edit dialog. Separate footer order/publication/delete controls prevent click conflicts; whole-card drag removed.
- Popup retains title/description/auto-publish fields, save/retry, cancel/discard confirmation and now includes existing video status and applicable pause/resume/retry/upload-recovery actions. Closing returns focus to the clicked card. New lessons still use Add lesson and the unchanged direct upload flow; ready mapped videos are not replaceable through a new upload path.
- `src/components/academy/CourseLessons.test.tsx`: add correct-card popup and unconfigured-video recovery tests; existing ordering/filter/save/discard/upload tests preserved.
- `roadmap.md` and this report record outcomes.

## Verification
- Focused 13 tests passed; full 239 passed / 1 intentional mutating skip (41 files).
- Automatic build OK at 06:51:05 UTC, including recovery from the intermediate missing-helper type error. No manual build/typecheck run.
- Actual CourseLessons browser fixture with intercepted mock data/server functions: 320/390/768/1280 = 1/1/2/4 columns. Click/Enter opens popup, Tab remains trapped, clean Escape closes and restores card focus, dirty Escape requests discard, mocked failed-save retry succeeds, filters disable ordering. No page errors/horizontal overflow; screenshots reviewed.
- Breakpoints depend on the lesson area's width, not screen width; the real admin sidebars can reduce desktop column count to maintain readable cards.

## Limits / preserved behavior
- Real signed-in Admin Courses page, real persistence and video uploads not exercised; mock QA is not proof of live save or provider transfer. No actual data/storage mutation.
- Existing module IDs, canonical sort/filter helper and order calls unchanged; no cross-module move/grouping introduced.
- No schema/policy/auth/RLS/payment/receipt/redemption, Bunny server/security code, 30-second expiry or open finding changes. No publication.
- Future real thumbnails require an approved existing safe image delivery source; none invented or enabled here. Next: read-only owner review in the actual admin layout.