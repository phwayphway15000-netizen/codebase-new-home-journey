import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ session: vi.fn(), remove: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: m.session },
  storage: { from: () => ({ remove: m.remove, getPublicUrl: () => ({ data: { publicUrl: 'https://example.test/cover.png' } }) }) },
} }));
import { uploadCover } from './course-cover-upload';

class Request {
  static latest: Request;
  timeout = 0;
  upload = { onprogress: null };
  ontimeout: (() => void) | null = null;
  open = vi.fn(); setRequestHeader = vi.fn(); send = vi.fn(); abort = vi.fn();
  constructor() { Request.latest = this; }
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('XMLHttpRequest', Request);
  m.session.mockResolvedValue({ data: { session: { access_token: 'test-only' } } });
});
describe('Cover upload interruptions', () => {
  it('cancellation before session lookup finishes never sends a file', async () => {
    let resolve: ((v: unknown) => void) | undefined;
    m.session.mockReturnValue(new Promise(r => { resolve = r; }));
    const job = uploadCover(new File(['x'], 'cover.png', { type: 'image/png' }), vi.fn());
    const rejected = expect(job.promise).rejects.toMatchObject({ name: 'AbortError' });
    job.cancel(); resolve?.({ data: { session: { access_token: 'test-only' } } });
    await rejected;
    expect(Request.latest.send).not.toHaveBeenCalled();
    expect(m.remove).not.toHaveBeenCalled();
  });
  it('a stalled request stops after two minutes without attempting unsafe deletion', async () => {
    const job = uploadCover(new File(['x'], 'cover.png', { type: 'image/png' }), vi.fn());
    const rejected = expect(job.promise).rejects.toThrow('The upload took too long');
    await Promise.resolve();
    expect(Request.latest.timeout).toBe(120000);
    expect(Request.latest.send).toHaveBeenCalledTimes(1);
    Request.latest.ontimeout?.();
    await rejected;
    expect(m.remove).not.toHaveBeenCalled();
  });
});