import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { signEntitledCovers, STUDENT_COVER_SECONDS } from './student-lesson-cover.functions';

const L1 = '11111111-1111-4111-8111-111111111111', L2 = '22222222-2222-4222-8222-222222222222';
const U = '33333333-3333-4333-8333-333333333333', F = '44444444-4444-4444-8444-444444444444';
const path = (l: string) => `lessons/${l}/${U}/${F}.jpg`;
const storage = (fail = false) => { const createSignedUrl = vi.fn(async (p: string, s: number) => fail ? { data: null, error: new Error('x') } : { data: { signedUrl: `https://x/object/sign/${p}?exp=${s}` }, error: null }); return { createSignedUrl, s: { from: () => ({ createSignedUrl }) } }; };

describe('student lesson covers', () => {
  it('signs only lessons the caller is entitled to, for 120 seconds, without returning paths', async () => {
    const st = storage();
    const out = await signEntitledCovers([L1], [{ lesson_id: L1, cover_path: path(L1) }, { lesson_id: L2, cover_path: path(L2) }], st.s);
    expect(out).toHaveLength(1); expect(out[0]?.lessonId).toBe(L1);
    expect(st.createSignedUrl).toHaveBeenCalledWith(path(L1), 120); expect(STUDENT_COVER_SECONDS).toBe(120);
    expect(Object.keys(out[0] ?? {})).toEqual(['lessonId', 'url']);
  });
  it('returns nothing for revoked, unrelated or anonymous callers (empty entitlement)', async () => {
    const st = storage();
    expect(await signEntitledCovers([], [{ lesson_id: L1, cover_path: path(L1) }], st.s)).toEqual([]);
    expect(st.createSignedUrl).not.toHaveBeenCalled();
  });
  it('skips paths bound to another lesson and signing failures', async () => {
    expect(await signEntitledCovers([L1], [{ lesson_id: L1, cover_path: path(L2) }], storage().s)).toEqual([]);
    expect(await signEntitledCovers([L1], [{ lesson_id: L1, cover_path: path(L1) }], storage(true).s)).toEqual([]);
  });
  it('entitlement SQL requires active unrevoked enrollment and published content, returns ids only, no anon', () => {
    const f = readdirSync('drizzle/migrations').find(n => n.includes('student_lesson_cover_entitlement'))!;
    const sql = readFileSync(`drizzle/migrations/${f}`, 'utf8');
    for (const s of ["e.revoked_at IS NULL", "e.expires_at > now()", "e.starts_at <= now()", "c.status = 'published'", "l.status = 'published'", 'auth.uid() IS NOT NULL', 'FROM PUBLIC, anon', 'RETURNS SETOF uuid']) expect(sql).toContain(s);
    expect(sql).not.toMatch(/CREATE POLICY/);
  });
});
