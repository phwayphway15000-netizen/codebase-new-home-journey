import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
const load = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/lesson-poster.functions', () => ({ getLessonPoster: load }));
import { LessonPoster } from './LessonPoster';
beforeEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });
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