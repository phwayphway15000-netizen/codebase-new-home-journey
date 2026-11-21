import { beforeEach, expect, it, vi } from 'vitest';
const session = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: session } } }));
import { uploadLessonCover } from './lesson-cover-upload';
const lesson = '11111111-1111-4111-8111-111111111111'; const user = '22222222-2222-4222-8222-222222222222';
let xhr: FakeXhr | undefined;
class FakeXhr {
  upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
  open = vi.fn(); send = vi.fn(); setRequestHeader = vi.fn(); abort = vi.fn(() => this.onabort?.()); timeout = 0; status = 201;
  onload?: () => void; onerror?: () => void; ontimeout?: () => void; onabort?: () => void;
  constructor() { xhr = this; }
}
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal('XMLHttpRequest', FakeXhr); session.mockResolvedValue({ data: { session: { access_token: 'fixture', user: { id: user } } } }); });
it('uploads a unique lesson-bound private object without public URL or overwrite headers', async () => {
  const progress = vi.fn(); const upload = uploadLessonCover(new File(['x'], 'photo.jpg', { type: 'image/jpeg' }), lesson, progress);
  await vi.waitFor(() => expect(xhr?.send).toHaveBeenCalled());
  expect(xhr?.open.mock.calls[0]?.[1]).toContain(`/object/lesson-covers/lessons/${lesson}/${user}/`);
  expect(xhr?.setRequestHeader).toHaveBeenCalledWith('x-upsert', 'false'); expect(xhr?.timeout).toBe(120000);
  xhr?.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 }); expect(progress).toHaveBeenCalledWith(50);
  xhr?.onload?.(); const result = await upload.promise; expect(result.path).toMatch(/\.jpg$/); expect(result).not.toHaveProperty('url');
});
it('surfaces a storage permission denial without a successful path', async () => {
  const upload = uploadLessonCover(new File(['x'], 'photo.png', { type: 'image/png' }), lesson, vi.fn());
  await vi.waitFor(() => expect(xhr?.send).toHaveBeenCalled()); if (xhr) xhr.status = 403; xhr?.onload?.();
  await expect(upload.promise).rejects.toThrow('admin access');
});
it('cancellation before session lookup prevents sending any file', async () => {
  let resolve: ((value: unknown) => void) | undefined; session.mockImplementation(() => new Promise(r => { resolve = r; }));
  const upload = uploadLessonCover(new File(['x'], 'photo.jpg', { type: 'image/jpeg' }), lesson, vi.fn()); upload.cancel();
  resolve?.({ data: { session: { access_token: 'fixture', user: { id: user } } } });
  await expect(upload.promise).rejects.toMatchObject({ name: 'AbortError' }); expect(xhr?.send).not.toHaveBeenCalled();
});