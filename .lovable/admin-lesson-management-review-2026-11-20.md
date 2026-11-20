# Admin lesson management UX — preview only

## Confirmed gaps / implemented slice
- Existing lesson list already had reorder arrows/dragging, video status/polling, upload controls, confirmations and retained details on failed save. These are preserved rather than duplicated.
- Added title/description search, All/Published/Drafts visibility filter, result/publication counts, clear-filter action and no-match state.
- Keep canonical row numbers; disable arrow/drag reordering while filtered so hidden rows cannot accidentally be treated as adjacent reorder targets. Clearing filters restores existing order controls and contracts.
- Existing edit dialog now shows unsaved changes, asks before discarding on Cancel/Escape/close, keeps typed values on failure, and offers explicit Retry save. No automatic mutation retry.
- Guard overlapping lesson actions with an immediate in-flight ref. Reorder failure leaves existing controls available for an explicit retry.
- Action icons have 44×44px minimum targets and descriptive titles; row layout no longer depends on a wide fixed status/action grid. Prevent desktop status badges wrapping into the narrow number column.

## Exact changed files
- `src/components/academy/CourseLessons.tsx`: UI and local action-state changes above.
- `src/lib/admin-lesson-list.ts`: pure sort/filter helper with original indexes; no persistence or provider access.
- `src/lib/admin-lesson-list.test.ts`: canonical order/index, search/visibility intersection and empty results.
- `src/components/academy/CourseLessons.test.tsx`: filtered-order safety, explicit reorder recovery, edit retry/discard tests; existing failed-save assertion updated for Retry save.
- `roadmap.md` and this report.

## Verification
- Baseline: 231 pass / 1 intentional mutating skip.
- Focused: 13 pass. Final full Vitest: 237 pass / 1 intentional skip, 41 files.
- Latest automatic build: 2026-11-20T05:08:51Z, build OK.
- TypeScript: no standalone tool or separate managed diagnostic result available; did not run a manual project typecheck/build. Not an independently verified TypeScript pass.
- Actual CourseLessons in browser-only intercepted fixture at 320/390/768/1280: search/filter/no-match/reset; keyboard Enter on reorder control; controlled failure; unsaved Cancel/Keep editing; failed save and explicit retry succeed through mocked persistence; all action targets 44×44px; no horizontal overflow or page errors. Screenshots reviewed at 320/390/1280.
- All real server/provider/storage calls replaced or blocked in fixture; no real course/lesson/data saves. Mock success does not demonstrate live persistence readback or real admin authorization.
- Existing content-route heads remain present; no route/metadata edits needed.

## Preserved / limitations / next
- No server/video files, 30-second expiry, open security finding, auth/RLS/schema/policies, cover upload, learner navigation, receipts or redemption changes. No publication.
- Browser QA used the actual lesson component in isolation, not signed-in Admin Courses end-to-end. Actual phones/screen readers and real persistence not tested.
- No module grouping in this slice: current component receives lessons without module titles and ordering behavior must remain stable. Next milestone should inspect module-scoped ordering and integrate authoritative module data before adding organization controls.
- Interrupted or ambiguous reorder results still need refreshed live data; no automatic replay or transactional changes added.
- Root AGENTS budget is full; no architecture rule appended. Filtering remains pure/client-side and existing server contracts authoritative.