#!/usr/bin/env node
// Verifies the Vercel Build Output API (v3) artifacts written by `bun run build:vercel`, and that no server secret was bundled.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ENV_SPEC } from './env-spec.mjs';
const OUT = '.vercel/output'; let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };
const json = p => JSON.parse(readFileSync(join(OUT, p), 'utf8'));
ok(existsSync(join(OUT, 'config.json')), 'config.json exists');
if (existsSync(join(OUT, 'config.json'))) {
  const c = json('config.json'); const routes = c.routes ?? [];
  ok(c.version === 3, 'Build Output API version 3');
  const fs = routes.findIndex(r => r.handle === 'filesystem'), ssr = routes.findIndex(r => r.dest === '/__server');
  ok(fs >= 0 && ssr > fs, 'static files are served first, everything else falls through to the SSR function');
  ok(routes.some(r => r.src === '/assets/(.*)' && /immutable/.test(r.headers?.['cache-control'] ?? '')), 'hashed assets are cached immutably');
  const fn = 'functions/__server.func';
  ok(existsSync(join(OUT, fn, '.vc-config.json')), 'SSR function config exists');
  if (existsSync(join(OUT, fn, '.vc-config.json'))) {
    const v = json(`${fn}/.vc-config.json`);
    ok(/^nodejs\d+\.x$/.test(v.runtime ?? '') && v.launcherType === 'Nodejs', `SSR function runs on Node (${v.runtime})`);
    ok(existsSync(join(OUT, fn, v.handler ?? 'index.mjs')), 'SSR function entry exists');
    ok(v.supportsResponseStreaming === true, 'response streaming enabled');
  }
  ok(existsSync(join(OUT, 'static/assets')) && readdirSync(join(OUT, 'static/assets')).some(f => f.endsWith('.js')), 'browser assets exist');
  ok(existsSync(join(OUT, 'static/robots.txt')), 'public files copied');
  ok(json('nitro.json').preset === 'vercel', 'built with the vercel preset');
}
// Secret scan: fixed patterns plus the actual value of every server secret present in this shell (values never printed).
const needles = ENV_SPEC.filter(v => v.secret).map(v => [v.name, (process.env[v.name] ?? '').trim()]).filter(([, v]) => v.length >= 8);
const hits = new Set(); let files = 0;
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk(p); else if (s.size < 8e6) { files++; const t = readFileSync(p, 'utf8');
  if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(t)) hits.add(`sb_secret_ key in ${p}`);
  for (const [name, v] of needles) if (t.includes(v)) hits.add(`${name} value in ${p}`); } } };
if (existsSync(OUT)) walk(OUT);
ok(hits.size === 0, `no server secret in ${files} output files (${needles.length} live secret values + patterns checked)`);
for (const h of hits) console.log(`      ${h}`);
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
