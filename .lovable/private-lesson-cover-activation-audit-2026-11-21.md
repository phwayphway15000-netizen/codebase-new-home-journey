# Private lesson-cover activation audit — 2026-11-21

## Result
**PASS for staged code/proposal review; BLOCKED for activation and hosted write QA.** No migration applied, storage bucket created/configured, real file uploaded, lesson saved, account/role changed or production published. Bunny signing, revocation, the open security finding, auth, enrollment, payments and receipts were not modified.

## Read-only evidence
- Main project is the current surface. Existing draft listing reports a separate test database for one draft, currently behind main; no draft created, updated, accepted or tested here.
- Shared hosted schema has no `lesson_cover_paths`, `lms_admin_lesson_cover_info` or `lms_admin_save_lesson_cover`.
- Buckets remain `course-covers` (public, 5 MB) and `payment-receipts` (private, 10 MB); both currently have null MIME allowlists. No `lesson-covers` bucket.
- Existing lessons admin policy uses protected `has_role(auth.uid(),'admin')`; published public read policy is unchanged. The role helper requires the supplied user ID to equal authenticated identity; authenticated EXECUTE exists.
- Existing storage object policies are restricted to course-covers/payment-receipts. No general permissive policy currently overlaps proposed lesson-covers.
- `storage.buckets`: RLS enabled, no policies, not forced; authenticated SELECT grant exists but RLS hides rows. Thus a new caller-context bucket configuration subquery would always fail. Only a bounded admin-checked public definer should inspect this configuration.

## Concrete flaws corrected in the unapplied proposal/code
1. **Storage preflight:** completed `metadata.size` cannot be required at initial INSERT authorization. Current official uploader's early probe supplies `contentLength`; completed object metadata is only available later. Moved upload size/type enforcement to the exact bucket API configuration; completed metadata still required at save.
2. **Hidden bucket rows:** added `lms_lesson_covers_configured()` stable admin-checked definer returning only boolean, reused by INSERT policy/info/save. No managed buckets policies or grants changed.
3. **Direct mapping writes bypassed lock/conflict logic:** replaced authenticated INSERT/UPDATE grants with SELECT-only, mapping SELECT-only RLS; atomic save is an admin-checked security definer. Fixed search path, qualified objects, no dynamic SQL, authenticated-only function grants.
4. **Null inputs and invalid metadata:** SQL rejects null title/description/auto-publish, overlong raw titles, malformed completed sizes and extension/MIME mismatches; trigger forbids moving lesson IDs.
5. **Stale UI readiness:** clearing availability before a retry prevents previously loaded configured state enabling upload after a failed reload.
6. **Path exactness:** path validator rejects a trailing newline accepted by JavaScript `$` anchoring.

## Verification
- Baseline: 266 passed, 1 intentionally skipped.
- Final full suite: **271 passed, 1 intentionally skipped**, 46 passing test files/1 skipped. Existing React act warnings remain in baseline and final; no failing tests. New tests cover readiness definer/preflight contract, exclusive locked save/null validation, cross-lesson signed-read denial, missing configuration/permission handling and stale picker readiness.
- Parsed **19 SQL statements** and **4 function definitions** with pglast/PostgreSQL parser without any database connection or execution. Parsing proves syntax only, not grants, schema binding, transaction races or hosted Storage behavior.
- Managed preview build reports **build OK** after source edits; no manual build/typecheck invoked.
- Actual CourseLessons/Picker mounted with mocked server/storage calls, four widths **320/390/768/1280**: inactive upload disabled while detail save available; select file/local preview; no upload before click; no save while picture pending; explicit mocked upload/save; focus return; no horizontal overflow; zero page errors. Mobile and desktop screenshots inspected. Local fixture image never uploaded to real storage. These are mocked integration checks, not hosted save/readback proof.
- Content route heads inspected, including index and OAuth consent: app-specific title/description, OG and Twitter defaults already present; no metadata changes necessary.

## Activation gate and exact next approval
Full numbered checklist, dependency/role paths, optional staging and non-destructive rollback are in `database-proposals/README.md`.

**Separate owner approval must name the shared live backend** and authorize only the additive private mapping, four functions, validation trigger, private 5 MB dedicated JPG/PNG/WebP bucket and its admin-only policies. “Continue” is not sufficient. Approval must explicitly preserve existing records/auth/Bunny/payment/security settings and prohibit publication.

**MIME configuration is additionally unresolved:** exposed bucket tools accept privacy/size but not allowed MIME types. A supported trusted Storage API/operator configuration path must be confirmed; do not weaken readiness or seek unavailable service credentials. With a null allowlist, both info/save and upload policy deliberately stay closed.

**Real writes require a second scoped QA permission** identifying admin, lesson and picture, uploads/saves/replacement and retained test objects. Without that permission or a verified isolated environment, student/anonymous live upload denial, MIME/size hosted rejection, duplicate/upsert/deletion denial, concurrent SQL saves and real signed-image readback remain unverified.

## Staging and rollback boundaries
Prefer a draft verified to use its own test database **and storage**, with separately authorized fixtures; a draft can fall back to live, and accepting applies changes to main. No draft operations were performed. A separately owned external staging database is technically a separate harness requiring schema/auth/API/storage setup; it is not a safe automatic Cloud reconnection and needs an explicit exception to the no replacement/external migration rule.

Rollback retains private files and reference records; revert feature preview code, then if separately approved close only the new save EXECUTE and storage INSERT policy through a new managed migration. Do not drop tables/files, make the bucket public, restore the whole live database or change unrelated grants. Old issued image URLs can remain valid for their 60 seconds. Activation and rollback were **not executed**.

## Sources checked
- Current official Storage uploader: https://github.com/supabase/storage/blob/master/src/storage/uploader.ts (early authorizeUpload/prepareUpload vs completed metadata; upstream main is not proof of hosted version).
- Official Storage client installed in this project supports `updateBucket` allowedMimeTypes; exposed platform bucket tools currently do not offer this parameter.
- Read-only schema/policies/buckets/role helper and drafts-list tools.
- Lovable runtime/server function and Cloud backup/staging documentation retrieved during audit.