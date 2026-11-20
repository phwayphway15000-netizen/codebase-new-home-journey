# Cover interruption resilience — preview only

## Completed
- `CourseEditor.tsx`: cleanup after successful save now only targets unused uploads tracked by the current editor. Never delete the persisted initial cover: it may be referenced by another course or open editor.
- `CoverImagePicker.tsx`: validation counts as busy immediately, preventing premature review/close and duplicate selection. Cancellation/unmount invalidates late callbacks. A failed upload retains the selected file for explicit Retry upload; the existing saved cover remains visible.
- `course-cover-upload.ts`: cancellation before session lookup completes cannot send a file. Stalled requests time out after 120 seconds with actionable feedback.
- Tests: `CourseEditorCover.test.tsx`, `CoverImagePicker.test.tsx`, new `course-cover-upload.test.ts`; roadmap updated.

## Why abandoned-object deletion was not implemented
Existing uploads use random `courses/<uuid>.<extension>` paths, not an editor/owner-scoped temporary namespace. Storage deletion permits administrators broadly. No atomic reference check/commit marker distinguishes saved, unsaved, reused or in-flight objects. Local browser tracking cannot resolve an uncertain save response or concurrent tabs/admins. Recovery on editor reopen would risk deleting a persisted/shared cover. No schema, policy, server architecture or storage writes were introduced.

Objects completed before tab closure, uncertain network responses and replaced persisted covers remain retained. Reliable garbage collection requires separately approved server-side ownership and reference coordination, not a timer/localStorage heuristic.

## Validation
- Baseline: 218 passed, 1 intentionally skipped.
- Final full Vitest: 224 passed, 1 intentionally skipped; TypeScript `tsgo -b --noEmit` passes; diff check passes.
- Latest automatic build: build OK at 2026-11-20 02:53:39 UTC; no manual build run.
- Actual CourseEditor and picker mounted via browser-only isolated fixture using existing source and styling. At 320/390/768/1280 the upload button measured exactly 44px; editor and public catalog had no horizontal overflow or page errors. Narrow screenshot inspected.
- Administrator account-session mint was unavailable because explicit account approval cannot be requested here. These checks are not a signed-in end-to-end claim. Upload/save/retry/cancellation behavior was tested with mocks, not real storage writes. Physical iOS/Android and uncertain server responses remain untested.

## Unchanged and next task
No publication, course/student/payment/storage record mutations, schema/policy/auth changes, receipt/redeem changes, Bunny code/lifetime/revocation changes or security-finding actions.
Next practical task: separately authorize a designated course cover save and public Home/catalog/detail readback, or provide client-approved AI Coding cover/copy. Safe abandoned-object garbage collection remains deferred pending separate architecture approval.