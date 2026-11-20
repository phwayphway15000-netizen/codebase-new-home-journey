# Learner navigation milestone — preview only

## Confirmed gaps and changes
- Current admin lessons already include reorder arrows/dragging, status, empty state, upload and confirmation dialogs. Avoid duplicating these features.
- Learner page lacked Previous/Next, course-return control, lesson descriptions and completion markers in the outline. Added these using the existing ordered published-ready curriculum and stored progress only.
- Browser testing reproduced a 320px overflow: the empty/error panel's aspect ratio plus minimum height forced a 455px width. Constrain grid/section width and apply the placeholder aspect ratio only on tablet/desktop; the actual iframe is unchanged.

## Exact files
- `src/components/academy/LessonNavigation.tsx`: adjacent navigation and grouped outline with saved-completion summary/markers.
- `src/components/academy/StudentPages.tsx`: integrate controls, My courses link, existing description and narrow-screen placeholder fix. Playback effects and service calls unchanged; payment/receipt/redeem sections unchanged.
- `src/components/academy/LessonNavigation.test.tsx`: five tests for cross-module navigation, draft exclusion, empty/stale selection, single lesson, unique scoped completion and outline selection.
- `src/components/academy/LearningPage.test.tsx`: two integration tests for selection/authorization without completion writes and selected-lesson retry after failure.
- `roadmap.md` and this report: milestone outcomes/limits.

## Verification
- Baseline: 224 tests passed, one intentional mutating skip.
- Final full Vitest: 231 tests passed, one intentional mutating skip (40 files).
- Automatic build: latest entry `2026-11-20T04:33:21Z`, build OK.
- TypeScript: no separate diagnostic result was available; standalone checking was not run because the managed workflow owns builds/typechecks. Do not describe this as an independently verified TypeScript pass.
- Actual LearningPage and Workspace browser fixture with mock data/playback denial: 320/390/768/1280, Previous/Next, Retry, query-preserved reload, completion 1/2, no horizontal overflow or page errors. Navigation heights: 66/46/46/46px. Screenshots inspected at 320 and 1280.
- Fixture interception prevents all real mutation functions and provider calls. Mock copy exists only in the temporary browser script, not application course data.
- All content routes inspected for existing leaf metadata; titles/descriptions and Open Graph/Twitter defaults already present, no metadata edits necessary.

## Limits / next step
- This is not real signed-in or successful media playback proof. Requesting user's session could not be minted (`--self` found no matching account); no test account created or other account selected.
- Real progress persistence/player-event completion, actual phone browsers/screen readers and live course writes were not tested. Navigation never marks lessons complete or writes progress.
- Next small milestone: admin lesson-list organization/filter usability and mocked action/retry tests, preserving existing reorder and upload flows.
- No schema/policies/auth changes, record/storage mutations, security-finding status changes, Bunny code/30-second expiry changes or publication.
- No new AGENTS rule added: root size budget is full; existing validated-curriculum selection rule remains authoritative.