import { expect, it } from 'vitest';
import { cleanGrantSearch, grantEditSchema, grantHistorySchema, grantInputSchema, grantProblem, LMS_PUBLIC_URL, normalizeEmail, viberReply } from './access-grants';
const courseId = '11111111-1111-4111-8111-111111111111';
it('normalizes email by trim and lowercase', () => {
  expect(normalizeEmail('  Student@Example.COM ')).toBe('student@example.com');
  expect(grantInputSchema.parse({ email: '  Student@Example.COM ', courseId, type: 'free', note: '', phone: '' }).email).toBe('student@example.com');
});
it('paid access requires a non-empty payment note; free does not', () => {
  expect(grantInputSchema.safeParse({ email: 'a@b.co', courseId, type: 'paid', note: '   ', phone: '' }).success).toBe(false);
  expect(grantEditSchema.safeParse({ id: courseId, email: 'a@b.co', type: 'paid', note: '', phone: '' }).success).toBe(false);
  expect(grantInputSchema.safeParse({ email: 'a@b.co', courseId, type: 'paid', note: '30,000 KPay', phone: '' }).success).toBe(true);
  expect(grantInputSchema.safeParse({ email: 'a@b.co', courseId, type: 'free', note: '', phone: '' }).success).toBe(true);
});
it('rejects malformed email, unknown type and unsafe phone', () => {
  expect(grantInputSchema.safeParse({ email: 'not-an-email', courseId, type: 'free', note: '', phone: '' }).success).toBe(false);
  expect(grantInputSchema.safeParse({ email: 'a@b.co', courseId, type: 'gift', note: '', phone: '' }).success).toBe(false);
  expect(grantInputSchema.safeParse({ email: 'a@b.co', courseId, type: 'free', note: '', phone: '<script>' }).success).toBe(false);
  expect(grantInputSchema.safeParse({ email: 'a@b.co', courseId, type: 'free', note: '', phone: '+95 9 123 456' }).success).toBe(true);
});
it('Viber reply carries the canonical email and LMS link, never internal notes or phone', () => {
  const pending = viberReply({ email: ' Student@Example.com ', courseTitle: 'AI Marketing Strategy', days: 30, pending: true, note: 'SECRET 30000', phone: '0999' } as Parameters<typeof viberReply>[0]);
  expect(pending).toContain('student@example.com'); expect(pending).toContain(`${LMS_PUBLIC_URL}/auth`); expect(pending).toContain('30 days from your first sign-in');
  expect(pending).not.toContain('SECRET'); expect(pending).not.toContain('0999'); expect(pending).not.toContain('Student@');
  const active = viberReply({ email: 'student@example.com', courseTitle: 'AI Coding', days: 60, pending: false });
  expect(active).toContain('now active'); expect(active).toContain('60 days from today');
});
it('duplicate and stale outcomes are reported as unchanged; successes report no problem', () => {
  expect(grantProblem({ outcome: 'conflict', active: true, expiresAt: '2027-01-01T00:00:00Z' })).toMatch(/already has an access record.*Nothing was changed/);
  expect(grantProblem({ outcome: 'pending_exists' })).toMatch(/pending grant already exists/);
  expect(grantProblem({ outcome: 'course_unavailable' })).toMatch(/Nothing was changed/);
  expect(grantProblem({ outcome: 'not_pending' })).toMatch(/no longer pending/);
  for (const outcome of ['granted', 'pending', 'updated', 'cancelled'] as const) expect(grantProblem({ outcome })).toBeNull();
});
it('pending reply tells a verified existing account to sign in, never to create an account', () => {
  const base = { email: 'student@example.com', courseTitle: 'AI Coding', days: 30, pending: true };
  const existing = viberReply({ ...base, accountExists: true });
  expect(existing).toContain('Sign in at'); expect(existing).not.toMatch(/create an account/i); expect(existing).not.toMatch(/verification code/i);
  expect(viberReply({ ...base, accountExists: false })).toMatch(/create an account/i);
  const unknown = viberReply(base); expect(unknown).toMatch(/Already have an account/); expect(unknown).toMatch(/create an account/i);
});
it('history search is reduced to safe characters and filters are closed lists', () => {
  expect(cleanGrantSearch('  A@b.co,status.eq.(x)*%" ')).toBe('a@b.costatus.eq.x');
  expect(grantHistorySchema.safeParse({ page: 0, search: '', status: 'deleted', type: 'all' }).success).toBe(false);
  expect(grantHistorySchema.safeParse({ page: -1, search: '', status: 'all', type: 'all' }).success).toBe(false);
});
