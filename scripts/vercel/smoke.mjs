#!/usr/bin/env node
// Read-only smoke test of a running deployment (local preview of the Vercel build, a Vercel preview URL, or production).
// Sends only GET requests to public pages; signs in nowhere and writes nothing.
// Usage: node scripts/vercel/smoke.mjs https://<host>
const base = (process.argv[2] ?? '').replace(/\/+$/, '');
if (!/^https?:\/\/[^/]+$/.test(base)) { console.error('usage: smoke.mjs <origin>'); process.exit(2); }
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };
const get = async p => { const r = await fetch(base + p, { redirect: 'manual', headers: { accept: 'text/html,*/*' } }); return { r, t: await r.text() }; };
const h = await get('/api/public/healthz'); ok(h.r.status === 200 && /"status":"ok"/.test(h.t), 'health endpoint answers from the server function');
const home = await get('/'); ok(home.r.status === 200 && home.t.includes('<title>Collin AI Marketing Academy</title>'), 'home is server-rendered with the academy title');
ok(home.t.includes('သင်တန်းအပ်နည်း'), 'home HTML contains the enrollment guide (SSR, not an empty shell)');
const asset = /(\/assets\/[A-Za-z0-9_.-]+\.js)/.exec(home.t)?.[1];
if (asset) {
  const a = await fetch(base + asset); await a.arrayBuffer(); ok(a.status === 200, 'hashed asset is served');
  // The immutable header comes from Vercel's routing layer (.vercel/output/config.json), so it only exists on a real Vercel host.
  if (a.headers.get('x-vercel-id')) ok(/immutable/.test(a.headers.get('cache-control') ?? ''), 'hashed asset cached immutably by Vercel');
  else console.log('SKIP  immutable-cache header (not a Vercel host; verified in the build output instead)');
} else ok(false, 'home references a hashed asset');
for (const [p, title] of [['/courses', 'All courses | Collin AI Marketing Academy'], ['/how-it-works', 'How to enroll | Collin AI Marketing Academy'], ['/auth', 'Sign in | Collin AI Marketing Academy']]) {
  const x = await get(p); ok(x.r.status === 200 && x.t.includes(`<title>${title}</title>`), `${p} renders "${title}"`);
}
for (const p of ['/my-courses', '/admin', '/payments', '/redeem']) {
  const x = await get(p); ok(x.r.status === 200 && !/Pending payments|Upload receipt|Team access/.test(x.t), `${p} sends no protected content to a signed-out request`);
}
const nf = await get('/this-page-does-not-exist'); ok(nf.r.status === 404, 'unknown path returns 404');
const meta = await get('/.well-known/oauth-protected-resource'); ok(meta.r.status === 200 && meta.t.includes(new URL(base).host), 'OAuth resource metadata names this host');
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
