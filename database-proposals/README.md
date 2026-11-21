# Private lesson cover activation — NOT APPLIED

Preview and published app use the same hosted backend. This directory is a review proposal, NOT the managed migration directory; nothing here is auto-applied.

## Architecture
- Keep cover paths in admin-only `lesson_cover_paths` rather than a column exposed through existing public `lessons SELECT *`. Why: prevent leaking uploader identities/private object paths while leaving public lesson contracts unchanged.
- Use immutable lesson/uploader/random image paths in a separate private bucket. Why: prevent overwrites and cross-lesson reuse; retain old objects rather than risk deleting a saved cover.
- Save lesson details and cover reference in one locked transaction with expected-path conflict detection and exact committed-retry recovery. Why: avoid partially saved covers and stale-editor overwrites.
- Use a narrow staged RPC contract until approved migration regenerates types. Why: compile against the current database without editing generated schema files or trusting nonexistent columns.

## Separate approval required before activation
1. Create `lesson-covers` via Storage API, `public: false`, size limit `5MB` and exactly `image/jpeg`, `image/png`, `image/webp` MIME types. Bucket creation alone does not enable uploads. Configure MIME types through the Storage API (not SQL writes).
2. Apply `private-lesson-covers.sql` byte-for-byte via the Lovable migration tool; do not manually add a journal entry. Regenerate types only after applying.
3. Verify private bucket, admin-only policies, student/anonymous direct upload/read denial, exact lesson/uploader path validation, expected-cover conflict handling and existing save RPC contracts. Update the narrow staged RPC contract to generated typing.
4. Obtain explicit permission for a controlled test image and lesson save; read the saved cover back through the popup and card. No such live write is approved in the present task.

No UPDATE/DELETE storage policies are proposed. Cleanup remains deferred until ownership and reference coordination can prove an object is unused; this deliberately retains abandoned objects and never deletes a saved/shared cover.

Rollback: roll back preview code or disable only new upload access; retain private images/reference records. Do not drop tables or make bucket public. Existing lessons, auth, Bunny/video settings, receipts, enrollment and payments remain unchanged.