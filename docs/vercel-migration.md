# Vercel + external Supabase migration runbook

Status: **preparation only**. Nothing in this guide has been executed against a live system. The Lovable build and the published site are unchanged; the Vercel target is opt-in.

Do not start until the owner approves a migration window. Every step marked **LIVE** changes a shared system.

## 1. What exists in the repo

| Piece | Where | Notes |
| --- | --- | --- |
| Opt-in build switch | `vite.config.ts` (`LMS_DEPLOY_TARGET=vercel`) | Unset → default Lovable build. Inside a Lovable build the platform pins its own target, so the switch cannot change a Lovable publish. |
| Build command | `bun run build:vercel` | build-phase preflight → `vite build` (Nitro `vercel` preset) → output verification. |
| Vercel project file | `vercel.json` | `framework: null`, install with the frozen `bun.lock`, build with the command above. Output is read from `.vercel/output` (Build Output API v3). |
| Environment contract | `scripts/vercel/env-spec.mjs`, `.env.vercel.example` | Names only. A test keeps template and contract in step. |
| Preflight | `bun run vercel:preflight [--phase=build\|runtime\|all] [--env-file=…]` | Prints names and problems, never values. Fails on missing variables, browser/server backend mismatch, non-https URLs, and any server secret behind a `VITE_` name. |
| Output check | `bun run vercel:verify` | Checks `config.json` v3, static-first routing, the Node SSR function, assets, and scans every output file for server secrets. |
| Smoke test | `bun run vercel:smoke https://<host>` | GET-only, signed out. Health, SSR titles, 404, signed-out protected paths, OAuth metadata. |

Runtime on Vercel is one Node function (`functions/__server.func`, `nodejs24.x`, streaming) plus static files. Server code already avoids Worker-only APIs; `redirect: 'manual'` fetches behave the same on Node.

## 2. Environment variables

Build time (public, inlined into browser code): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` (optional).

Runtime, public: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `BUNNY_STREAM_LIBRARY_ID`.

Runtime, server secrets (mark Sensitive, never `VITE_`): `SUPABASE_SERVICE_ROLE_KEY`, `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_KEY`.

Lovable-only (no equivalent on Vercel): `LOVABLE_API_KEY`, `LOVABLE_SEND_URL`, `LOVABLE_CRON_SECRET` — see §7.

Rules:
- The `VITE_` pair and the runtime pair must name the **same** backend. A change to a `VITE_` value needs a rebuild.
- `BUNNY_STREAM_TOKEN_KEY` must be copied unchanged. It signs player links **and** is the key that decrypts `lesson_bunny_videos.encrypted_video`. A different key makes every stored lesson mapping unreadable.
- Set Production and Preview environments separately. Do not give Vercel Preview deployments production secrets unless previews are access-protected.

## 3. Two different moves — decide first

### Path A — host on Vercel, keep the current Lovable Cloud backend
- **Blocked today.** Five server modules need the admin key (`src/lib/lms.functions.ts`, `bunny.functions.ts`, `bunny-lessons.functions.ts`, `student-lesson-cover.functions.ts`, via `client.server.ts`). Lovable Cloud does not hand out its service role key, so `SUPABASE_SERVICE_ROLE_KEY` cannot be set on Vercel.
- Without it, public pages, sign-in and RLS-scoped reads would work, but playback, video admin, lesson covers and receipt handling would fail.
- Auth emails would still be delivered through the Lovable-published app's `/lovable/email/auth/webhook`, so the Lovable publish would have to stay online.
- Use Path A only as a signed-out rehearsal of the Vercel build (what §9 "local evidence" did).

### Path B — host on Vercel and move to a separate Supabase project
- The supported path. Needs a full database export/restore, storage copy, auth and email reconfiguration (§4–§7).
- User IDs must survive the move: the two pinned Super Admin UIDs are written into database functions (`0020`, `0021`), and roles, enrollments, grants and progress all key on `auth.users.id`.

## 4. Database (Path B)

Current live shape (read-only inventory, 8 Dec 2026): 28 applied migrations (`0000`–`0027`), 28 public tables, 55 public policies, 9 storage policies, 1 app trigger on `auth.users`, realtime publication contains `announcements`, extensions `pgcrypto`, `uuid-ossp`, `supabase_vault`, `pg_stat_statements`.

1. **LIVE (read)** Export: Lovable → More → Database → Manage → Settings → Export project data. The archive is a PostgreSQL custom-format `.backup` and includes `auth` accounts with password hashes. One export per 24 h. Storage files are **not** included.
2. Create the destination Supabase project (same region class, PostgreSQL 16+ tools for `pg_restore`).
3. Rehearse on a throwaway project first. Restore with `pg_restore`, not `psql`. The archive contains managed schemas (`auth`, `storage`), so restore selectively: `auth.users` + `auth.identities` rows, then schema `public`, then `drizzle.__drizzle_migrations`.
4. If you rebuild the schema from `drizzle/migrations/*.sql` instead of restoring it, apply the files in journal order and note the order-sensitive facts found when loading them into a clean PostgreSQL (`tests/local-stack/up.sh`):
   - Buckets are **not** created by any migration. Create all three (§5) before `0014`, which checks that `lesson-covers` exists and is private.
   - `0000` installs `on_auth_user_created` on `auth.users`. Importing users **after** it fires the trigger per row (creates `profiles` and a `student` role, links `legacy_users`). Import users first, or expect the trigger rows and restore `public` data over them.
   - `0021` expects the two pinned owner accounts to exist in `auth.users`, their rows in `team_super_admins`, and a `team_access_config` row; `0023` expects Team Access enabled. A data restore satisfies both; an empty schema build does not.
   - `0018` adds `announcements` to the `supabase_realtime` publication, which must exist (it does on Supabase).
5. Verify before any switch: row counts per public table, `auth.users` count, sequence values, the 55 + 9 policies, function grants (`anon` must not execute admin RPCs), and that `redeem_codes.code_hash` is still unreadable to `authenticated`.
6. Regenerate `src/integrations/supabase/types.ts` only if the schema differs; it should not.
7. Run the isolated suites against nothing live: `bun run test` (PGlite and mocked) — they do not need the new project.

## 5. Storage (Path B)

| Bucket | Public | Size limit | Used for |
| --- | --- | --- | --- |
| `course-covers` | yes | 5 MB | Catalogue images (public URLs are stored in `courses.thumbnail_url`). |
| `lesson-covers` | no | 5 MB | Lesson covers, served through signed URLs by server functions. |
| `payment-receipts` | no | 10 MB | Retired receipt uploads; history kept. New uploads are gated by migration `0027`. |

- Create the buckets with the same ids, visibility and limits **before** applying storage policies.
- Copy objects keeping the exact object paths: policies check owner folder and extension, and tables store paths.
- `courses.thumbnail_url` holds absolute URLs on the old backend host. After the copy, rewrite the host in those rows (**LIVE** data change, needs approval) or covers break when the old backend is retired.
- Re-check the 9 storage policies, including the `0027` upload gate in both states of `payment_instructions`.

## 6. Auth and redirects

- Sign-in is email + password with a sign-up **code** (`verifyOtp` type `signup`) and `/reset-password` recovery. Keep "Confirm email" on, no anonymous sign-ups, no auto-confirm.
- Keep the Google provider enabled until Google-only users have set a password. On a separate Supabase project this needs the owner's own Google OAuth client; the Lovable-managed Google sign-in does not move. The UI shows no Google button.
- Site URL: the production origin. Redirect allow-list: `<origin>/auth`, `<origin>/reset-password`, plus each Vercel preview origin you intend to test sign-in on. Code uses `window.location.origin`, so no code change is needed.
- `src/lib/access-grants.ts` hard-codes `LMS_PUBLIC_URL = https://lms.aitoolsbydavid.space` for the Viber reply. Keep the domain, or change that constant in the same release.
- Sessions do not carry over: every user signs in again once. Passwords carry over with the export.
- Agent integration: `/mcp`, `/.well-known/oauth-protected-resource` and `/.lovable/oauth/consent` rely on the backend's OAuth server settings. Reconfigure them on the new project or disable the route; they are not needed for students.

## 7. Email

- Today, auth emails are rendered by `/lovable/email/auth/webhook` and sent by Lovable's managed email service, verified with `LOVABLE_API_KEY`. That service is tied to the Lovable project and is **not** available to an external Supabase project.
- On Path B choose a sender before cutover: Supabase custom SMTP with the project's email templates is the smallest change. The sign-up template must print the code (`{{ .Token }}`), and recovery must link to `/reset-password`. Template sources live in `src/lib/email-templates/`.
- Sender domain DNS (SPF/DKIM) must be set up for the new sender. No DNS was changed in preparation.
- `/lovable/email/*` routes can stay in the build; without `LOVABLE_API_KEY` they cannot verify or send anything.
- No scheduled job exists today; `LOVABLE_CRON_SECRET` is unused by any route.

## 8. Bunny Stream

- **Signing:** player links are SHA-256 token links valid 30 seconds, produced server-side by `src/lib/bunny-video.server.ts`. Keep the 30-second lifetime and the known finding (a link stays valid up to 30 s after access is revoked).
- **Allowed referrers:** add the Vercel production host (and any preview host used for playback tests) to the Bunny library's allowed domains **before** cutover. The automated probe sends the request `Origin` as referrer and reports `siteAllowed=false` otherwise; playback and publishing stay closed until a fresh probe passes. Do not remove the current host until rollback is no longer needed.
- **Uploads:** browser-to-Bunny presigned TUS. The server signs per video GUID with the API key; no file passes through Vercel, so function body and duration limits do not apply to uploads.
- **Webhooks:** none. Encoding status is polled by admin server functions. Nothing to re-point.
- **Probe duration:** the security probe makes several sequential requests with 10 s timeouts. Set the Vercel function `maxDuration` high enough (60 s is safe) if the plan's default is lower.
- **Never** delete Bunny videos or lessons, and use no paid Bunny resources during rehearsal.

## 9. Cutover order (Path B)

1. Rehearse §4–§8 on a throwaway Supabase project and a Vercel **preview** deployment. Run `vercel:preflight`, `build:vercel`, `vercel:smoke <preview-url>`.
2. Announce a short maintenance window. Stop admin edits.
3. **LIVE** Final export → restore → storage copy → verification (§4, §5).
4. **LIVE** Set production env on Vercel, deploy, run `vercel:smoke <vercel-url>`, then signed-in checks with a QA student and a QA staff account: sign in, My courses, playback of one lesson, progress, Grant access (QA-only), Team/System refusal for staff.
5. **LIVE** Point DNS for `lms.aitoolsbydavid.space` at Vercel only after step 4 passes. Keep TTL low beforehand.
6. Keep the Lovable project, its published site and the original backend untouched for the rollback period.

## 10. Rollback

- **Before DNS switch:** nothing to roll back; delete the Vercel deployment.
- **After DNS switch:** point DNS back to the Lovable host. The original backend is unchanged, so the old site works at once. Anything written to the new backend in between (sign-ups, grants, progress) exists only there: either re-enter it or accept the loss — decide this before cutover and keep the window short.
- **Repo:** unset `LMS_DEPLOY_TARGET` (default) to build for Lovable. Removing the target entirely means deleting `vercel.json`, `scripts/vercel/`, `.env.vercel.example`, the `*:vercel` scripts and the three lines in `vite.config.ts`.
- **Bunny:** leave both hosts in the allowed-domains list until rollback is retired.

## 11. Open blockers

1. Path A cannot run server features: no service role key from Lovable Cloud.
2. Email sender for the new backend is undecided (§7).
3. Google OAuth client for the new backend, if Google must stay enabled (§6).
4. No Vercel project, no destination Supabase project and no real Vercel deployment exist yet; `vercel:smoke` has only run against a local start of the Vercel build and against the Lovable-published site.
5. Signed-in behaviour of the Vercel build is unverified.
6. `courses.thumbnail_url` host rewrite needs an approved data change (§5).
7. Nitro v3 is a beta release (`3.0.260603-beta`); pin it and re-run `build:vercel` after any dependency update.
