# Final MVP pass (client document) — preview result, 2026-12-04

Preview only. Not published. Source document `LMS Ko David.pdf` was NOT available in the workspace; items were implemented from the owner's written summary. Exact Myanmar guidance wording and Messenger/Viber contact details could not be taken from it.

## Student
| Item | State | Evidence |
|---|---|---|
| Payments / Redeem hidden everywhere in student UI (routes and server code kept) | Done | Browser as QA A at 390 and 1280: no such text or link; course page tests |
| Menu = My Courses + All Courses, full labels on mobile | Done | Browser at 390 and 1280 |
| Browse / Back → /courses | Done | All Courses opens /courses; sign-in "Back to courses" → /courses |
| Sign-up requires Viber/phone, saved on profile | Done in code + database | Unit test; browser shows required/invalid messages; no real account created, so the stored value was not observed |
| Existing users unaffected | Done | Column optional; 14 profiles, 0 with phone, none changed |
| No-course dashboard: no 0/0/0, no Continue, Myanmar guidance + contacts above priced courses | Done, wording provisional | Component test only (QA A has a course) |
| With courses: cards + exactly one Continue | Done | Browser: one "Continue learning" at 390 and 1280 |
| Course cards show price + access days (home, catalog) | Done | Browser: "75,000 MMK · 30 days access" |
| Mobile course page: price + enrollment contact directly under title | Done | Browser at 390: positions title 301 < panel 487 < image 905 |
| Active access: Continue learning, no payment CTA | Done | Browser as QA A |
| Dynamic document title | Done | Browser: "AI Marketing Strategy | Collin AI Marketing Academy" |
| /how-it-works rewritten (Page/Viber → email → sign in) | Done | Browser; homepage steps, FAQ, terms and picture guide updated too |

## Admin (isolated tests only — no admin session for a browser check)
| Item | State |
|---|---|
| Four menu items: Overview, Students & Access, Courses & Lessons, Settings; all visible on mobile; sign out in top bar | Done |
| Progress moved into student profile with % | Done (per course, needs existing progress permission) |
| Progress/loading box removed from Courses | Done (the per-course Student progress block) |
| Settings hub: Homepage, Team (Super Admin), Reports, System (Super Admin) | Done |
| Payments, Redeem codes, Announcements hidden from menu, pages kept | Done |
| Overview Grant quick action | Already present, kept |
| Students & Access: search name/email/phone; All Students / Pending Grants tabs; edit/cancel; extend/revoke | Done |

Permission notes: Settings opens for Super Admins and for staff with Homepage or Reports permission; such staff see only their section. Reports still follows the existing Reports permission rather than becoming Super Admin only, to avoid changing the live permission model. Team and System remain Super Admin only.

## Database
One additive change: optional phone on profiles (format-checked), filled by the account-creation step from sign-up data. No existing row changed.

## Tests
650 passed, 1 skipped; build OK.

## Made up / waiting on client
- Myanmar no-course guidance: my own wording as default; owner text can be published in Settings.
- Messenger / Viber contacts: none configured, so the support email button shows instead. Enter them in Settings → System.
