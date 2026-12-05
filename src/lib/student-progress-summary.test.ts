import { beforeEach, describe, expect, it, vi } from 'vitest';
import { collectProgress, progressCell, progressPercent, SUMMARY_MAX_COURSES, SUMMARY_MAX_PAGES, SUMMARY_PAGE } from './student-progress-summary';

const row = (student_id: string, completed: number, total: number) => ({ student_id, completed, total });
describe('student list progress: math', () => {
  it('adds completed and eligible lessons across a student’s courses and rounds down like the profile', async () => {
    const pages: Record<string, ReturnType<typeof row>[]> = { c1: [row('a', 1, 5), row('b', 0, 5)], c2: [row('a', 2, 4)] };
    const r = await collectProgress(['c1', 'c2'], async id => ({ rows: pages[id] ?? [], total: pages[id]?.length ?? 0 }));
    expect(r).toEqual({ complete: true, students: { a: { completed: 3, total: 9, courses: 2 }, b: { completed: 0, total: 5, courses: 1 } } });
    expect(progressCell('ready', 2, r.students['a'])).toEqual({ kind: 'value', percent: 33, text: '33% · 3 of 9 lessons' });
    expect(progressPercent(2, 3)).toBe(66); expect(progressPercent(5, 5)).toBe(100); expect(progressPercent(0, 0)).toBe(0);
  });
  it('tells apart no course, loading, error, no lessons and a true 0%', () => {
    expect(progressCell('ready', 0, undefined).kind).toBe('none');
    expect(progressCell('loading', 0, undefined).kind).toBe('none');
    expect(progressCell('loading', 1, undefined)).toEqual({ kind: 'loading', text: 'Loading progress…' });
    expect(progressCell('error', 1, { completed: 0, total: 5, courses: 1 }).kind).toBe('error');
    expect(progressCell('ready', 1, undefined).kind).toBe('error');
    expect(progressCell('ready', 1, { completed: 0, total: 0, courses: 1 })).toEqual({ kind: 'no-lessons', text: 'No lessons yet' });
    expect(progressCell('ready', 1, { completed: 0, total: 5, courses: 1 })).toEqual({ kind: 'value', percent: 0, text: '0% · 0 of 5 lessons' });
  });
  it('a partial answer (fewer courses reported than enrolled) is unavailable, never an understated percent', () => {
    expect(progressCell('ready', 2, { completed: 5, total: 5, courses: 1 }).kind).toBe('error');
  });
});
describe('student list progress: query behaviour', () => {
  it('asks once per course whatever the number of students, and once per distinct course', async () => {
    const many = Array.from({ length: 60 }, (_, i) => row(`s${i}`, 1, 4)); const fetch = vi.fn(async () => ({ rows: many, total: many.length }));
    const r = await collectProgress(['c1', 'c2', 'c1'], fetch);
    expect(fetch).toHaveBeenCalledTimes(2); expect(Object.keys(r.students)).toHaveLength(60); expect(r.students['s0']).toEqual({ completed: 2, total: 8, courses: 2 });
  });
  it('pages by the fixed page size until the reported total is covered', async () => {
    const fetch = vi.fn(async (_id: string, offset: number) => ({ rows: Array.from({ length: offset < 200 ? SUMMARY_PAGE : 30 }, (_, i) => row(`s${offset + i}`, 0, 3)), total: 230 }));
    const r = await collectProgress(['c1'], fetch);
    expect(fetch.mock.calls.map(c => c[1])).toEqual([0, 100, 200]); expect(Object.keys(r.students)).toHaveLength(230); expect(r.complete).toBe(true);
  });
  it('stops at the page and course caps and reports the result as incomplete', async () => {
    const fetch = vi.fn(async (_id: string, offset: number) => ({ rows: [row(`s${offset}`, 0, 1)], total: 1_000_000 }));
    const r = await collectProgress(['c1'], fetch); expect(fetch).toHaveBeenCalledTimes(SUMMARY_MAX_PAGES); expect(r.complete).toBe(false);
    const one = vi.fn(async () => ({ rows: [], total: 0 }));
    const big = await collectProgress(Array.from({ length: SUMMARY_MAX_COURSES + 5 }, (_, i) => `c${i}`), one);
    expect(one).toHaveBeenCalledTimes(SUMMARY_MAX_COURSES); expect(big.complete).toBe(false);
  });
  it('makes no request when there is no course, and a failed page fails the whole answer', async () => {
    const fetch = vi.fn(); expect(await collectProgress([], fetch)).toEqual({ students: {}, complete: true }); expect(fetch).not.toHaveBeenCalled();
    await expect(collectProgress(['c1'], async () => { throw new Error('x'); })).rejects.toThrow();
  });
});

const m = vi.hoisted(() => ({ access: null as unknown, denied: [] as string[], rpc: [] as unknown[] }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b; } }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn(), setResponseStatus: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./permissions.server', () => ({
  requirePermission: async (_db: unknown, _id: string, p: string) => { if (m.denied.includes(p)) throw new Error('Permission denied'); },
  readAccess: async () => m.access, forbidden: () => { throw new Error('Permission denied'); },
}));
import { getStudentsProgress } from './admin-progress.functions';
import { DENIED_ACCESS, type StaffPermission } from './permissions';
describe('student list progress: server permission', () => {
  const staff = (permissions: StaffPermission[]) => ({ ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions });
  const C1 = '11111111-1111-4111-8111-111111111111';
  const call = () => (getStudentsProgress as unknown as (a: unknown) => Promise<unknown>)({ data: { courseIds: [C1] }, context: { userId: 'u', supabase: { rpc: async (name: string, args: unknown) => { m.rpc.push([name, args]); return { data: [{ student_id: 's1', completed: 1, total: 4, total_count: 1 }], error: null }; } } } });
  beforeEach(() => { m.rpc.length = 0; m.denied = []; });
  it('refuses without progress.view before any report is read', async () => {
    m.denied = ['progress.view']; m.access = staff(['students.view']);
    await expect(call()).rejects.toThrow('Permission denied'); expect(m.rpc).toEqual([]);
  });
  it('refuses progress.view staff who have no student access permission', async () => {
    for (const p of [['progress.view'], ['progress.view', 'reports.view', 'courses.view', 'orders.view']] as StaffPermission[][]) { m.access = staff(p); await expect(call()).rejects.toThrow('Permission denied'); }
    expect(m.rpc).toEqual([]);
  });
  it.each<[string, unknown]>([['students.view', staff(['progress.view', 'students.view'])], ['enrollments.manage', staff(['progress.view', 'enrollments.manage'])], ['Super Admin', { ...DENIED_ACCESS, configured: true, active: true, superAdmin: true }]])('allows progress.view with %s using one bounded permission-checked report call', async (_n, access) => {
    m.access = access;
    expect(await call()).toEqual({ complete: true, students: { s1: { completed: 1, total: 4, courses: 1 } } });
    expect(m.rpc).toEqual([['lms_admin_course_progress', { p_course: C1, p_limit: 100, p_offset: 0, p_search: '' }]]);
  });
});
