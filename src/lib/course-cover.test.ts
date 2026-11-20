import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { coverFileProblem, coverObjectPath, coverPathFromUrl, coverSizeProblem } from './course-cover';

const base = 'https://x.supabase.co';
describe('course cover rules', () => {
  it('accepts only JPG, PNG and WebP up to 5 MB', () => {
    expect(coverFileProblem({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(coverFileProblem({ type: 'image/webp', size: 5 * 1024 * 1024 })).toBeNull();
    expect(coverFileProblem({ type: 'image/gif', size: 1000 })).toMatch(/JPG, PNG or WebP/);
    expect(coverFileProblem({ type: 'image/svg+xml', size: 1000 })).not.toBeNull();
    expect(coverFileProblem({ type: 'image/png', size: 5 * 1024 * 1024 + 1 })).toMatch(/5 MB/);
    expect(coverFileProblem({ type: 'image/png', size: 0 })).not.toBeNull();
  });
  it('requires at least 600x300 and at most 6000 per side', () => {
    expect(coverSizeProblem(1200, 480)).toBeNull();
    expect(coverSizeProblem(599, 400)).toMatch(/too small/);
    expect(coverSizeProblem(6001, 1000)).toMatch(/too large/);
  });
  it('stores under courses/ with a random name and safe extension', () => {
    expect(coverObjectPath('image/png', '11111111-1111-1111-1111-111111111111')).toBe('courses/11111111-1111-1111-1111-111111111111.png');
    expect(() => coverObjectPath('text/html')).toThrow();
  });
  it('only recognises covers in this bucket for cleanup', () => {
    const own = `${base}/storage/v1/object/public/course-covers/courses/11111111-1111-1111-1111-111111111111.jpg`;
    expect(coverPathFromUrl(own, base)).toBe('courses/11111111-1111-1111-1111-111111111111.jpg');
    expect(coverPathFromUrl(`${base}/storage/v1/object/public/payment-receipts/a/b.jpg`, base)).toBeNull();
    expect(coverPathFromUrl(`${base}/storage/v1/object/public/course-covers/../x.jpg`, base)).toBeNull();
    expect(coverPathFromUrl('https://cdn.example.com/c.jpg', base)).toBeNull();
  });
  it('storage rules let only admins write covers', () => {
    const f = readdirSync('drizzle/migrations').find(n => n.includes('course_covers_admin_policies'))!;
    const sql = readFileSync(`drizzle/migrations/${f}`, 'utf8');
    const writes = sql.split('CREATE POLICY').slice(1).filter(p => /FOR (INSERT|UPDATE|DELETE)/.test(p));
    expect(writes).toHaveLength(3);
    for (const p of writes) { expect(p).toMatch(/TO authenticated/); expect(p).toMatch(/has_role\(auth\.uid\(\), 'admin'\)/); }
    expect(sql).not.toMatch(/TO (anon|public)/i);
    expect(sql).not.toMatch(/payment-receipts/);
  });
});
