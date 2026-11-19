# Playback expiry and launch review — 2026-11-19

## Scope and result
Preview-only tests and clarification of an inaccurate code comment. No publishing, provider setting changes, database writes, account/payment/enrollment changes, or security-finding updates.

**Release decision: HOLD for real playback verification.**

## Playback findings
- `src/lib/bunny.functions.ts:1-3,149`: actual student embed lifetime is 30 seconds. `signedEmbed` uses server time, SHA256(key + video GUID + absolute Unix expiry), and floors milliseconds. No skew tolerance is applied.
- `src/lib/bunny-video.server.ts:10-14`: helper default remains 300 seconds; student playback explicitly overrides it. Security probes use their own lifetime. Neither was changed.
- `src/components/academy/StudentPages.tsx:53-79`: initial authorization mounts the iframe; successful 30-second checks intentionally keep its original URL, avoiding periodic video resets. Denial/network failure removes the iframe. A page remount obtains a fresh link; reloading the original iframe URL after expiry should be refused.
- Bunny distinguishes embed authorization from CDN/media authorization. A 30-second embed expiry does **not** establish a 30-second cutoff for an already loaded player or a copied media URL. Earlier claims of a maximum 30-second revocation window are unsupported.
- Timer suspension, slow/hung checks, and browser scheduling mean even the UI polling interval is not a strict revocation deadline. No deadline or renewal architecture was added speculatively.
- Ongoing playback, unbuffered seek, pause/resume, media-token renewal, and actual copied-link revocation remain **UNVERIFIED**. Do not rotate iframe src every 30 seconds: that would reset playback without position integration.

### Nonmutating existing-account check
An existing account has one Resume learning link. Calling the read-only `lms_lesson_playback_mapping_v2` with an existing published-ready lesson returned `Bunny security configuration unverified`. The recorded check is from 09:14 UTC, older than six hours.

The normal playback handler would refresh **and persist** this check (`bunny.functions.ts:125-132`). It was not invoked because the request prohibits real-record changes. Localhost was previously denied by the provider referrer policy; no bypass was attempted. No usable signed player link was obtained and no real watch test was claimed.

## Regression evidence
- Baseline: 197 passed, 1 intentionally skipped.
- Final: **200 passed, 1 skipped**; 33 passing test files, 1 skipped.
- Added concrete tests for 30-second absolute expiry, millisecond flooring, signer clock skew, no early recheck, successful-check iframe stability, and fresh authorization on page remount. Existing denial/network-failure close tests remain passing. Mocked tests do not establish provider semantics.
- Automatic build: **build OK**, 23:50:44 UTC. Diff whitespace check passed. Existing server-function deprecation warnings were not refactored.
- Production and localhost preview Home appear equivalent at 390/768/1280. Search is absent on Home and works on All Courses, including empty search. No horizontal overflow or page exceptions in the recorded checks. Category selection/reset also passed in preview at 768.
- Signed-out production and preview `/admin`, `/payments`, `/learn/ai-marketing-strategy` redirect to `/auth`; no protected player is rendered.
- Full automated suite includes button-only receipt and payment/redemption regressions; receipts were not reopened during this audit. Cross-account receipt isolation and nonadmin signed-in admin denial were not newly exercised.
- Security results contain no listed findings, but deep/database/dependency scan results are stale. That is not current security certification; no findings were fixed/ignored in this request.

## AI Coding content
Read-only source data confirms thumbnail `Jsjsjjs` and description `ဘာညာ`. The thumbnail fails on production and preview at all three checked widths. Repository sources contain no approved AI Coding image or description. No course text was invented, translated speculatively, hidden, or replaced; the client must supply approved English content and an image. Existing course data remains unchanged.

## Production approval checklist
1. Authorize the existing automated security-check refresh separately; no payment/enrollment changes are needed for that alone.
2. Test on the provider-allowed hosted preview with the existing enrolled account: start immediately, watch at least 90 seconds, pause/resume and unbuffered seek after 30 seconds, reload the whole lesson page, and separately verify rejection of the expired original embed URL.
3. Inspect sanitized media-request expiry/renewal evidence; do not share signed URLs, keys, cookies, or private receipt paths.
4. Authorize a controlled disposable access-revocation rehearsal or a suitable isolated test environment before claiming a real revocation cutoff. This audit did not revoke any real access.
5. Supply approved AI Coding image/English copy and client-approved production payment details; controlled payment/code and cross-account tests, Myanmar mobile playback, progress and backup recovery remain acceptance gates.
6. Review the above evidence and residual copied-media risk, then give a **separate explicit publication approval**. After publication, repeat live playback and public/private smoke checks. Nothing was deployed by this review.

## Exact changed files
- `src/lib/bunny.functions.ts` — comment only; signing and authorization unchanged.
- `src/lib/bunny-playback.test.ts` — absolute expiry and clock-skew tests.
- `src/components/academy/LearningPage.test.tsx` — check cadence, iframe stability and remount tests.
- `roadmap.md` — current audit outcome and unresolved gates.
- `.lovable/playback-expiry-launch-review.md` — this review.

## References
- https://bunny.net/docs/stream/player/signed-embeds
- https://bunny.net/docs/stream/token-authentication
- https://docs.bunny.net/stream/security
- https://docs.bunny.net/api-reference/stream/manage-videos/get-video-play-data
- https://docs.bunny.net/cdn/security/token-authentication

Browser evidence is kept privately under `/tmp/browser/playback-launch`; real phones, full Google login round-trip and production signed playback lifetime were not certified.