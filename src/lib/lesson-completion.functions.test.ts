import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ middleware: vi.fn(), validator: vi.fn(), headers: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { middleware: (value: unknown) => { mocks.middleware(value); return builder; }, inputValidator: (value: unknown) => { mocks.validator(value); return builder; }, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: mocks.headers }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: 'required-auth' }));
import { setLessonCompletion } from './lesson-completion.functions';

const lesson = '55555555-5555-4555-8555-555555555555';
const saved = { lesson_id: lesson, completed: false, position_seconds: 76, updated_at: '2026-11-21T03:00:00Z' };
const handler = setLessonCompletion as unknown as (args: { data: { lessonId: string; completed: boolean }; context: { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } } }) => Promise<unknown>;
beforeEach(() => mocks.headers.mockClear());
describe('completion server action', () => {
  it('requires auth, rejects extra identity fields and scopes RPC to the caller', async () => {
    expect(mocks.middleware).toHaveBeenCalledWith(['required-auth']);
    const schema = mocks.validator.mock.calls[0]?.[0];
    expect(schema.safeParse({ lessonId: lesson, completed: false, userId: 'other' }).success).toBe(false);
    const rpc = vi.fn().mockResolvedValue({ data: [saved], error: null });
    expect(await handler({ data: { lessonId: lesson, completed: false }, context: { userId: 'caller', supabase: { rpc } } })).toEqual({ ...saved, user_id: 'caller', manual_completed: false });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('lms_set_lesson_completion', { p_lesson: lesson, p_completed: false });
    expect(mocks.headers).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  });
  it('returns no success for denied enrollment', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Active course access required' } });
    await expect(handler({ data: { lessonId: lesson, completed: false }, context: { userId: 'caller', supabase: { rpc } } })).rejects.toThrow('Your course access is not active');
  });
  it('does not expose provider or database details on unexpected failure', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'private database detail' } });
    await expect(handler({ data: { lessonId: lesson, completed: false }, context: { userId: 'caller', supabase: { rpc } } })).rejects.toThrow('Your completion could not be saved. Please try again.');
  });
  it('rejects missing or mismatched acknowledgements', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ ...saved, completed: true }], error: null });
    await expect(handler({ data: { lessonId: lesson, completed: false }, context: { userId: 'caller', supabase: { rpc } } })).rejects.toThrow('could not be confirmed');
  });
});