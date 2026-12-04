<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Team access uses protected memberships, transactional grants and shared permission guards; legacy roles stay effective only before approved cutover. Why: shared live access must not break during rollout.
- Users imported from the previous Replit app go into server-only `public.legacy_users` and are linked to a Cloud account on first verified Google sign-in by email. Why: keeps original IDs/roles without trusting the client.
- LMS operations use authenticated TanStack server functions and transactional database functions for approval, redemption, device registration, and progress; RLS scopes reads and admin writes. Why: concurrency and permission rules must survive direct API calls.
- Playback and progress authorize via *_v2 RPCs: signed-in identity, active enrollment, published ready lesson, fresh automated video check; device RPCs stay only as deprecated rollback. Why: owner approved device-free access; Google sign-in does not stop sharing.
- Public media and prices may be unavailable until approved; course playback stays unavailable until a private signed-streaming provider is configured. Why: never expose permanent lesson URLs or invent production offers.
- Temporary stock footage is a separate public sample player, never a paid lesson or a substitute for signed course streaming. Why: enable sample playback without weakening enrollment and device controls.
- Hash-stored codes are delivered once to the admin for manual forwarding; replacing an unused code invalidates its previous value. Why: recover failed delivery without storing readable codes.
- Redemption attempt limits are persisted and enforced inside the locked database transaction; failures return null instead of raising after counting. Why: direct calls and rolled-back failures must not bypass the limiter.

- Payment availability is computed by a shared readiness rule and independently enforced in the order transaction; approving a price is explicit and changing it clears approval. Why: temporary offers or incomplete receiving details must never open payment collection.
- Browser profile updates are limited to display_name and revoked device checks cover every token in the same authenticated session. Why: identity spoofing and token rotation must not bypass trusted account/session boundaries.
- Mutating integration checks require explicit opt-in; default verification uses the current injected session for read-only checks only. Why: preserve real users and financial/access records during audits.
- Key AuthProvider by immediate child route; serialize the initial no-SSR document boundary through router dehydrate/hydrate. Why: redirects before hydration must not replace server markup; public SSR stays intact.
- Auth identity transitions cancel and clear Query caches before exposing the new account; same-account token refresh preserves cache. Why: unscoped query keys must not leak previous-account records.
- Track cache identity per QueryClient and establish it in browser route guards before child loaders; auth-provider remounts reuse that identity. Why: initial-session cleanup must not cancel the same account's in-flight route reads.
- Learning selection uses validated published-ready lesson IDs in the URL and unfinished progress as fallback; no device UI. Why: safe refresh/resume without weakening server authorization.
- Launch readiness uses fresh admin-only read-only probes of every published lesson mapping and current-site allowance; demo configuration is distinct from client launch acceptance. Why: provider key presence, random library videos, or test payments cannot establish production readiness.
- Signed-in demo payment previews use static mock copy, not privileged reads of draft settings, and contain no payment controls. Why: unpublished receiving instructions must remain admin-only.
- Agent integrations expose bounded read-only catalog and caller-owned learning tools via OAuth with a client claim and RLS; browser tools stay in their owning screens with static telemetry. Why: integrations must not bypass payment, device, administration or privacy controls.
- Google OAuth returns through public /auth with a canonical local next path, then resumes consent after session hydration. Why: protected callbacks and unsafe return paths lose authorization or permit external redirects.
- Bunny health uses an authenticated admin-only RPC and server-only read-only helper returning sanitized status, never provider bodies or credentials; health does not enable playback. Why: configuration diagnostics must not disclose keys or bypass enrollment/device gates.

- Lesson videos upload browser-to-Bunny via official presigned TUS; admin-only server functions create the draft lesson (idempotent request id, default module), the provider video and its encrypted mapping, and sign uploads only for that GUID. Why: API/token keys never reach the browser and large files never pass through workers.
- Playback and publishing are gated by an automated, read-only provider probe (unsigned/expired denied, signed allowed, foreign referrer and direct media denied) recorded server-side and refreshed automatically; manual attestations never unlock playback. Why: security must hold without recurring human checkboxes and must fail closed.
- New lessons use only the direct upload form; video polling includes stale unconfigured lessons and ready automatic drafts, checks mapping library, and surfaces failures without claiming saved status. Why: reloads and failed security probes must not strand videos or silently misreport readiness.
- Existing-library assignment uses a locked insert-only draft RPC (same video is a no-op); lesson-specific admin verification probes the exact encrypted mapping without persisting results or issuing player URLs. Why: preserve existing mappings and verify configuration without bypassing student access or publishing.
- Server-side fetch calls use redirect: 'manual' (never 'error'). Why: Cloudflare Workers reject 'error', which made every live Bunny call fail while the dev server worked.

- Student/admin sign-in UI is email+password with signup code verification (verifyOtp type signup) and /reset-password recovery; never use passwordless signInWithOtp, and keep the Google provider enabled until existing Google-only users have set passwords. Why: existing accounts must keep the same user ID, roles and enrollments.
- Auth emails use the managed scaffold handler with all six action types; signup renders the provider token, recovery preserves its secure URL, and shared email-safe brand tokens mirror the app. Why: code verification must match the signup UI without hand-rolling delivery or verification.
- Company copyright is explicit editorial content, never a module-evaluation clock read. Why: the Worker can expose epoch time at module load, producing different server/browser footer text and hydration recovery.
- App-email templates use the managed registry and authenticated preview only; the one-off delivery test fixes its recipient and uses a rasterized public brand asset, with no app send endpoint. Why: dashboard testing must not expose arbitrary sending or unreliable SVG email images.
- Announcements are central, enrollment-independent authenticated reads with self-only receipts and admin/RLS writes; explicit login intent plus session ID and cross-tab Web Locks claims drives popups, not read state. Why: refresh/recovery/token events must never reopen broadcasts or leak private receipts.
- Popup eligibility follows the keyed outlet's route identity, and visible commits occur inside guarded Web Locks claims. Why: departing auth trees or cancelled refetch effects must not consume unseen login popups.
- Admin announcement saves send only empty shared-room refresh hints; clients throttle and re-read authenticated feeds, with ref-counted room teardown. Why: RLS hides archive updates from student postgres subscriptions; hints never grant access or carry private data.
- Public loading/query/import rules live in src/components/home/AGENTS.md. Why: public render must not await data/auth; protected guards retain cache isolation.
- Refused admin addresses render AdminDenied (caller's own permitted menu plus Sign out, no protected content), and Overview to-do links are filtered by canOpenRoute. Why: staff with a narrow permission must never hit a dead end or be offered a page they cannot open.
