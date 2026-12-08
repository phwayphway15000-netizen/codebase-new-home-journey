// Single source of truth for the Vercel target's environment. Names only: this file never holds a value.
// when: "build" = must exist while `bun run build:vercel` runs (inlined into browser code, so public by nature);
//       "runtime" = read by server code per request (Vercel → Project → Environment Variables, never VITE_-prefixed).
export const ENV_SPEC = [
  { name: 'VITE_SUPABASE_URL', when: 'build', secret: false, required: true, use: 'Backend address used by the browser.' },
  { name: 'VITE_SUPABASE_PUBLISHABLE_KEY', when: 'build', secret: false, required: true, use: 'Public (publishable/anon) backend key used by the browser.' },
  { name: 'VITE_SUPABASE_PROJECT_ID', when: 'build', secret: false, required: false, use: 'Backend project ref (informational).' },
  { name: 'SUPABASE_URL', when: 'runtime', secret: false, required: true, use: 'Same backend address, read by server functions.' },
  { name: 'SUPABASE_PUBLISHABLE_KEY', when: 'runtime', secret: false, required: true, use: 'Same public key, read by server functions.' },
  { name: 'SUPABASE_SERVICE_ROLE_KEY', when: 'runtime', secret: true, required: true, use: 'Server-only admin key: Bunny mapping, covers, receipts, announcements.' },
  { name: 'BUNNY_STREAM_LIBRARY_ID', when: 'runtime', secret: false, required: true, use: 'Bunny Stream library that holds the lesson videos.' },
  { name: 'BUNNY_STREAM_API_KEY', when: 'runtime', secret: true, required: true, use: 'Bunny library API key: video create/list and upload signatures.' },
  { name: 'BUNNY_STREAM_TOKEN_KEY', when: 'runtime', secret: true, required: true, use: 'Bunny embed token key: signs 30-second player links AND decrypts stored video mappings. Must stay identical to the current value.' },
  // Lovable-managed services. They do not exist on Vercel; see docs/vercel-migration.md §7 before setting or dropping them.
  { name: 'LOVABLE_API_KEY', when: 'runtime', secret: true, required: false, lovableOnly: true, use: 'Lovable managed email sending and auth-email webhook verification.' },
  { name: 'LOVABLE_SEND_URL', when: 'runtime', secret: false, required: false, lovableOnly: true, use: 'Optional override of the Lovable email endpoint.' },
  { name: 'LOVABLE_CRON_SECRET', when: 'runtime', secret: true, required: false, lovableOnly: true, use: 'Lovable scheduled-job caller check (no scheduled job exists today).' },
];
export const PUBLIC_PAIRS = [['VITE_SUPABASE_URL', 'SUPABASE_URL'], ['VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_PUBLISHABLE_KEY']];

/** Pure check. Returns findings that name variables and problems, never values. */
export function checkEnv(env, { phase = 'all' } = {}) {
  const errors = [], warnings = [];
  const val = n => (env[n] ?? '').trim();
  for (const v of ENV_SPEC) {
    if (phase !== 'all' && v.when !== phase) continue;
    if (v.required && !val(v.name)) errors.push(`${v.name} is missing (${v.when})`);
    if (v.lovableOnly && !val(v.name) && v.name === 'LOVABLE_API_KEY') warnings.push('LOVABLE_API_KEY is not set: sign-up codes and password-reset emails need another sender (runbook §7)');
  }
  for (const n of ['VITE_SUPABASE_URL', 'SUPABASE_URL']) {
    const u = val(n); if (!u) continue;
    let ok = false; try { const p = new URL(u); ok = p.protocol === 'https:' && p.pathname.replace(/\/+$/, '') === '' && !p.search; } catch { ok = false; }
    if (!ok) errors.push(`${n} must be a bare https origin`);
  }
  if (phase === 'all') for (const [a, b] of PUBLIC_PAIRS) if (val(a) && val(b) && val(a).replace(/\/+$/, '') !== val(b).replace(/\/+$/, '')) errors.push(`${a} and ${b} point at different backends`);
  const secretish = v => /^sb_secret_/.test(v) || /service_role/.test(decodeJwtRole(v));
  for (const [n, v] of Object.entries(env)) {
    if (!n.startsWith('VITE_') || !v) continue;
    if (secretish(v) || ENV_SPEC.some(s => s.secret && val(s.name) && val(s.name) === v.trim())) errors.push(`${n} holds a server secret: VITE_ values are shipped to every browser`);
    if (/SERVICE_ROLE|BUNNY|SECRET|API_KEY|TOKEN_KEY/i.test(n)) errors.push(`${n} must not be VITE_-prefixed`);
  }
  for (const n of ['SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY']) if (val(n) && secretish(val(n))) errors.push(`${n} holds an admin key, not the public key`);
  if (val('SUPABASE_SERVICE_ROLE_KEY') && val('SUPABASE_SERVICE_ROLE_KEY') === val('SUPABASE_PUBLISHABLE_KEY')) errors.push('SUPABASE_SERVICE_ROLE_KEY equals the public key');
  if (val('BUNNY_STREAM_LIBRARY_ID') && !/^[1-9]\d*$/.test(val('BUNNY_STREAM_LIBRARY_ID'))) errors.push('BUNNY_STREAM_LIBRARY_ID must be a number');
  return { ok: errors.length === 0, errors, warnings };
}
function decodeJwtRole(v) {
  const part = v.split('.')[1]; if (!part) return '';
  try { return String(JSON.parse(Buffer.from(part, 'base64url').toString('utf8')).role ?? ''); } catch { return ''; }
}
