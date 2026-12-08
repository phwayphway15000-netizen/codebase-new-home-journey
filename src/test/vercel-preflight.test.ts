import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs build script without type declarations
import { checkEnv, ENV_SPEC } from '../../scripts/vercel/env-spec.mjs';
import { readFileSync } from 'node:fs';

type Result = { ok: boolean; errors: string[]; warnings: string[] };
const check = checkEnv as (env: Record<string, string>, o?: { phase?: string }) => Result;
const good = {
  VITE_SUPABASE_URL: 'https://example-ref.supabase.co', SUPABASE_URL: 'https://example-ref.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_testtesttest', BUNNY_STREAM_LIBRARY_ID: '123', BUNNY_STREAM_API_KEY: 'bunny-api-test', BUNNY_STREAM_TOKEN_KEY: 'bunny-token-test',
};
describe('Vercel preflight', () => {
  it('accepts a complete environment and only warns about the missing email sender', () => {
    const r = check(good); expect(r.ok).toBe(true); expect(r.warnings.join()).toContain('LOVABLE_API_KEY');
  });
  it('fails on each missing required variable', () => {
    for (const name of Object.keys(good)) { const env: Record<string, string> = { ...good }; delete env[name]; expect(check(env).errors.join()).toContain(name); }
  });
  it('refuses a server secret behind a VITE_ name, by value or by name', () => {
    expect(check({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_testtesttest', SUPABASE_PUBLISHABLE_KEY: 'sb_secret_testtesttest' }).ok).toBe(false);
    expect(check({ ...good, VITE_BUNNY_STREAM_API_KEY: 'x' }).errors.join()).toContain('VITE_BUNNY_STREAM_API_KEY');
    expect(check({ ...good, VITE_ANYTHING: 'bunny-token-test' }).errors.join()).toContain('VITE_ANYTHING');
  });
  it('refuses browser and server pointing at different backends, and non-https or path URLs', () => {
    expect(check({ ...good, SUPABASE_URL: 'https://other-ref.supabase.co' }).ok).toBe(false);
    expect(check({ ...good, VITE_SUPABASE_URL: 'http://example-ref.supabase.co', SUPABASE_URL: 'http://example-ref.supabase.co' }).ok).toBe(false);
  });
  it('never reports a value', () => {
    const r = check({ ...good, SUPABASE_URL: 'https://other-ref.supabase.co', VITE_ANYTHING: 'bunny-token-test' });
    const out = [...r.errors, ...r.warnings].join('\n');
    for (const v of Object.values(good)) expect(out).not.toContain(v);
  });
  it('keeps the template in step with the spec and free of values', () => {
    const template = readFileSync('.env.vercel.example', 'utf8');
    for (const v of ENV_SPEC as { name: string }[]) expect(template).toContain(`${v.name}=`);
    for (const line of template.split('\n')) if (/^[A-Z#]/.test(line) && line.includes('=') && !line.startsWith('# LMS_DEPLOY_TARGET') && /^#? ?[A-Z0-9_]+=/.test(line)) expect(line.replace(/^# /, '')).toMatch(/^[A-Z0-9_]+=$/);
  });
  it('leaves the default build untouched: the Vercel target only applies behind LMS_DEPLOY_TARGET', () => {
    const cfg = readFileSync('vite.config.ts', 'utf8');
    expect(cfg).toContain('process.env["LMS_DEPLOY_TARGET"] === "vercel"');
    expect(cfg).toContain('...(vercelTarget ? { nitro: { preset: "vercel" } } : {})');
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts.build).toBe('vite build');
  });
});
