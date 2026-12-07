"""LOCAL TEST ONLY helpers: throwaway database on 127.0.0.1, fake QA identities on example.test. Never points at the shared backend."""
import json, os, subprocess, urllib.request, urllib.error
APP = "http://localhost:8090"; API = "http://127.0.0.1:54321"
PG_BIN = os.environ["PG_BIN"]; PASSWORD = open("/tmp/local/qa-password").read().strip()
SUPER = "thawzinaung107@gmail.com"  # local copy of a pinned owner id; exists only in the throwaway database
STAFF = "qa-staff@example.test"; STUDENT_A = "qa-student-a@example.test"; STUDENT_B = "qa-student-b@example.test"
STAFF_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"; A_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1"; B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2"
COURSE30 = "11111111-1111-4111-8111-111111111111"; COURSE60 = "22222222-2222-4222-8222-222222222222"

def sql(q):
    r = subprocess.run([f"{PG_BIN}/psql", "-X", "-A", "-t", "-q", "-h", "127.0.0.1", "-p", "54329", "-U", "postgres", "-d", "lms", "-v", "ON_ERROR_STOP=1", "-c", q], env={"PATH": os.environ["PATH"]}, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return r.stdout.strip()
def rows(q):
    out = sql(f"SELECT coalesce(json_agg(t),'[]') FROM ({q}) t"); return json.loads(out)

def token(email):
    req = urllib.request.Request(f"{API}/auth/v1/token?grant_type=password", data=json.dumps({"email": email, "password": PASSWORD}).encode(), headers={"content-type": "application/json"})
    return json.load(urllib.request.urlopen(req))["access_token"]
def api(tok, method, path, body=None, prefer=None):
    """Direct call to the local data API as that identity. Returns (status, parsed body)."""
    h = {"content-type": "application/json"}
    if tok: h["authorization"] = f"Bearer {tok}"
    if prefer: h["prefer"] = prefer
    req = urllib.request.Request(f"{API}/rest/v1{path}", data=None if body is None else json.dumps(body).encode(), headers=h, method=method)
    try:
        with urllib.request.urlopen(req) as r: raw = r.read(); return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read(); return e.code, (json.loads(raw) if raw else None)

async def sign_in(page, email, expect):
    await page.goto(f"{APP}/auth", wait_until="domcontentloaded")
    # the server-rendered form ignores input until the client code attaches
    await page.wait_for_function("(() => { const f = document.querySelector('form'); return !!f && Object.keys(f).some(k => k.startsWith('__reactProps')); })()")
    await page.get_by_label("Email", exact=True).fill(email)
    await page.get_by_label("Password", exact=True).fill(PASSWORD)
    await page.get_by_role("button", name="Sign in", exact=True).click()
    await expect(page).not_to_have_url(f"{APP}/auth", timeout=20000)

checks = []
def ok(name, cond, detail=""):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""))
def finish():
    bad = [n for n, c in checks if not c]
    print(f"\n{len(checks) - len(bad)}/{len(checks)} checks passed"); 
    if bad: raise SystemExit("FAILED: " + "; ".join(bad))
