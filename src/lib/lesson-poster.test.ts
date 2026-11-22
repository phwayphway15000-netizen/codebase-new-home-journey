import { beforeEach, describe, expect, it, vi } from 'vitest';
import { posterUrl, readPoster } from './lesson-poster.server';
const provider = vi.hoisted(() => ({ request: vi.fn(), read: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (f: unknown) => f }; return b; } }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseStatus: vi.fn(), setResponseHeader: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./bunny-video.server', () => ({ bunnyConfig: () => ({ library: '759', token: 'secret' }), decryptGuid: async () => 'video-guid', guidPattern: /^video-guid$/, libraryRequest: provider.request, safeVideo: () => ({ guid: 'video-guid', ready: true }) }));
import { getLessonPoster } from './lesson-poster.functions';
const run = (admin: boolean, library = '759') => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: { library_id: library, encrypted_video: 'cipher' }, error: null }) };
  return (getLessonPoster as unknown as (x: unknown) => Promise<unknown>)({ data: { lessonId: 'lesson' }, context: { userId: 'user', supabase: { rpc: async () => ({ data: admin, error: null }), from: () => chain } } });
};
describe('private admin video posters', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });
  it('accepts only an exact provider still-image URL without credentials or tokens', () => {
    const raw = { thumbnailUrl: 'https://vz-fixture.b-cdn.net/video-guid/thumbnail.jpg', thumbnailFileName: 'thumbnail.jpg' };
    expect(posterUrl(raw, 'video-guid')).toBe(raw.thumbnailUrl);
    for (const url of ['https://evil.test/video-guid/thumbnail.jpg', raw.thumbnailUrl + '?token=private', 'https://vz-fixture.b-cdn.net/video-guid/playlist.m3u8', 'https://vz-fixture.b-cdn.net/other/thumbnail.jpg', 'http://vz-fixture.b-cdn.net/video-guid/thumbnail.jpg']) expect(posterUrl({ ...raw, thumbnailUrl: url }, 'video-guid')).toBeNull();
  });
  it('denies students before any provider call', async () => {
    await expect(run(false)).rejects.toThrow('Permission denied'); expect(provider.request).not.toHaveBeenCalled();
  });
  it('does not fetch a mapping from another library', async () => {
    expect(await run(true, '999')).toEqual({ image: null }); expect(provider.request).not.toHaveBeenCalled();
  });
  it('falls back when metadata has no poster and requests metadata only', async () => {
    provider.request.mockResolvedValue({ thumbnailFileName: 'thumbnail.jpg' });
    expect(await run(true)).toEqual({ image: null }); expect(provider.request).toHaveBeenCalledWith('/video-guid');
  });
  it('returns image bytes only, never the provider URL or GUID', async () => {
    provider.request.mockResolvedValue({ thumbnailFileName: 'thumbnail.jpg', thumbnailUrl: 'https://vz-fixture.b-cdn.net/video-guid/thumbnail.jpg' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new Uint8Array([255,216,255,0]), { headers: { 'Content-Type': 'image/jpeg' } })));
    const result = await run(true); expect(result).toEqual({ image: 'data:image/jpeg;base64,/9j/AA==' });
    expect(JSON.stringify(result)).not.toMatch(/video-guid|b-cdn|secret|token/);
  });
  it('does not follow redirects or return non-image/oversize data', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status: 302 })).mockResolvedValueOnce(new Response('html', { headers: { 'Content-Type': 'image/jpeg' } })).mockResolvedValueOnce(new Response(null, { headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(512 * 1024 + 1) } }));
    vi.stubGlobal('fetch', fetcher);
    for (let i = 0; i < 3; i++) expect(await readPoster('https://vz-fixture.b-cdn.net/video-guid/thumbnail.jpg')).toBeNull();
    expect(fetcher.mock.calls[0]?.[1].redirect).toBe('manual');
  });
});