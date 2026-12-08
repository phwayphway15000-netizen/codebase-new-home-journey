#!/usr/bin/env node
// Read-only preflight for the Vercel target. Prints variable NAMES and problems only, never a value.
// Usage: node scripts/vercel/preflight.mjs [--phase=build|runtime|all] [--env-file=.env.vercel]
import { readFileSync, existsSync } from 'node:fs';
import { checkEnv, ENV_SPEC } from './env-spec.mjs';
const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const phase = arg('phase') ?? 'all';
const env = { ...process.env };
const file = arg('env-file');
if (file) {
  if (!existsSync(file)) { console.error(`env file not found: ${file}`); process.exit(2); }
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line); if (!m || line.trim().startsWith('#')) continue;
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const major = Number(process.versions.node.split('.')[0]);
const r = checkEnv(env, { phase });
if (major < 20) r.errors.push(`Node ${process.versions.node} is too old (need 20+)`);
if (!existsSync('vercel.json')) r.errors.push('vercel.json is missing');
for (const v of ENV_SPEC) if (phase === 'all' || v.when === phase) console.log(`${(env[v.name] ?? '').trim() ? 'set    ' : 'missing'} ${v.name}  [${v.when}${v.required ? ', required' : ', optional'}${v.lovableOnly ? ', Lovable-only' : ''}]`);
for (const w of r.warnings) console.log(`WARN  ${w}`);
for (const e of r.errors) console.log(`FAIL  ${e}`);
console.log(r.errors.length ? `preflight FAILED (${r.errors.length})` : 'preflight OK');
process.exit(r.errors.length ? 1 : 0);
