# Workspace-move health audit (read-only) and next steps

## Directly verified now
- Site is published publicly at codebase-new-home-journey.lovable.app, last published 2026-11-21 05:37 UTC, no unpublished changes (live site = latest code).
- No custom domain is connected to this project. DNS cannot be checked until one is connected.
- Backend (database and sign-in) is up and healthy.
- Database: 1 progress record still exists (the old manual record kept); the new watch-progress table from change 0017 exists.

## Evidence from code and earlier reports (not re-run today)
- Manual "Mark as Complete/Incomplete" buttons are gone from student pages.
- Automatic save/resume of video position is in place.
- 90% real forward watching + end of video = Completed; student status and course percent; admin "Student progress" section per course.
- Last recorded test run: all passing with one intentional skip; build OK. No new tests run today.

## Not tested / open
- No real end-to-end test with a real student (no approved test student).
- One open security warning: access removal takes up to 30 seconds to stop video.
- Not checkable by me: who owns the project, member publish rights, workspace connections, saved keys and Google sign-in settings after the move.

## What the owner should do (priority)
1. Juvion (workspace owner/admin): confirm Lucky7 may publish; members may not have publish rights.
2. Check Project Settings → Secrets still holds the video provider keys; then play one lesson on the live site.
3. Sign in with Google on the live site once to confirm sign-in still works.
4. If using a custom domain (e.g. onlinelearning.ccone.app): an admin connects it in Project Settings → Domains and adds the DNS records shown there; then add that address to Google sign-in allowed addresses.
5. Approve a test student to run the real end-to-end test.
6. Decide on the 30-second security warning (accept or redesign).
