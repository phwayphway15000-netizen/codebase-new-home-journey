# Button-only receipts and Phase 6 review — 2026-11-19

## Scope and result
Preview-only receipt correction complete; Phase 5 preserved. Phase 6 read-only audit complete within the non-mutating scope, with three small presentation corrections. No publication, database/schema changes, provider changes, real record mutations or security finding suppression.

## Root cause and edits
- `src/components/academy/ReceiptPreview.tsx`: an IntersectionObserver previously fetched a signed link when the thumbnail approached the viewport. Replaced with a View receipt trigger. Private image state now exists only in the mounted open dialog; close unmounts it, ignores late responses, and restores trigger focus through Radix. Each reopening/retry requests a fresh link using the unchanged authenticated `getReceipt` (60-second lifetime). Image loading is announced until delivery completes; request/image failure clears content and exposes Retry. PDF fallback remains inside the open dialog. No image links outside the dialog; no image prefetch.
- `src/components/academy/StudentPages.tsx`: removed thumbnail grid column; retained all approved/unredeemed, redeemed-active, expired/revoked and unknown-state actions. Renders View receipt only when receipt_path exists.
- `src/components/academy/ReceiptPreview.test.tsx`: six focused tests: before-click/remount no request or image; open/close/focus/fresh reopen; request failure and retry; image loading/failure; late response after close; PDF lifecycle.
- `src/components/academy/AdminPages.tsx`: confirmed axe violation from tablist containing ordinary buttons. Changed to a labeled group of pressed-state buttons, retaining every status filter. Removed the unverifiable static claim “App remains unpublished” from acceptance copy. Phase 5 overview, shortcuts and confirmations unchanged.
- `src/routes/_authenticated/admin.students.tsx`: removed stale device-controls description; existing unique route metadata preserved.
- `roadmap.md`: tracks this correction and Phase 6 separately; old thumbnail request marked superseded. Standing button-only preference saved to project memory. No new architectural module; root AGENTS remains unchanged at its size budget.

## Validation
- Baseline: 188 tests pass / 1 intentionally skipped. Final: 194 pass / 1 intentionally skipped; 33 passing test files. Automatic production-build/type diagnostics: latest build OK (10:14:53 UTC). No manual build/typecheck executed because the platform owns those checks.
- Existing injected signed-in account with a real stored DEMO receipt: 320/390/768/1280 checks all pass. No history img or receipt-storage request before click across hard refresh; image loads after click; close removes content; trigger regains focus; reopening requests fresh private access; no horizontal overflow and dialog within viewport.
- Controlled browser image-request failure shows the error and Retry; removing interception and retrying loads the existing receipt. No real data changed.
- Read-only route audit at 390/1280: homepage, catalog, Strategy detail, About, How it works, FAQ, Terms, Privacy, dashboard, My courses, Payments, Redeem, legacy Devices redirect, admin overview/courses/payments/codes/students/homepage/settings. No horizontal overflow or page exceptions. Phase 5 empty To do today state visible unchanged.
- Axe WCAG A/AA checks: only confirmed violation was admin filter semantics; after fix admin Payments and receipt dialog pass at 390/1280, all other audited screens pass. Filter pressed states tested through Approved/Rejected/All. This is automated checking, not full screen-reader certification.
- Signed-out payments/admin/learn/redeem redirect to auth, no protected iframe. Direct generated getAdmin/getReceipt calls refuse anonymous callers. Cross-account receipt isolation with a second nonadmin session not exercised (current injected session is admin); existing orders and storage policies inspected instead.
- Navigation audit recorded ERR_ABORTED for a departing public-data request and public sample video requests. Receipt checks had no delivery failures; one departing nonreceipt request aborted. Final settled checks had no page exceptions. Do not equate these navigation cancellations with timed-out asset delivery. The image failure in retry testing was deliberately injected.
- Fresh basic security scan: no findings; no deep code analysis performed by that tool. 57 production dependencies have no known vulnerabilities. All 18 application tables report RLS enabled; receipt bucket private, owner-or-admin SELECT; no policy changes.

## Remaining findings and limitations
1. **Release decision required:** existing persisted warning `lov_finding_01b32b4d6cf52ca1` remains active: copied authorized Bunny links can remain usable up to five minutes after access removal. The in-app 30-second fail-closed check does not revoke a copied bearer URL. Neither fixed nor ignored here; fixing architecture is outside UI-only scope. Google sign-in does not prevent sharing.
2. **Client handover blocker:** Payments still shows DEMO receiving information with testing enabled; never treat this as approved real-money collection. Client-approved receiving details, prices, terms and support must be verified before commercial launch. No business-rule changes made.
3. **Student progress limitation:** current LearningPage uses saved progress for lesson fallback but has no verified player-event integration or saveProgress call. Automatic watch-position/completion tracking and Next/Previous are not established; not added speculatively.
4. **Admin receipt error concern:** existing admin drawer reports a fetch failure through toast but can continue showing Loading receipt; its old image/error fallback and stale-link behavior differ from the corrected student dialog. Reported only; broader admin viewer change not required for this focused correction.
5. Real approval/rejection, code delivery/redemption, upload/publish and access removal not exercised; mutating integration test remains deliberately skipped. Due-task rows and actionable confirmation dialogs remain fixture-test evidence because current data offers none without mutation.
6. Actual lesson playback, seek/resume, expiry and revocation on allowed hosted origin, real Google OAuth round-trip, real iPhone/Android/screen-reader usage, Myanmar networks and backup restore not reverified here. Avoid invoking playback auto-refresh in this read-only audit because it can persist a provider-probe record.

## Explicit publish checklist (owner-controlled)
- [ ] Approve this preview correction; inspect View receipt → close → reopen on own phone.
- [ ] Review the outstanding five-minute copied-video warning; explicitly accept the bounded exposure or separately authorize a stronger delivery design.
- [ ] Client supplies/approves real payment, course content, access terms, support and legal information; remove demo receiving information through normal authorized admin workflow.
- [ ] Separately authorize controlled end-to-end payment approval/rejection → delivered code → redemption → enrollment tests and nonadmin cross-account denials; do not mutate real records silently.
- [ ] Verify actual video play/seek/refresh and access removal on allowed preview hostname and Myanmar mobile network; confirm provider protection without weakening allowed domains.
- [ ] Confirm learning progress behavior and backup/recovery expectations with client.
- [ ] Obtain explicit publication approval. Only then update the live app and perform live smoke/security/network checks. No deployment performed in this request.

Rollback for UI changes: restore prior receipt/history/filter presentation from repository history if needed; no database rollback required. Restoring automatic thumbnails would conflict with the owner's standing correction.