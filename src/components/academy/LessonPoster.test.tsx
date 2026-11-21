import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
const load = vi.hoisted(() => vi.fn());
const custom = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/lesson-poster.functions', () => ({ getLessonPoster: load }));
vi.mock('@/lib/lesson-cover.functions', () => ({ getLessonCoverInfo: custom }));
import { LessonPoster } from './LessonPoster';
beforeEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); custom.mockResolvedValue({ configured: false, path: null, url: null }); });
it('lazy-loads visible cards and does not load an off-screen poster', async () => {
  let visible: IntersectionObserverCallback | undefined;
  vi.stubGlobal('IntersectionObserver', class { constructor(cb: IntersectionObserverCallback) { visible = cb; } observe() {} disconnect() {} });
  load.mockResolvedValue({ image: 'data:image/jpeg;base64,/9j/AA==' });
  const result = render(<LessonPoster lessonId="one" number={1} />);
  expect(load).not.toHaveBeenCalled();
  visible?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  await waitFor(() => expect(result.container.querySelector('img')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/AA=='));
  expect(load).toHaveBeenCalledWith({ data: { lessonId: 'one' } });
  const img = result.container.querySelector('img'); if (!img) throw new Error('Missing poster');
  fireEvent.error(img); expect(result.container.querySelector('img')).toBeNull();
});
it('keeps the placeholder when private image access fails', async () => {
  load.mockRejectedValue(new Error('denied'));
  const result = render(<LessonPoster lessonId="one" number={1} />);
  await waitFor(() => expect(load).toHaveBeenCalled());
  expect(result.container.querySelector('img')).toBeNull();
});
it('prefers a saved private cover and falls back to provider on expired image access', async () => {
  custom.mockResolvedValue({ configured: true, path: 'private', url: 'https://example.test/object/sign/lesson-covers/image?token=short' });
  load.mockResolvedValue({ image: 'data:image/jpeg;base64,/9j/AA==' });
  const result = render(<LessonPoster lessonId="one" number={1} />);
  await waitFor(() => expect(result.container.querySelector('img')).toHaveAttribute('src', expect.stringContaining('/object/sign/')));
  expect(load).not.toHaveBeenCalled();
  const image = result.container.querySelector('img'); if (!image) throw new Error('Missing private cover'); fireEvent.error(image);
  await waitFor(() => expect(result.container.querySelector('img')).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/AA=='));
  expect(load).toHaveBeenCalledTimes(1);
});