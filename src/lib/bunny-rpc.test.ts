import { describe, it, expect, vi } from 'vitest';
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b; } }));
const headers = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-start/server', () => ({ setResponseStatus: vi.fn(), setResponseHeader: headers }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
import { listBunnyVideos, mapBunnyVideo, getLessonPlayback } from './bunny.functions';
const call = (f: unknown) => f as (x: { data: unknown; context: unknown }) => Promise<any>;
describe('Bunny RPC denial contracts', () => {
  it('student cannot list videos or map lessons', async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: false, error: null }), from: vi.fn() };
    for (const fn of [listBunnyVideos, mapBunnyVideo]) await expect(call(fn)({ data: {}, context: { userId: 'student', supabase: db } })).rejects.toThrow('Permission denied');
    expect(db.from).not.toHaveBeenCalled();
  });
  it('no device token needed: uses device-free check, denial gives no URL, no-store', async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: [], error: null }) };
    const r = await call(getLessonPlayback)({ data: { lessonId: 'lesson' }, context: { claims: {}, supabase: db } });
    expect(r.available).toBe(false); expect(r).not.toHaveProperty('url');
    expect(db.rpc).toHaveBeenCalledWith('lms_lesson_playback_mapping_v2', { p_lesson: 'lesson' });
    expect(headers).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  });
  it('database guard rejection yields no URL', async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: null, error: {} }) };
    const r = await call(getLessonPlayback)({ data: { lessonId: 'lesson', browserToken: 'x'.repeat(36) }, context: { claims: { session_id: 'fixture' }, supabase: db } });
    expect(r.available).toBe(false); expect(r).not.toHaveProperty('url');
  });
});