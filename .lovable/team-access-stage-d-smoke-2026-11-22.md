# Stage D post-activation smoke (2026-11-22 ~16:58 UTC) — read-only

Public live (lms.aitoolsbydavid.space), real headless Chromium, 390 & 1280:
- / , /courses, /about, /auth: render with branded content, no console errors. PASS.
- /admin, /admin/team signed-out: redirect to /auth, sign-in page shown (not blank). PASS.
- Separate issue: React #418 hydration warning on signed-out protected redirects (pre-existing, also seen before activation). Not caused by activation.

SQL (read-only): admin access uses lms_has_permission (37 policies); retained non-permission public/self rules: published courses/modules/lessons/CMS/settings (anon+auth), own profile read/update, own unsubmitted receipt delete; owner rules (user_id=auth.uid()) kept inside orders/enrollments/progress/watch/receipts policies.

BLOCKED (no genuine sessions; no resets/simulated logins): Super Admin real sign-in + Team Access management; zero-grant staff real-session denial via UI/direct API.
No DB/auth/code/role/grant changes, no publish/rollback.
