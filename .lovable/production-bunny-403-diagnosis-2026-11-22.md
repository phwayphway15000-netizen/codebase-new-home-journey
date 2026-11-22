# Production Bunny iframe 403 diagnosis — 2026-11-22

## Result

**Playback failure reported; exact provider root cause NOT CONFIRMED.** Missing/misformatted production hostname in Bunny Allowed domains is the leading explanation, supported by the historical setup note, but a fresh authenticated provider probe could not be executed in this run. No fabricated PASS/FAIL allowance verdict or claim of a fix.

Scope: read-only production/source diagnosis and existing regression tests. No publication, code fix, account mutation, data mutation, probe-record update, provider change, security-finding change or playback-policy change.

## 1. Exact-origin automated probes — blocked, not failed

| Exact origin requested | Current-site allowance | Fresh automated probe |
| --- | --- | --- |
| `https://lms.aitoolsbydavid.space` | **UNVERIFIED** | Not executed: authorized admin session unavailable |
| `https://codebase-new-home-journey.lovable.app` | **UNVERIFIED** | Not executed: authorized admin session unavailable |
| Hosted preview origins | **UNVERIFIED today** | Historical preview PASS is not a current production result |

Existing supported `getStreamingReadiness` is authenticated and admin-only. It decrypts each published lesson's actual mapping, calls `probeSecurity(origin, mappedVideo)` and separately returns `siteAllowed`. It does not persist checks or issue playback URLs. A fresh run must use each exact Origin above; do not infer allowance from the function endpoint's redirected host.

Access preflight: browser auth status `signed_out`; `lovable auth-session --self` returned no matching auth account for the requesting user. A mint request for the existing disposable QA admin was refused because approval is unavailable in this context. No account created, password reset, role changed, session guard bypassed or secret extracted. Managed Bunny secrets exist, but their values are neither exposed nor available in the shell/local configuration for a standalone provider probe.

### Why the 07:06 stored check does not establish production allowance

Read-only database read confirms latest `verified_at = 2026-11-22 07:06:16.357+00`, `method = automated`; all five recorded booleans are true: `embed_tokens`, `unsigned_denied`, `direct_media_denied`, `signed_allowed`, `preview_referrer`.

`probeSecurity` distinguishes protections from site allowance:
- Its general signed request has **no Referer**.
- `preview_referrer` means the deliberately foreign `https://unauthorized-site.invalid/` referrer was denied. It is NOT an allowed-preview or allowed-current-site test.
- Only `site` tests the specified app origin, passing `Referer: <origin>/`.
- `evaluateProbe` excludes `siteAllowed` from `passed`.
- `recordProbe` stores the five protections, not the origin or its `siteAllowed` result.
- `getLessonPlayback` automatic refresh calls `probeSecurity(null)` and gates on stored protections. Thus an up-to-date all-true check can coexist with Bunny rejecting an actual custom-domain iframe. This explains the apparent contradiction; it does not itself prove the current allowlist contents.

Read-only reads also confirm all five Strategy lessons remain published/ready, and eight mappings exist. Audience Research with AI ID: `fabfd915-1e0d-47c1-89c7-7e00957d5a48`. No mappings or lesson values changed.

## 2. Today's production getLessonPlayback outcomes/logs

Published JavaScript correlation:
- `StudentPages-CHFcm-R6.js` LearningPage calls imported `y` for initial authorization and 30-second reauthorization.
- In `payment-steps-j0yEgyDs.js`, export `T as o` resolves that call to server-function ID `5200432ce61ed2538961e1da440348eb4c6650f2370fa718d8e8991994daa9ec`.
- Production worker logs show POSTs to that exact function on `https://lms.aitoolsbydavid.space` returning **HTTP 200** at **07:06:13.163, 07:06:23.218, 07:06:30.053 and 07:07:00.747 UTC**. Screenshot time 13:37 +06:30 corresponds to 07:07 UTC.

**Specific denial reason codes/messages seen: NONE in retrieved logs.** Published searches for `getLessonPlayback` and `playback` returned no matching entries; fallback preview search also returned none. The unfiltered published log tail contains request statuses, not response bodies or signed URLs.

HTTP 200 alone cannot distinguish `available:true` from a returned `available:false`. Both use successful HTTP responses. Source mounts the tracked iframe only when `available:true` yielded a URL, so the user's reported Bunny page inside the iframe is consistent with successful app authorization and subsequent provider rejection, not the app's normal access-denied screen. A fresh signed-in response inspection was unavailable; no claim that every request succeeded or that today's tokens/expiry values were captured.

Other source-level denial paths (not observed reason codes): `no matching lesson/enrollment`, `security configuration unverified`, sign-in/session refusal, and the caught `Mapped video or Bunny configuration unavailable`. Successes and caught configuration failures are not currently logged with outcome codes. No extra logging added without evidence of a code defect.

## 3. Player, referrer, URL and expiry audit

- Preview source `TrackedLessonPlayer.tsx`: iframe explicitly sets `referrerPolicy="strict-origin-when-cross-origin"`. The published `StudentPages-CHFcm-R6.js` has the **same iframe policy**. This is Bunny's recommended setting for cross-origin embeds.
- For an HTTPS lesson page on the custom domain, this policy sends origin-only `Referer: https://lms.aitoolsbydavid.space/` to the HTTPS player. It does not send the preview hostname or full lesson path. Browser extensions/privacy settings could still suppress it; the affected student's actual request headers are unverified.
- Other images' `no-referrer` settings do not apply to the lesson iframe. No iframe sandbox or lazy-loading attribute delays this iframe in source.
- `connectBunnyPlayer` registers its message listener, then immediately assigns the supplied URL to `frame.src`. It does not reconstruct the URL, omit token parameters, override referrer policy or substitute the app origin.
- The official player host is `https://player.mediadelivery.net/embed/{library}/{video}`. Signing uses `SHA256_HEX(tokenKey + videoGuid + expires)` and absolute Unix seconds.
- `getLessonPlayback` signs only after provider readiness and a second authorization read, explicitly using **30 seconds**. The helper's 300-second default is not used by student playback; security probes use separate test expirations.
- URLs are private/no-store, initially mounted immediately, and successful 30-second access checks preserve the ongoing iframe instead of restarting playback. No public cache of signed lesson URLs found.
- A severe delay before iframe navigation or server clock skew could expire a 30-second link, but neither was observed/captured here. The current request's actual token age remains unverified. No lifetime or revocation change is justified.
- The 15-second bridge-ready timeout explains `Position tracking is unavailable` after a 403: Bunny's error page does not send the expected player-ready event. That message is a secondary symptom, not proof of a separate progress-save failure.

## 4. Root-cause assessment and safe owner remedy

**Confirmed mechanism:** stored general protections do not check/record the custom domain; app authorization can therefore mount a signed iframe that Bunny rejects on its own referrer rules.

**Leading provider cause, not a confirmed exact cause:** custom-domain entry missing, entered with `https://`/a path, or blocked in the actual library. Historical `.lovable/BUNNY-STREAM-SETUP.md` said the published host needed a one-time Allowed domains entry; `.lovable/registered-device-video-origin-2026-11-14.md` did not test today's production custom domain. Historical findings do not prove today's settings. Expiry, signing-key mismatch or browser referrer suppression cannot be conclusively excluded without fresh exact-origin probes/iframe evidence.

### Bunny dashboard steps (conditional on checking the existing library)

1. Sign in to the owner's Bunny account. Open **Stream → the existing library used by these lessons → Security → Domains**. Do not create a library or change video mappings.
2. Inspect **Allowed domains**. If missing or misformatted, add exactly **`lms.aitoolsbydavid.space`** as a hostname only: no `https://`, no slash, no lesson path, no wildcard.
3. Check **Blocked domains** for that exact hostname or a parent-domain rule conflicting with it. Do not broaden the allowlist or remove unrelated restrictions.
4. If playback is intended on the original Lovable hostname too, add exactly **`codebase-new-home-journey.lovable.app`** separately, only if absent. Preserve existing deliberately allowed preview entries.
5. Save only the scoped domain correction. Keep **Embed view token authentication**, CDN/direct-media protection and referrer restrictions enabled; do not rotate keys, enable direct downloads, use `*`, or disable **Block Direct URL File Access**.
6. Re-run the existing read-only readiness probe with each exact Origin, obtaining separate `siteAllowed` results. General security PASS must remain true.
7. With an authorized enrolled existing student, reopen Audience Research with AI to obtain a fresh 30-second link. Inspect the iframe request: sanitized evidence should record host, Referer origin, HTTP status and whether expiry was still in the future, **never copy its signed URL/token**. Confirm the player becomes ready; do not generate watch/progress writes during a read-only diagnostic unless separately authorized.

Official references checked today:
- https://bunny.net/docs/stream/security-options — Security location, hostname-only allowlist format and 403 causes.
- https://bunny.net/docs/stream/embedding — Referer matching and recommended iframe policy.

## Verification and next action

**65/65 existing focused tests PASS** across signing/playback, Worker fetch, player bridge, tracked player and LearningPage. Latest existing preview build entry: **build OK at 07:14:54 UTC**. No application edits, so no new build or full-suite rerun claimed.

No code fix applied: source and published referrer policy match the documented safe configuration, and an exact provider/code defect has not been demonstrated. The existing 30-second security finding and architecture remain untouched.

**HUMAN REQUIRED:** owner inspect the exact-host library allowlist and/or supply an authorized admin session by signing into the preview, then continue read-only exact-origin probes. This report does not claim the live playback issue is fixed. Nothing published/deployed.