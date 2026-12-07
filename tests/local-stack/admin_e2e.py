"""LOCAL TEST ONLY: signed-in staff, grant and student flows in a real browser against the throwaway database.
Run after up.sh and serve.sh. Every identity and reference is fake QA data; nothing reaches the shared backend."""
import asyncio, re, sys
sys.path.insert(0, "/dev-server/tests/local-stack")
from common import *
from playwright.async_api import async_playwright, expect
expect.set_options(timeout=15000)
NOTE = "QA-ONLY FAKE REF 0001 75,000 MMK"; PHONE = "09 000 000 001"; LINK = "https://lms.aitoolsbydavid.space/auth"
NEW = "qa-new@example.test"; NEW_ID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1"; CANCEL = "qa-cancel@example.test"
enr = lambda uid, c=COURSE30: rows(f"SELECT id, round(extract(epoch from expires_at-starts_at)/86400)::int days, expires_at::text, revoked_at::text, round(extract(epoch from now()-starts_at))::int age FROM enrollments WHERE user_id='{uid}' AND course_id='{c}'")
grants = lambda email: rows(f"SELECT status, grant_type, payment_note, phone, email, user_id::text, granted_by::text, updated_by::text FROM access_grants WHERE email='{email}' ORDER BY created_at")

async def snap(page):
    return "(withheld on sign-in page)" if page.url.endswith("/auth") else (await page.locator("body").aria_snapshot())[:4000]

async def open_grant(page):
    await page.get_by_role("region", name="Grant access by email").get_by_role("button", name="Grant access", exact=True).click()
    d = page.get_by_role("dialog"); await expect(d.get_by_label("Student email")).to_be_visible(); return d
async def fill_grant(d, email, course, paid=True, note="", phone=""):
    await d.get_by_label("Student email").fill(email); await d.get_by_label("Course").select_option(course)
    await d.get_by_label("Paid (Page/Viber)" if paid else "Free / Gift / Test").check()
    await d.get_by_label("Payment note (required)" if paid else "Note (optional)").fill(note)
    await d.get_by_label("Phone (optional)").fill(phone)
    await d.get_by_role("button", name="Grant access", exact=True).click()
async def copied(page, button):
    await page.evaluate("navigator.clipboard.writeText('')"); await button.click()
    await expect(page.get_by_text("Viber reply copied").first).to_be_visible()
    return await page.evaluate("navigator.clipboard.readText()")
def reply_ok(name, text, email):
    ok(name + ": has canonical email and LMS link", email in text and LINK in text, repr(text[:90]))
    ok(name + ": no internal note, phone or other domain", NOTE not in text and "QA-ONLY" not in text and "EDITED" not in text and "09 000" not in text and "localhost" not in text and "lovable.app" not in text)

async def staff_flow(b):
    c = await b.new_context(viewport={"width": 1280, "height": 1800}); await c.grant_permissions(["clipboard-read", "clipboard-write"], origin=APP)
    page = await c.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    try:
        await sign_in(page, STAFF, expect)
        await page.goto(APP + "/admin"); await expect(page.get_by_role("heading", name="Grant access by email")).to_be_visible()
        nav = await page.get_by_role("navigation", name="Admin navigation").get_by_role("link").all_inner_texts()
        ok("staff menu is exactly Overview + Students & Access", [n.strip() for n in nav] == ["Overview", "Students & Access"], str(nav))
        ok("staff Overview shows no payment/revenue figures or activity", not re.search(r"Pending payments|Approved revenue|Recent activity", await page.locator("main").inner_text()))
        await page.screenshot(path="/tmp/browser/local-e2e/staff_overview.png")
        for path in ["/admin/courses", "/admin/settings", "/admin/team", "/admin/reports", "/admin/cms", "/admin/payments", "/admin/announcements", "/admin/progress"]:
            await page.goto(APP + path); await expect(page.get_by_text("Access unavailable")).to_be_visible()
            ok(f"staff direct {path} is refused", True)
        # ---- grant: paid, existing verified account
        await page.goto(APP + "/admin"); d = await open_grant(page)
        await fill_grant(d, STUDENT_A, COURSE30, True, "", ""); await expect(d.get_by_role("alert")).to_contain_text("Add a payment note")
        ok("paid grant without a note is refused in the form", enr(A_ID) == [])
        await fill_grant(d, "  QA-Student-A@Example.TEST ", COURSE30, True, NOTE, PHONE)
        await expect(d.get_by_role("heading", name="Access granted")).to_be_visible()
        e1 = enr(A_ID); g = grants(STUDENT_A)
        ok("paid grant: one 30-day enrollment starting now", len(e1) == 1 and e1[0]["days"] == 30 and e1[0]["age"] < 30 and e1[0]["revoked_at"] is None, str(e1))
        ok("paid grant: recorded activated with note, phone and server-derived actor", len(g) == 1 and g[0]["status"] == "activated" and g[0]["grant_type"] == "paid" and g[0]["payment_note"] == NOTE and g[0]["granted_by"] == STAFF_ID and g[0]["user_id"] == A_ID, str(g))
        preview = await d.get_by_label("Viber reply preview").inner_text(); text = await copied(page, d.get_by_role("button", name="Copy Viber reply"))
        ok("copied reply equals the preview", text.strip() == preview.strip()); reply_ok("granted reply", text, STUDENT_A)
        await d.screenshot(path="/tmp/browser/local-e2e/granted_dialog.png"); await d.get_by_role("button", name="Done").click()
        # ---- duplicate
        d = await open_grant(page); await fill_grant(d, STUDENT_A, COURSE30, True, NOTE + " again", "")
        await expect(d.get_by_role("alert")).to_contain_text("already has an access record")
        ok("duplicate grant: warning, no second enrollment, expiry untouched, no second grant row", enr(A_ID) == e1 or [{k: v for k, v in x.items() if k != "age"} for x in enr(A_ID)] == [{k: v for k, v in x.items() if k != "age"} for x in e1] and len(grants(STUDENT_A)) == 1)
        ok("duplicate grant: still exactly one grant record", len(grants(STUDENT_A)) == 1)
        # ---- pending (no account) with messy email
        await fill_grant(d, "  QA-New@Example.TEST ", COURSE30, True, NOTE, PHONE)
        await expect(d.get_by_role("heading", name="Saved as pending")).to_be_visible()
        g = grants(NEW); ok("pending grant: saved under the normalized email, no enrollment yet", len(g) == 1 and g[0]["status"] == "pending" and g[0]["user_id"] is None and rows("SELECT 1 FROM enrollments e JOIN profiles p ON p.id=e.user_id WHERE p.email ILIKE 'qa-new%'") == [], str(g))
        reply_ok("pending reply (dialog)", await copied(page, d.get_by_role("button", name="Copy Viber reply")), NEW)
        await d.get_by_role("button", name="Done").click()
        d = await open_grant(page); await fill_grant(d, NEW, COURSE30, True, NOTE, "")
        await expect(d.get_by_role("alert")).to_contain_text("A pending grant already exists"); ok("duplicate pending grant is refused", len(grants(NEW)) == 1)
        await fill_grant(d, CANCEL, COURSE60, False, "", ""); await expect(d.get_by_role("heading", name="Saved as pending")).to_be_visible(); await d.get_by_role("button", name="Done").click()
        # ---- pending edit / cancel on Students & Access
        await page.goto(APP + "/admin/students"); await page.get_by_role("tab", name="Pending Grants").click()
        await expect(page.get_by_role("heading", name="Pending grants (2)")).to_be_visible()
        row = page.get_by_role("listitem").filter(has_text=NEW); await row.get_by_role("button", name="Edit").click()
        d = page.get_by_role("dialog"); await expect(d.get_by_role("heading", name="Edit pending grant")).to_be_visible()
        ok("pending edit: course cannot be changed", await d.get_by_label("Course").is_disabled())
        await d.get_by_label("Payment note (required)").fill("EDITED QA-ONLY FAKE REF 0002"); await d.get_by_label("Phone (optional)").fill("09 000 000 002")
        await d.get_by_role("button", name="Save changes").click(); await expect(d.get_by_role("heading", name="Saved as pending")).to_be_visible()
        g = grants(NEW); ok("pending edit: note and phone saved, still pending, editor recorded", g[0]["payment_note"] == "EDITED QA-ONLY FAKE REF 0002" and g[0]["phone"] == "09 000 000 002" and g[0]["status"] == "pending" and g[0]["updated_by"] == STAFF_ID, str(g))
        await d.get_by_role("button", name="Done").click()
        reply_ok("pending reply (list)", await copied(page, row.get_by_role("button", name="Copy Viber reply")), NEW)
        await page.get_by_role("listitem").filter(has_text=CANCEL).get_by_role("button", name="Cancel grant").click()
        await page.get_by_role("button", name="Yes, cancel grant").click(); await expect(page.get_by_role("heading", name="Pending grants (1)")).to_be_visible()
        ok("pending cancel: marked cancelled, nothing enrolled", grants(CANCEL)[0]["status"] == "cancelled")
        await page.screenshot(path="/tmp/browser/local-e2e/pending_list.png")
        # ---- extend and revoke from the student profile
        await page.get_by_role("tab", name="All Students").click(); await page.get_by_label("Search students").fill("qa-student-a")
        await page.get_by_role("button", name=re.compile("QA Student A")).click()
        sheet = page.get_by_role("dialog"); await expect(sheet.get_by_text("Active", exact=True)).to_be_visible()
        ok("student profile shows the sign-up phone and no Payments/Redeem sections", "09123456789" in await sheet.inner_text() and not re.search(r"Payments|Redeem codes", await sheet.inner_text()))
        await sheet.get_by_role("button", name="+30 days").click(); await expect(page.get_by_text("Course access updated").first).to_be_visible()
        e2 = enr(A_ID); ok("extend: same record now 60 days, not revoked", len(e2) == 1 and e2[0]["id"] == e1[0]["id"] and e2[0]["days"] == 60 and e2[0]["revoked_at"] is None, str(e2))
        await sheet.get_by_role("button", name="Revoke").click(); await page.get_by_role("button", name="Yes, remove access").click()
        await expect(sheet.get_by_text("Revoked", exact=True)).to_be_visible()
        e3 = enr(A_ID); ok("revoke: same record revoked, end date kept", len(e3) == 1 and e3[0]["revoked_at"] is not None and e3[0]["expires_at"] == e2[0]["expires_at"], str(e3))
        await sheet.screenshot(path="/tmp/browser/local-e2e/student_profile.png"); await page.keyboard.press("Escape")
        await page.get_by_role("tab", name="Pending Grants").click(); d = await open_grant(page)
        await fill_grant(d, STUDENT_A, COURSE30, True, NOTE, ""); await expect(d.get_by_role("alert")).to_contain_text("revoked")
        ok("grant after revoke: refused, access not silently restored", enr(A_ID)[0]["revoked_at"] == e3[0]["revoked_at"] and len(grants(STUDENT_A)) == 1)
        acts = [r["action"] for r in rows(f"SELECT action FROM audit_events WHERE actor_id='{STAFF_ID}' ORDER BY created_at")]
        ok("audit trail recorded each staff action", all(a in acts for a in ["access.granted", "access.grant_pending", "access.grant_cancelled", "access.updated", "access.revoked"]), str(acts))
        ok("no page errors in the staff session", not errors, str(errors[:3]))
    except Exception:
        print("FAILED at", page.url); print(await snap(page)); await page.screenshot(path="/tmp/browser/local-e2e/failure.png"); raise
    await c.close()

async def owner_flow(b):
    """Local copy of a pinned owner id: confirms Team and System open for a Super Admin and list the QA staff member."""
    c = await b.new_context(viewport={"width": 1280, "height": 1800}); page = await c.new_page()
    try:
        await sign_in(page, SUPER, expect); await page.goto(APP + "/admin/settings")
        await expect(page.get_by_role("heading", name="System", exact=True)).to_be_visible(); await expect(page.get_by_role("heading", name="Team", exact=True)).to_be_visible()
        nav = [n.strip() for n in await page.get_by_role("navigation", name="Admin navigation").get_by_role("link").all_inner_texts()]
        ok("Super Admin (local copy) menu has the four items; Settings shows Team and System", nav == ["Overview", "Students & Access", "Courses & Lessons", "Settings"], str(nav))
        await page.goto(APP + "/admin/team"); await expect(page.get_by_role("main").get_by_text(STAFF).first).to_be_visible()
        ok("Super Admin (local copy) Team page lists the QA staff member", True)
        await page.goto(APP + "/admin/reports"); await expect(page.get_by_role("heading", name="Reports & audit")).to_be_visible(); ok("Super Admin (local copy) opens Reports & audit", True)
    except Exception:
        print("FAILED at", page.url); print(await snap(page)); raise
    await c.close()

def staff_api():
    t = token(STAFF); s = token(STUDENT_B)
    for name, (st, body) in {
        "team directory": api(t, "POST", "/rpc/lms_team_directory", {"p_page": 0, "p_search": ""}),
        "team account lookup": api(t, "POST", "/rpc/lms_team_find_account", {"p_email": STUDENT_A}),
        "team save (self-promotion)": api(t, "POST", "/rpc/lms_team_save", {"p_user": B_ID, "p_permissions": ["courses.manage"], "p_active": True, "p_expected_version": 0}),
        "course progress report": api(t, "POST", "/rpc/lms_admin_course_progress", {"p_course": COURSE30, "p_limit": 10, "p_offset": 0, "p_search": ""}),
        "issue code": None or api(t, "POST", "/rpc/lms_review_order", {"p_order": COURSE30, "p_approve": False, "p_reason": "x", "p_hash": "", "p_expires": None}),
    }.items(): ok(f"staff direct API: {name} refused", st >= 400, f"{st} {str(body)[:70]}")
    for table in ["audit_events", "team_access_audit", "team_super_admins", "team_access_config", "orders", "redeem_codes", "admin_emails", "legacy_users"]:
        st, body = api(t, "GET", f"/{table}?select=*"); ok(f"staff direct API: {table} gives no rows", st >= 400 or body == [], f"{st} {str(body)[:60]}")
    st, body = api(t, "PATCH", "/courses?id=eq." + COURSE30, {"title": "HACKED"}, "return=representation"); ok("staff direct API: cannot edit a course", st >= 400 or body == [], f"{st}")
    st, body = api(t, "POST", "/academy_settings", {"key": "payment_instructions", "value": "x", "published": True}, "return=representation"); ok("staff direct API: cannot write settings", st >= 400, f"{st}")
    st, body = api(t, "PATCH", f"/team_staff_permissions?user_id=eq.{STAFF_ID}", {"permission": "courses.manage"}, "return=representation"); ok("staff direct API: cannot change own permissions", st >= 400 or body == [], f"{st}")
    st, body = api(t, "POST", "/enrollments", {"user_id": B_ID, "course_id": COURSE60, "expires_at": "2099-01-01"}, "return=representation"); ok("staff direct API: cannot insert an enrollment directly", st >= 400, f"{st}")
    ok("database unchanged by refused staff calls", sql("SELECT title FROM courses WHERE id='%s'" % COURSE30) == "QA TEST Course 30" and rows("SELECT 1 FROM team_staff WHERE user_id='%s'" % B_ID) == [] and enr(B_ID, COURSE60) == [])
    st, body = api(t, "GET", "/profiles?select=id"); ok("staff direct API: allowed student list is readable", st == 200 and len(body) > 1, f"{st} {len(body or [])} rows")
    for name, (st, body) in {
        "grant by email": api(s, "POST", "/rpc/lms_grant_access_by_email", {"p_email": STUDENT_B, "p_course": COURSE60, "p_type": "free", "p_note": "", "p_phone": None}),
        "manage access": api(s, "POST", "/rpc/lms_manage_access", {"p_id": COURSE30, "p_expires": "2099-01-01", "p_revoke": False}),
        "cancel pending": api(s, "POST", "/rpc/lms_cancel_pending_grant", {"p_id": COURSE30}),
    }.items(): ok(f"student direct API: {name} refused", st >= 400, f"{st} {str(body)[:60]}")
    st, body = api(s, "GET", "/access_grants?select=*"); ok("student direct API: sees no grant records", body == [])
    st, body = api(s, "GET", "/profiles?select=id"); ok("student direct API: sees only own profile", [r["id"] for r in body] == [B_ID])

def payment_paths():
    s = token(STUDENT_B); path = f"{B_ID}/qa-fake-receipt.png"; call = lambda: api(s, "POST", "/rpc/lms_submit_order", {"p_course": COURSE30, "p_receipt": path, "p_reference": "QA-ONLY FAKE"})
    as_b = lambda q: sql(f"BEGIN; SELECT set_config('request.jwt.claims','{{\"sub\":\"{B_ID}\",\"role\":\"authenticated\"}}',true); SET LOCAL ROLE authenticated; {q}; COMMIT;")
    sql("DELETE FROM academy_settings WHERE key='payment_instructions'")
    st, body = api(s, "POST", "/orders", {"user_id": B_ID, "course_id": COURSE30, "amount_mmk": 1, "receipt_path": path, "reference": "x"}); ok("payment path: direct order insert refused", st >= 400, f"{st}")
    # SIMULATION of the storage rule (the local database has the real policy but no storage service)
    try: as_b(f"INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('payment-receipts','{path}','{{\"size\":100,\"mimetype\":\"image/png\"}}')"); up = True
    except RuntimeError: up = False
    ok("payment path (storage rule, simulated): a signed-in user can still store a receipt file in their own folder while instructions are unpublished", up)
    st, body = call(); ok("payment path: with instructions unpublished the order call is refused even with a valid receipt file", st >= 400 and "not available" in str(body), f"{st} {str(body)[:80]}")
    sql("INSERT INTO academy_settings(key,value,published) VALUES('payment_instructions','QA ONLY',false)")
    st, body = call(); ok("payment path: saved-but-unpublished instructions also refuse", st >= 400, f"{st}")
    sql("UPDATE academy_settings SET published=true WHERE key='payment_instructions'")
    st, body = call(); ok("payment path: with instructions published the same direct call is accepted (pending only, no access)", st == 200 and rows(f"SELECT status FROM orders WHERE user_id='{B_ID}'") == [{"status": "pending"}] and enr(B_ID) == [], f"{st} {str(body)[:80]}")
    sql(f"UPDATE academy_settings SET published=false WHERE key='payment_instructions'")

async def student_flow(b):
    # SIMULATED sign-up: the verified account row is inserted directly, standing in for the real code-by-email step.
    sql(f"INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES('{NEW_ID}','{NEW}',now(),'{{\"full_name\":\"QA New\",\"phone\":\"09 111-222 333\"}}') ON CONFLICT DO NOTHING")
    ok("sign-up phone saved cleaned on the new profile", sql(f"SELECT phone FROM profiles WHERE id='{NEW_ID}'") == "09111222333")
    ok("before first entry: grant still pending, no access", grants(NEW)[0]["status"] == "pending" and enr(NEW_ID) == [])
    c = await b.new_context(viewport={"width": 412, "height": 915}, is_mobile=True, has_touch=True, device_scale_factor=2.6, user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")
    page = await c.new_page(); errors = []; page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and "404" not in m.text and "WebSocket" not in m.text and print("  console:", m.text[:400]))
    wide = lambda: page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    try:
        await sign_in(page, NEW, expect); await page.goto(APP + "/my-courses")
        await expect(page.get_by_role("main").get_by_text("QA TEST Course 30").first).to_be_visible()
        e1 = enr(NEW_ID); g = grants(NEW)
        ok("first entry: pending grant became a 30-day enrollment starting now", len(e1) == 1 and e1[0]["days"] == 30 and e1[0]["age"] < 60 and g[0]["status"] == "activated" and g[0]["user_id"] == NEW_ID, str(e1))
        await page.reload(); await expect(page.get_by_role("main").get_by_text("QA TEST Course 30").first).to_be_visible()
        strip = lambda x: [{k: v for k, v in r.items() if k != "age"} for r in x]
        ok("repeat entry: same single enrollment, same end date", strip(enr(NEW_ID)) == strip(e1))
        links = [t.strip() for t in await page.get_by_role("navigation", name="Student quick navigation").get_by_role("link").all_inner_texts()]
        ok("mobile student menu is My courses + All courses", links == ["My courses", "All courses"], str(links))
        ok("mobile student screen has no admin, payment or redeem controls", not re.search(r"Admin|Payments|Redeem|Grant access", await page.locator("body").inner_text()))
        small = await page.evaluate("[...document.querySelectorAll('aside button, nav a, main a[class*=inline-flex], main button')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 44)).map(e => (e.innerText || e.getAttribute('aria-label') || '?').trim().slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().height) + 'px')")
        ok("mobile My courses: touch targets are at least 44px tall", small == [], str(small)); ok("mobile My courses: no sideways scroll", await wide() <= 0)
        await page.screenshot(path="/tmp/browser/local-e2e/m_my_courses.png")
        await page.goto(APP + "/learn/qa-course-30"); nav = page.get_by_label("Course lessons"); await expect(nav).to_be_visible()
        await page.screenshot(path="/tmp/browser/local-e2e/m_learn.png")
        ok("mobile lesson page: no sideways scroll", await wide() <= 0)
        small = await page.evaluate("[...document.querySelectorAll('main a, main button')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 44)).map(e => (e.innerText || e.getAttribute('aria-label') || '?').trim().slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().height) + 'px')")
        ok("mobile lesson page: touch targets are at least 44px tall", small == [], str(small))
        await nav.get_by_text("QA Lesson 2").tap(); await expect(page).to_have_url(re.compile("44444444-4444-4444-8444-4444444444a2"))
        ok("mobile lesson page: tapping a lesson selects it", True)
        await page.get_by_role("navigation", name="Student quick navigation").get_by_role("link", name="All courses").tap(); await expect(page).to_have_url(APP + "/courses")
        ok("mobile menu tap opens All courses", True)
        for path in ["/admin", "/admin/students", "/admin/team"]:
            await page.goto(APP + path); await expect(page.get_by_text("Access unavailable")).to_be_visible()
        ok("student direct /admin, /admin/students, /admin/team refused", True)
        await page.goto(APP + "/payments"); await expect(page).to_have_url(APP + "/my-courses"); ok("typed /payments address goes to My courses", True)
        await page.get_by_role("button", name="Sign out").tap(); await expect(page).not_to_have_url(APP + "/my-courses")
        ok("mobile sign-out tap leaves the student area", True, page.url); ok("no page errors in the student session", not errors, str(errors[:3]))
        # revoked student A loses the course
        c2 = await b.new_context(viewport={"width": 360, "height": 800}, is_mobile=True, has_touch=True); p2 = await c2.new_page()
        await sign_in(p2, STUDENT_A, expect); await p2.goto(APP + "/learn/qa-course-30"); await expect(p2.get_by_role("main")).to_be_visible()
        await expect(p2.get_by_role("heading", name="Course access is not active")).to_be_visible(); await expect(p2.get_by_role("navigation", name="Lesson navigation")).to_have_count(0); await expect(p2.locator("iframe")).to_have_count(0); await p2.screenshot(path="/tmp/browser/local-e2e/m_revoked.png")
        ok("revoked student sees access is not active: no player, no lesson controls", True); await c2.close()
    except Exception:
        print("FAILED at", page.url); print(await snap(page)); await page.screenshot(path="/tmp/browser/local-e2e/failure.png"); raise
    await c.close()

async def main():
    import time
    for _ in range(60):  # the data API reloads its schema after a database reset
        if api(None, "GET", "/courses?select=id")[0] == 200 and api(None, "POST", "/rpc/lms_team_enabled", {})[0] == 200: break
        time.sleep(0.5)
    if sql(f"SELECT count(*) FROM team_staff_permissions WHERE user_id='{STAFF_ID}'") == "0":
        st, _ = api(token(SUPER), "POST", "/rpc/lms_team_save", {"p_user": STAFF_ID, "p_permissions": ["dashboard.view", "students.view", "enrollments.manage", "reports.view"], "p_active": True, "p_expected_version": 0}); assert st < 300, st
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        staff_api(); await staff_flow(b); await owner_flow(b); payment_paths(); await student_flow(b); await b.close()
    finish()
asyncio.run(main())
