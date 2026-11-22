# Owner-approved catalogue cleanup

## Exact changes (10 records, in place)

### AI Coding
- Course `7830d122-3788-4497-b86a-cc5e3f32aca3`: description `ဘာညာ` → `Learn AI-assisted coding basics and build simple projects with practical tools.`; thumbnail replaced with the asset pointer's URL `/__l5e/assets-v1/c9abf235-be17-4f2e-8b2b-7aaef84e73be/ai-coding-cover.webp`.
- Module `21b7ec06-f9b7-4d05-81b4-e42021d28547`: `Course1` → `Getting Started`.
- Lesson `0fa6cd38-b6b9-4775-81c0-75752fed8161`: `Lesson 1` → `Introduction to AI Coding`.
- Price 50,000 MMK, access 30 days, slug `coding-ahwgsj`, published/approval settings untouched; lesson duration remains exactly 46 seconds.

### AI Marketing Strategy
- Module `d5e70187-0989-4eb1-9010-a950b83945dd`: `Ai` → `AI Marketing Foundations`.
- Lesson `3a87f8de-41c9-4a1b-aff0-6d31aef3b9b4`: `The one edited` → `Introduction to AI Marketing` (162 seconds).
- Lesson `fabfd915-1e0d-47c1-89c7-7e00957d5a48`: `1` → `Audience Research with AI` (30 seconds).
- Lesson `9cbfc64b-bebb-4115-b544-9d8ef686b678`: `Yuty` → `Campaign Planning` (30 seconds).
- Lesson `634e6f4f-3b08-402d-853c-9ebe4700db40`: `The one` → `Content and Creative with AI` (175 seconds).
- Lesson `a8eaef4c-41f5-47b2-afaa-b8c0e84c8ac8`: `GoGo` → `Measuring and Improving Results` (57 seconds).
- Order, videos, durations, description, price 75,000 MMK and 30-day access unchanged.

### AI Content Creation
- Lesson `b4dded47-112e-4ecf-8e73-8ff2e8d207b8`: `VN20261114_141049` → `Introduction to AI Content Creation` (41 seconds).
- `Marketing 101` (`102d59c5-c318-49bd-b2c1-3f97dc7e1b13`, 200 seconds) untouched, as are course/module settings, cover, description, price 55,000 MMK and 60-day access.

## Execution and preservation
- Official managed data update, exact IDs and old-title guards; returned 1 course, 2 modules, 7 lessons. No schema/RLS changes, no app design/source logic edits, no added/deleted courses/lessons, no provider requests or lesson video changes.
- Existing audit triggers necessarily recorded the ten approved edits; no audit bypass or deletion. These are system-generated logs, not unrelated manual data changes.
- Generated one photorealistic programming course cover with media-cli, resized to 1200×675 WebP, 69,896 bytes; CDN pointer committed at `src/assets/ai-coding-cover.webp.asset.json`. Old cover image retained, not deleted.
- Before/after fingerprints identical: courses excluding description/thumbnail `42a4ab102ee3f6855f3de8c820b57364` (3); modules excluding title `9e6a2d66f4f92ad46ac12e2f097e5376` (3); lessons excluding title `c12b4cbe2a5d6712038ef402a7d39a0e` (8); full encrypted video mappings `79276a5f3ca222ae29df75f56367d67a` (8).
- Other unchanged fingerprints: enrollments `9da8741358cf75dfa384f28e7185e82d` (4), orders `c84493fbfdafd0063defdf006db894c2` (5), auth identity/timestamp snapshot `198a9dfb0a3c0d89a6a5ae26ac429b13` (13), roles `ca7dfa4c91496ca01e72bb838019270d` (16), codes `b36a89cf1ec7cf73462409f968bfb2fb` (6), lesson cover paths `f54cc6d76c3a7d271b9e4652747dcd8c` (1).

## Preview verification
- 16 real browser page checks: /courses and all three course details at 320/390/768/1280. New cover loads and decodes, proper description and all requested curriculum titles appear; exact coding price/access text verified. All details HTTP 200, no page errors, no horizontal overflow.
- Screenshots inspected: coding cover at 390, full coding detail at 320, marketing curriculum at 1280. Prior selector timeout was a test-only mismatch: catalogue image uses decorative alt, so selected its actual asset URL; rerun passed with no app code change.
- Existing course image, catalogue and responsive-image tests: 11 passed. Harness build OK at 2026-11-22T05:49:11Z.
- No publish/deploy. Preview and published site share content storage, so approved content changes may appear on current site when its cache refreshes; previous loading-fix code still awaits separate publication approval.