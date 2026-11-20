# Lesson card poster follow-up — preview only

## Delivered
- `src/components/academy/CourseLessons.tsx`: uses lazy LessonPoster while retaining grid/title/status/filter/order/edit behavior.
- `src/components/academy/LessonPoster.tsx`: visible/near-visible cards request posters once per mount, preserve fixed 16:9 framing, and fall back on access/network/decode failure. Cancels late state updates on unmount; images stay component-local, not durable/shared browser storage.
- `src/lib/lesson-poster.functions.ts`: authenticated admin role check before mapping/provider lookup; RLS-scoped mapping, matching library and ready exact video required. Only GET video metadata, never /play, embed, manifest or security refresh. Private/no-store response contains image bytes or null, never GUIDs, provider URLs or keys.
- `src/lib/lesson-poster.server.ts`: allow only the metadata's exact HTTPS provider thumbnail image path; reject queries/tokens, foreign hosts/videos, redirects and non-images; 512 KiB streaming limit and image signature validation. No provider credentials sent to CDN.
- Tests: new `lesson-poster.test.ts`, `LessonPoster.test.tsx`, existing CourseLessons test mock update.

## Verification and honest limitation
- Full Vitest: 247 pass, 1 intentional mutating-test skip. Automatic build OK. No manual build/typecheck run (managed harness owns checks).
- Official Get Video metadata exposes thumbnailUrl and thumbnailFileName. Read-only list of 9 existing ready videos contained both fields. Three sampled exact still-image requests returned HTTP 403, so real protected videos retain the placeholder. We do not bypass image protection, mint tokens, fetch playback or alter settings. Poster delivery is implemented but successful real-account poster display is NOT established.
- Isolated actual-component browser fixture (mocked image bytes and missing-image results): 320/390/768/1280 pass; grid 1/1/2/4 columns, no overflow/page errors; Edit popup opens with Enter, Escape closes clean edits and restores card focus. Screenshots inspected after animation settled. The fixture image is a test pixel, not a persisted or invented production cover. This is NOT a signed-in hosted end-to-end test.
- No real course/lesson/storage writes, migration, auth/RLS changes, publication, video signing lifetime changes or security-finding changes.

## Custom cover upload — intentionally not implemented
Lessons have no cover/thumbnail field. Existing public course-covers bucket is restricted to courses/ paths and course images; it is not a supported private lesson-poster store. Private receipts/video storage are untouched. No misleading picker or unsaved-only custom picture was added.

Optional separately approved work requires:
1. Add nullable `lessons.cover_path` (or equivalent dedicated lesson-cover mapping), storing only a validated object path, not arbitrary private URLs.
2. Create a separate private `lesson-covers` image bucket via Storage API (JPG/PNG/WebP, max 5 MB); add narrowly scoped admin SELECT/INSERT/UPDATE/DELETE object policies for lesson-cover paths. Keep anonymous access denied; admin posters served through authenticated short-lived access.
3. Extend existing admin lesson-save validation to verify bucket/path/file and safely persist cover_path under current role/RLS protections; coordinate replacement and cleanup against saved references. No old covers deleted on ambiguous save.
4. If learner-facing posters are later requested, explicitly specify authorized enrollment/published-lesson reads before adding those policies/functions. Public posters need separate explicit content-publication consent.

Next decision: approve this isolated custom-cover work, or retain protected provider fallback; no provider security changes proposed in this task.
