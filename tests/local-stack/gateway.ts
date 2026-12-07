// LOCAL TEST ONLY: stand-in for the hosted sign-in and API front door, bound to 127.0.0.1.
// Signs short-lived tokens with a key generated on this machine; the shared backend would reject them.
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, appendFileSync } from 'node:fs';
const R = '/tmp/local', PG_BIN = process.env['PG_BIN'] ?? '/usr/bin', REST = 'http://127.0.0.1:54330';
const PASSWORD = process.env['LOCAL_QA_PASSWORD'] ?? '';
if (PASSWORD.length < 12) throw new Error('Set LOCAL_QA_PASSWORD (12+ characters) for the local QA identities');
const keyFile = `${R}/key.json`;
if (!existsSync(keyFile)) {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = { ...(await crypto.subtle.exportKey('jwk', k.publicKey)), kid: 'local-1', alg: 'ES256', use: 'sig' };
  writeFileSync(keyFile, JSON.stringify({ priv: await crypto.subtle.exportKey('jwk', k.privateKey), pub }), { mode: 0o600 });
  writeFileSync(`${R}/jwks.json`, JSON.stringify({ keys: [pub] }));
}
const { priv, pub } = JSON.parse(readFileSync(keyFile, 'utf8'));
const key = await crypto.subtle.importKey('jwk', priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
const b64 = (b: Uint8Array | string) => Buffer.from(b).toString('base64url');
async function sign(claims: Record<string, unknown>) {
  const head = b64(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: 'local-1' })), body = b64(JSON.stringify(claims));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64(new Uint8Array(sig))}`;
}
function sql(q: string, vars: Record<string, string> = {}) {
  const args = ['-X', '-A', '-t', '-q', '-h', '127.0.0.1', '-p', '54329', '-U', 'postgres', '-d', 'lms', '-v', 'ON_ERROR_STOP=1'];
  for (const [k, v] of Object.entries(vars)) args.push('-v', `${k}=${v}`);
  const r = spawnSync(`${PG_BIN}/psql`, args, { input: q, env: { PATH: process.env['PATH'] ?? '' }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
}
const now = () => Math.floor(Date.now() / 1000);
async function session(u: { id: string; email: string; meta: unknown; confirmed: string | null }) {
  const sid = crypto.randomUUID();
  sql(`INSERT INTO auth.sessions(id,user_id) VALUES(:'sid',:'uid')`, { sid, uid: u.id });
  const exp = now() + 3600;
  const access_token = await sign({ iss: 'http://127.0.0.1:54321/auth/v1', aud: 'authenticated', sub: u.id, role: 'authenticated', email: u.email, session_id: sid, aal: 'aal1', is_anonymous: false, iat: now(), exp, user_metadata: u.meta, app_metadata: { provider: 'email' } });
  return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `local-${sid}`, user: user(u) };
}
const user = (u: { id: string; email: string; meta: unknown; confirmed: string | null }) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmed, confirmed_at: u.confirmed, app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: u.meta, identities: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), is_anonymous: false });
function find(where: string, vars: Record<string, string>) {
  const out = sql(`SELECT json_build_object('id',id,'email',email,'meta',raw_user_meta_data,'confirmed',email_confirmed_at) FROM auth.users WHERE ${where}`, vars);
  return out ? JSON.parse(out) as { id: string; email: string; meta: unknown; confirmed: string | null } : null;
}
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', ...cors } });
const log = (l: string) => appendFileSync(`${R}/gateway.log`, l + '\n');
Bun.serve({ hostname: '127.0.0.1', port: 54321, async fetch(req) {
  const url = new URL(req.url), p = url.pathname;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const bearer = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const sub = () => { try { return JSON.parse(Buffer.from(bearer.split('.')[1] ?? '', 'base64url').toString()) as { sub?: string; role?: string }; } catch { return {}; } };
  log(`${req.method} ${p}${url.search.slice(0, 80)} role=${sub().role ?? 'anon'}`);
  if (p === '/auth/v1/.well-known/jwks.json') return json({ keys: [pub] });
  if (p === '/auth/v1/token') {
    const b = await req.json() as { email?: string; password?: string; refresh_token?: string };
    const grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      const u = b.password === PASSWORD ? find(`lower(email)=lower(:'e')`, { e: b.email ?? '' }) : null;
      if (!u) return json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      if (!u.confirmed) return json({ code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }, 400);
      return json(await session(u));
    }
    if (grant === 'refresh_token') {
      const sid = (b.refresh_token ?? '').replace(/^local-/, '');
      const u = /^[0-9a-f-]{36}$/.test(sid) ? find(`id=(SELECT user_id FROM auth.sessions WHERE id=:'s')`, { s: sid }) : null;
      return u ? json(await session(u)) : json({ code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, 400);
    }
  }
  if (p === '/auth/v1/user') { const id = sub().sub; const u = id && /^[0-9a-f-]{36}$/.test(id) ? find(`id=:'i'`, { i: id }) : null; return u ? json(user(u)) : json({ code: 401, msg: 'invalid' }, 401); }
  if (p === '/auth/v1/logout') return new Response(null, { status: 204, headers: cors });
  if (p.startsWith('/auth/v1/')) return json({ code: 422, error_code: 'local_stub', msg: 'Not available in the local test stack' }, 422);
  if (p.startsWith('/rest/v1')) {
    const h = new Headers(req.headers); h.delete('host'); h.delete('apikey');
    const r = await fetch(REST + p.slice('/rest/v1'.length) + url.search, { method: req.method, headers: h, body: ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer(), redirect: 'manual' });
    const out = new Headers(r.headers); for (const [k, v] of Object.entries(cors)) out.set(k, v); out.delete('content-encoding'); out.delete('content-length');
    if (r.status >= 400) log(`  -> ${r.status}`);
    return new Response(r.body, { status: r.status, headers: out });
  }
  if (p.startsWith('/storage/v1/object/list/')) return json([]);
  return json({ error: 'local_stub', message: 'Not available in the local test stack' }, 404);
} });
// A service token for the local dev server's privileged client; valid only against this local database.
writeFileSync(`${R}/service.jwt`, await sign({ iss: 'local', role: 'service_role', iat: now(), exp: now() + 86400 }), { mode: 0o600 });
console.log('local gateway on 127.0.0.1:54321');
