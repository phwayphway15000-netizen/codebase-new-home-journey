# Homepage controls audit (no changes made)

Tested live site and preview at phone (390px) and desktop (1280px). No code, data or publication changed.

## Result: no broken buttons reproduced
- Menu links (Home, All courses, How it works, About): correct pages, 200.
- Browse courses, How it works, Explore courses: scroll to the right section (section top lands at 24px).
- Slide dots and arrows: change slide, wrap around.
- Search, 3 category filters, "Show all courses" reset: correct course counts (1 / 1 / 2).
- View course: /courses/ai-marketing-strategy and /courses/ai-content-creation open; unknown course shows 404.
- Footer links (FAQ, About, How it works, Terms, Privacy, email): all valid.
- /dashboard signed-out redirects to sign-in. No console errors on any run.
- Not tested: clicking Google sign-in through to Google, and the homepage in signed-in state.

## Issues that may feel like "not working" (UX, not bugs)
1. Logo is not clickable (NavigationSection.tsx line 11). Users expect it to go Home.
2. When signed in, the homepage shows only "My learning" with no Sign out (AccountButton.tsx line 38). Sign out exists only inside the student area. The sign-out code in that button (lines 16-19) can never run, and it skips the safe cache-clearing steps used in Workspace.tsx line 14.
3. Search and filter choices are not saved in the address, so Back or sharing resets them (index.tsx lines 37-38).
4. "Start your AI Marketing journey" dark box has no button, though it reads like a call to action (LowerSections.tsx lines 51-60).
5. Student area logo still says "AI MARKETING ACADEMY", not the new brand name (Workspace.tsx line 15).

## Recommended minimal fixes (on approval)
- Wrap logo + name in a link to Home.
- Signed-in homepage: show "My learning" plus a "Sign out" using the same safe steps as Workspace; remove the unreachable branch.
- Add an "Explore courses" button to the dark call-to-action box.
- Update student area brand text.
- Optional: keep search/filter in the address.

## Proposed regression tests
- Logo link points to "/".
- Signed-in account area offers a Sign out action.
- Filter "AI Marketing" shows only the Strategy course; "AI Content" only Creation.
- Every homepage course "View course" link has a real course address (never undefined).

## Next step needed
Please tell me which item the user meant by "not working" (which button, phone or desktop, signed in or not), since nothing failed in testing.
