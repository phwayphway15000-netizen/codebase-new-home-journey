import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { lessonCoverPath, validLessonCover } from './lesson-cover';
const lesson = '11111111-1111-4111-8111-111111111111'; const user = '22222222-2222-4222-8222-222222222222'; const other = '33333333-3333-4333-8333-333333333333';
const path = lessonCoverPath(lesson, user, 'image/jpeg', other);
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b; } }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
import { getLessonCoverInfo, saveLessonWithCover } from './lesson-cover.functions';
function fixture(admin = true) {
  const rpc = vi.fn().mockImplementation((name: string) => name === 'has_role' ? { data: admin, error: null } : { data: { configured: true, path }, error: null });
  const signed = vi.fn().mockResolvedValue({ data: { signedUrl: 'https://example.test/storage/v1/object/sign/lesson-covers/private?token=short' }, error: null });
  const storage = { from: vi.fn().mockReturnValue({ createSignedUrl: signed }) };
  return { rpc, signed, storage, context: { userId: user, supabase: { rpc, storage } } };
}
const call = (fn: unknown, data: unknown, context: unknown) => (fn as (x: unknown) => Promise<unknown>)({ data, context });
describe('private lesson covers', () => {
  beforeEach(() => vi.clearAllMocks());
  it('binds immutable image paths to the exact lesson and uploader', () => {
    expect(path).toBe(`lessons/${lesson}/${user}/${other}.jpg`);
    expect(validLessonCover(path, lesson, user)).toBe(true);
    expect(validLessonCover(path, other, user)).toBe(false);
    expect(validLessonCover(path, lesson, other)).toBe(false);
    expect(validLessonCover('https://example.test/photo.jpg', lesson)).toBe(false);
  });
  it('fails closed when the staged backend has not been activated', async () => {
    const f = fixture(); f.rpc.mockImplementation(name => name === 'has_role' ? { data: true, error: null } : { data: null, error: { code: 'PGRST202' } });
    expect(await call(getLessonCoverInfo, { lessonId: lesson }, f.context)).toEqual({ configured: false, path: null, url: null });
    expect(f.signed).not.toHaveBeenCalled();
  });
  it('denies non-admin reads and saves before storage or staged RPC access', async () => {
    const f = fixture(false);
    await expect(call(getLessonCoverInfo, { lessonId: lesson }, f.context)).rejects.toThrow('Admin access required');
    await expect(call(saveLessonWithCover, { lessonId: lesson, coverPath: path }, f.context)).rejects.toThrow('Admin access required');
    expect(f.signed).not.toHaveBeenCalled(); expect(f.rpc.mock.calls.every(c => c[0] === 'has_role')).toBe(true);
  });
  it('returns only short-lived private access for a saved lesson-bound cover', async () => {
    const f = fixture(); const result = await call(getLessonCoverInfo, { lessonId: lesson }, f.context);
    expect(f.storage.from).toHaveBeenCalledWith('lesson-covers'); expect(f.signed).toHaveBeenCalledWith(path, 60);
    expect(result).toMatchObject({ configured: true, path, url: expect.stringContaining('/object/sign/') });
  });
  it('rejects another admin or lesson path before saving', async () => {
    const f = fixture();
    await expect(call(saveLessonWithCover, { lessonId: other, coverPath: path }, f.context)).rejects.toThrow('Choose a picture');
    expect(f.rpc.mock.calls.map(c => c[0])).toEqual(['has_role']);
  });
  it('uses one atomic save with expected previous cover and reports concurrency conflicts', async () => {
    const f = fixture(); const data = { lessonId: lesson, title: 'Welcome', description: 'Details', autoPublish: false, coverPath: path, expectedPath: null };
    expect(await call(saveLessonWithCover, data, f.context)).toEqual({ ok: true });
    expect(f.rpc).toHaveBeenLastCalledWith('lms_admin_save_lesson_cover', { p_lesson: lesson, p_title: 'Welcome', p_description: 'Details', p_auto_publish: false, p_cover: path, p_expected: null });
    f.rpc.mockImplementation(name => name === 'has_role' ? { data: true, error: null } : { data: null, error: { message: 'Cover changed' } });
    await expect(call(saveLessonWithCover, data, f.context)).rejects.toThrow('Another editor');
  });
  it('stages a private 5 MB admin-bound immutable object rule, not public bucket writes or deletion', () => {
    const sql = readFileSync('database-proposals/private-lesson-covers.sql', 'utf8');
    expect(sql).toContain('CREATE TABLE public.lesson_cover_paths'); expect(sql).toContain('cover_path text'); expect(sql).toContain('5242880');
    expect(sql).toContain('GRANT SELECT, INSERT, UPDATE ON public.lesson_cover_paths TO authenticated');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain("metadata->>'mimetype' IN ('image/jpeg','image/png','image/webp')");
    expect(sql).toContain("public.has_role(auth.uid(),'admin')"); expect(sql).toContain('FOR UPDATE');
    expect(sql).not.toMatch(/CREATE POLICY[^;]+FOR (DELETE|UPDATE)/); expect(sql).not.toMatch(/INSERT INTO storage.buckets/);
  });
});