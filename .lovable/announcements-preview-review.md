# In-app announcement center — 21 November 2026

## Implemented
- Admin → Announcements: compose title (160 characters), plain-text message (5000), category, optional expiry, draft save, mandatory preview before Publish Broadcast, title search and 20-item pages, edit/unpublish/archive with confirmation and dirty-editor protection.
- Bell in public signed-in navigation and learning/admin workspace headers; unread badge, paginated active history, read status, loading/empty/error/retry. Read changes affect only the caller and never delete broadcasts.
- Latest active announcement appears after explicit password sign-in or signup verification, regardless of prior read state, once per distinct account/session. Initial bootstrap, refresh, token refresh, focus, unchanged-session SIGNED_IN and recovery do not qualify.
- Explicit auth intent is captured before supported login calls; the existing auth subscriber observes completion without replacing auth/cache behavior. Non-secret account/session identifiers persist across provider remounts and Web Locks serialize same-origin tabs. Candidate must match the current session before claiming.
- One central announcement row; no per-account broadcast fan-out, email, SMS, enrollment gate, admin bypass, or unsafe HTML.

## Shared schema safety
- Applied managed additive migration `0018_in_app_announcements.sql`; no changes to existing tables, roles, auth configuration, progress, payment, cover or Bunny behavior.
- New tables have RLS; administrator write policies use existing caller-bound `has_role`. Receipts are self-only and require active published announcement. No DELETE granted by this feature.
- Feed and timestamp functions are SECURITY INVOKER; trigger function EXECUTE revoked from public/anon/authenticated. No SECURITY DEFINER added.
- Realtime publishes only central announcements, not receipts. Callback ignores payload and invalidates caller queries; foreground 60-second revalidation covers unpublish/expiry and cross-tab receipt changes not delivered by realtime. Expiry also schedules exact invalidation. No background polling.
- Readback: **0 announcements, 0 receipts; 10 accounts, 4 enrollments, 2 admin roles**, unchanged from baseline.
- Managed default grants mean anonymous table SELECT is present, but no anonymous RLS policy exists; public read-only probes returned empty arrays. Anonymous feed EXECUTE is denied. Isolated populated tests confirm anonymous data invisibility.

## Validation
- **409 tests passed, 1 existing intentional skip**; 34 new rules/UI/database cases include admin-only writes, self-only receipts, unenrolled/old/new accounts, active visibility, expiry, pagination, limits, plain-text XSS, repeated login/read behavior, stale cross-tab sessions and no refresh popup.
- Latest managed preview build: OK; no compiler diagnostics.
- Actual React notification/admin controls verified with all service/auth/navigation dependencies mocked at 320/390/768/1280: popup, dismiss, bell, mark read, compose, preview and mocked publish confirmation; 44px publish target; no horizontal overflow or page errors. Screenshots reviewed. Browser-only fixture removed after QA; scripts/screenshots remain temporary.
- Content-route metadata inspected; new admin route has distinct Academy title/description and social tags.

## Limits / handover
- **Not published. No real broadcast, receipt, login, account, enrollment or email writes performed for QA.** Isolated/mock verification is not real populated multi-account or realtime E2E.
- Popup fail-closed when Web Locks or localStorage is unavailable, or session ID cannot be read; bell remains usable. Clearing browser storage removes local deduplication; cross-device login has its own session ID.
- Popup is tied to currently supported explicit email/password and signup-verification flows. Any future sign-in/reauthentication method must mark explicit login intent; passive auth events alone are deliberately insufficient.
- Native dismissed popup stays dismissed for its login session; Mark read persists bell status. Dismiss alone does not mark read.
- Safe rollback: revert frontend announcement integration and stop using the additive tables, retaining rows/migration. Do not drop tables or alter existing auth/LMS policies.
- Live populated broadcast and multi-tab/realtime checks require separately approved isolated test data or a verified isolated environment; production release requires owner approval.