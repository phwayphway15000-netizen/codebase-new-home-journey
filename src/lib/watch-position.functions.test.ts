import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ middleware: vi.fn(), validator: vi.fn(), header: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { middleware: (v: unknown) => { mocks.middleware(v); return builder; }, inputValidator: (v: unknown) => { mocks.validator(v); return builder; }, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: mocks.header }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: 'auth' }));
import { saveWatchPosition } from './watch-position.functions';
const lessonId = '55555555-5555-4555-8555-555555555555';
const row = { user_id: 'caller', lesson_id: lessonId, position_seconds: 100, completed: false, manual_completed: false };
const handler = saveWatchPosition as unknown as (args: { data: { lessonId: string; position: number }; context: { userId: string; supabase: { from: ReturnType<typeof vi.fn>; rpc: ReturnType<typeof vi.fn> } } }) => Promise<unknown>;
const rpc = vi.fn(); const single = vi.fn(); const eq = vi.fn();
const from = vi.fn(() => ({ select: () => ({ eq }) }));
beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ error: null });
  single.mockReset().mockResolvedValueOnce({ data: { id: lessonId, status: 'published', video_status: 'ready', duration_seconds: 100 }, error: null }).mockResolvedValue({ data: row, error: null });
  eq.mockReset().mockImplementation(() => ({ eq, single })); from.mockClear();
});
const run = (position = 100) => handler({ data: { lessonId, position }, context: { userId: 'caller', supabase: { from, rpc } } });
it('requires auth and forbids completion, caller identity and arbitrary token fields', () => {
  expect(mocks.middleware).toHaveBeenCalledWith(['auth']);
  const schema = mocks.validator.mock.calls[0]?.[0];
  for (const extra of [{ completed: true }, { userId: 'other' }, { token: 'secret' }]) expect(schema.safeParse({ lessonId, position: 10, ...extra }).success).toBe(false);
  for (const position of [-1, NaN, Infinity, 1.5]) expect(schema.safeParse({ lessonId, position }).success).toBe(false);
});
it('always saves position without auto-completing and reads back only caller progress', async () => {
  expect(await run()).toEqual(row);
  expect(rpc).toHaveBeenCalledExactlyOnceWith('lms_save_progress_v2', { p_lesson: lessonId, p_position: 100, p_completed: false });
  expect(eq).toHaveBeenCalledWith('user_id', 'caller'); expect(eq).toHaveBeenCalledWith('lesson_id', lessonId);
  expect(mocks.header).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
});
it('rejects position outside stored duration', async () => { await expect(run(101)).rejects.toThrow('not available'); expect(rpc).not.toHaveBeenCalled(); });
it('rejects processing lessons before the existing RPC', async () => {
  single.mockReset().mockResolvedValue({ data: { status: 'published', video_status: 'processing', duration_seconds: 100 } });
  await expect(run()).rejects.toThrow('not available'); expect(rpc).not.toHaveBeenCalled();
});
it('reports revoked enrollment without success or leaking details', async () => {
  rpc.mockResolvedValue({ error: { message: 'Active course access required' } });
  await expect(run()).rejects.toThrow('active course access');
});
it('does not claim success without database readback', async () => {
  single.mockReset().mockResolvedValueOnce({ data: { status: 'published', video_status: 'ready', duration_seconds: 100 } }).mockResolvedValue({ data: null, error: { message: 'private' } });
  await expect(run()).rejects.toThrow('could not be confirmed');
});