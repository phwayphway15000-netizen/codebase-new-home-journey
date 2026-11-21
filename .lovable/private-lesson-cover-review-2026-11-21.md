# Independent private lesson covers — preview implementation

## Status
Code and mocked flow completed; actual hosted upload is intentionally NOT enabled. Preview/published app share the existing backend. No isolated draft backend confirmed. No migration/bucket/policy applied or real upload/save executed. Separate shared production-backend approval is required.

## Exact files
- `database-proposals/private-lesson-covers.sql`: reviewed unapplied additive migration (outside managed journals). Private admin-only `lesson_cover_paths` table stores nullable cover_path equivalent; explicit grants/RLS, private-object validation trigger, admin info RPC and atomic lesson-details/cover save RPC with expected-cover conflict detection and idempotent committed retry. Admin-only SELECT/INSERT storage policies, lesson/uploader-bound immutable paths; no UPDATE/DELETE/anonymous policies.
- `database-proposals/README.md`: architecture, activation order, narrow staged typing, MIME configuration and rollback details.
- `src/lib/lesson-cover.ts`: private bucket/path rules.
- `src/lib/lesson-cover.functions.ts`: authenticated admin-only readiness/read/sign/save; safe inactive result when staged RPC missing, 60-second private image URL, no provider tokens or privileged client.
- `src/lib/lesson-cover-upload.ts`: private authenticated direct upload, unique path, progress, timeout/cancel, no public URL/upsert/delete.
- `src/components/academy/LessonCoverPicker.tsx`: phone/desktop picker, local aspect-fit preview, file/dimension validation (JPG/PNG/WebP, 5 MiB, 600×300 min, 6000 px max side), explicit upload, retry, cancellation, saved preview and activation/connection/error states.
- `src/components/academy/CourseLessons.tsx`: popup integration; selected/unuploaded cover blocks save, cover selection counts as unsaved change, uploading blocks close/save, atomic cover+details save with retry, refresh/remount cards; existing details-only save unchanged.
- `src/components/academy/LessonPoster.tsx`: saved private custom cover first, protected existing provider poster next, generic fallback last; image failures fallback without token generation.
- Tests: `lesson-cover.test.ts`, `lesson-cover-upload.test.ts`, `LessonCoverPicker.test.tsx`, `CourseLessonsCover.test.tsx`; updated `CourseLessons.test.tsx`, `LessonPoster.test.tsx`.
- `roadmap.md`: implemented work and activation blocker.

## Verified
- Full Vitest 266 passed / 1 intentionally mutating test skipped. Covers wrong lesson/uploader, student denied before storage/RPC, missing-backend readiness, private 60-second signing, atomic expected-path save/conflict error, 5MB/type/dimension rejection, local preview without network, retry/cancel/late callback safety, save payload/cache refresh, discard/cross-editor separation, denied storage upload, custom/provider fallback.
- Automatic build OK; git diff check clean. No separate manual TypeScript/build run (managed harness owns compilation); no standalone TypeScript result claimed.
- Isolated actual CourseLessons browser fixture at 320/390/768/1280: current inactive state disables image upload but permits existing lesson editing; activated MOCK state passes local selection, explicit mocked upload, mocked save, card remount, Enter/Escape/focus return, no horizontal overflow/page errors. Screenshots visually inspected. Only local synthetic test image used in /tmp, never live storage. Not signed-in hosted E2E or real iOS/Android testing.
- Read-only live check at completion: no lesson_cover_paths/lessons.cover_path and no lesson-covers bucket. Policies are proposal only. Existing course-covers/payment-receipts remain unchanged.

## Important design choice
Use user-approved “equivalent” private mapping instead of adding cover_path to public lessons. Existing public SELECT * would otherwise leak private cover object paths and uploader identities. Public/student data contracts and unrelated RLS are unchanged.

## Remaining limitations / activation checklist
1. Separate explicit shared-backend approval. Create private lesson-covers through Storage API: 5MB and exactly JPG/PNG/WebP MIME types; apply reviewed SQL via migration tool and regenerate types. Replace staged RPC cast with generated typing afterward.
2. SQL proposal is reviewed/tested structurally but has NOT been executed against PostgreSQL; transactional trigger/RLS/storage metadata contracts require activation testing on an approved environment. Readiness stays false without required RPC and private MIME-configured bucket.
3. Authorize controlled actual admin upload/save/readback and student/anonymous direct storage denial testing. No real writes authorized this turn.
4. Abandoned objects retained intentionally; no provably safe cleanup across ambiguous saves/tabs is available. Do not delete saved/shared/other-admin covers. No scheduled cleanup added.
5. Signed images are short-lived; expired/error images fall back to provider/placeholder, reopened popup fetches a fresh link. No private URLs are cached in localStorage/shared query cache.
6. Server storage and save validate MIME/bytes/path/role/private bucket; pixel dimensions checked in browser only. No server-native image processing introduced.

Bunny signing/code/security finding, Google auth, receipt button-only, payments/redeem, existing public covers and production publication all untouched.
