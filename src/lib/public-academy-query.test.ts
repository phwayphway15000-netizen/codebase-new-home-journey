import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('./public-academy.functions', () => ({ getPublicAcademy: () => mock.read() }));
import { academyQuery, isProgressivePublicPath, prefetchAcademy } from './public-academy-query';
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
describe('public catalog loading', () => {
  it('deduplicates homepage/nav/catalog prefetch and reads for sixty seconds', async () => {
    const cache = new QueryClient(); mock.read.mockResolvedValue({ courses: [{ title: 'AI Coding' }], modules: [], lessons: [], settings: [], cms: [] });
    prefetchAcademy(cache); prefetchAcademy(cache);
    const data = await cache.fetchQuery(academyQuery);
    await cache.fetchQuery(academyQuery);
    expect(mock.read).toHaveBeenCalledTimes(1);
    expect(data.courses[0]?.title).toBe('AI Coding');
    expect(academyQuery.staleTime).toBe(60_000);
    cache.clear();
  });
  it('returns cached catalog during background revalidation after sixty seconds', async () => {
    const cache = new QueryClient(); vi.useFakeTimers();
    mock.read.mockResolvedValueOnce({ courses: [{ title: 'AI Coding' }], modules: [], lessons: [], settings: [], cms: [] });
    await cache.fetchQuery(academyQuery); vi.advanceTimersByTime(60_001);
    let resolve: ((value: unknown) => void) | undefined;
    mock.read.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    const background = cache.prefetchQuery(academyQuery);
    expect(cache.getQueryData(academyQuery.queryKey)).toMatchObject({ courses: [{ title: 'AI Coding' }] });
    if (!resolve) throw new Error('Background request did not start');
    resolve({ courses: [{ title: 'AI Coding' }], modules: [], lessons: [], settings: [], cms: [] });
    await background; expect(mock.read).toHaveBeenCalledTimes(2); cache.clear();
  });
  it('only skips blocking identity work for the requested public data pages', () => {
    for (const path of ['/', '/courses', '/courses/ai-coding', '/about']) expect(isProgressivePublicPath(path)).toBe(true);
    for (const path of ['/dashboard', '/admin/courses', '/learn/ai-coding', '/payments']) expect(isProgressivePublicPath(path)).toBe(false);
  });
});