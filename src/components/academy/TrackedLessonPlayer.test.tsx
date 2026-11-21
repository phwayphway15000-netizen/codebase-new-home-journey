import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PlayerCallbacks } from '@/lib/bunny-player-bridge';
const mocks = vi.hoisted(() => ({ save: vi.fn(), report: vi.fn(), connect: vi.fn(), seek: vi.fn(), destroy: vi.fn() }));
vi.mock('@/lib/watch-position.functions', () => ({ saveWatchPosition: mocks.save, recordWatchSegment: mocks.report }));
vi.mock('@/lib/bunny-player-bridge', () => ({ connectBunnyPlayer: mocks.connect }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/lms-query', () => ({ studentQuery: { queryKey: ['student'] } }));
import { TrackedLessonPlayer } from './TrackedLessonPlayer';
const props = { url: 'https://player.mediadelivery.net/embed/fixture', lessonId: 'lesson1', userId: 'test', duration: 100, initialPosition: 20 };
let callbacks: PlayerCallbacks; let client: QueryClient;
const row = (position: number) => ({ user_id: 'test', lesson_id: 'lesson1', position_seconds: position, completed: false, manual_completed: false, updated_at: '2026-11-21T04:30:00Z' });
beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks();
  mocks.connect.mockImplementation((_frame: unknown, _url: string, cb: PlayerCallbacks) => { callbacks = cb; return { seek: mocks.seek, destroy: mocks.destroy }; });
  mocks.report.mockResolvedValue({ lessonId: 'lesson1', watchedSeconds: 0, completed: false });
  mocks.save.mockImplementation(async ({ data }: { data: { position: number } }) => row(data.position));
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(['student'], { profile: { id: 'test' }, progress: [row(20)], watchStats: [] });
});
afterEach(() => { cleanup(); client.clear(); vi.useRealTimers(); });
function show(values = props) { return render(<QueryClientProvider client={client}><TrackedLessonPlayer {...values}/></QueryClientProvider>); }
async function event(name: 'play'|'pause'|'ended'|'timeupdate', seconds?: number) { await act(async () => { callbacks.event(name, seconds); await vi.advanceTimersByTimeAsync(0); }); }
it('resumes only on verified ready and never persists pre-seek zero position', async () => {
  show(); expect(mocks.seek).not.toHaveBeenCalled();
  act(() => callbacks.ready(true, true)); expect(mocks.seek).toHaveBeenCalledWith(20);
  await event('timeupdate',0); await event('pause'); expect(mocks.save).not.toHaveBeenCalled();
  await event('timeupdate',23); await event('pause');
  expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ data: { lessonId: 'lesson1', position: 23 } });
});
it('saved acknowledgements update progress without setting manual completion', async () => {
  show(); act(() => callbacks.ready(true, true)); await event('timeupdate',21); await event('ended',100);
  expect(client.getQueryData<{progress:ReturnType<typeof row>[]}>(['student'])?.progress[0]).toMatchObject({ position_seconds: 100, completed: false, manual_completed: false });
  expect(screen.getByText('Position saved')).toBeInTheDocument();
  expect(mocks.save.mock.calls[0]?.[0].data).not.toHaveProperty('completed');
});
it('shows save failure and keyboard-accessible retry saves the latest position', async () => {
  mocks.save.mockRejectedValueOnce(new Error('offline')); show({ ...props, initialPosition:0 }); act(() => callbacks.ready(true,true)); await event('timeupdate',24); await event('pause');
  const retry = screen.getByRole('button',{name:'Retry saving position'}); expect(retry).toBeEnabled();
  await event('timeupdate',30); await act(async () => { fireEvent.click(retry); await vi.advanceTimersByTimeAsync(0); });
  expect(mocks.save).toHaveBeenLastCalledWith({ data: { lessonId: 'lesson1', position: 30 } });
});
it('flushes observed position when the document goes into the background', async () => {
  show({ ...props, initialPosition:0 }); act(() => callbacks.ready(true,true)); await event('timeupdate',24);
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(0); });
  expect(mocks.save).toHaveBeenLastCalledWith({ data: { lessonId: 'lesson1', position: 24 } }); visibility.mockRestore();
});
it('does not let a late response update another account or start more writes', async () => {
  let finish: ((value: unknown) => void) | undefined;
  mocks.save.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  show({ ...props, initialPosition:0 }); act(() => callbacks.ready(true,true)); await event('timeupdate',25); await event('pause');
  client.setQueryData(['student'], { profile: { id:'other' }, progress:[] });
  await act(async () => { finish?.(row(25)); await vi.advanceTimersByTimeAsync(0); });
  await event('timeupdate',50); await event('pause');
  expect(client.getQueryData<{progress:unknown[]}>(['student'])?.progress).toEqual([]); expect(mocks.save).toHaveBeenCalledTimes(1);
});
it('unsubscribes on lesson departure and ignores old player events', async () => {
  const view = show(); act(() => callbacks.ready(true,true)); const old = callbacks;
  view.unmount(); await act(async () => { old.event('timeupdate',90); old.event('ended',100); await vi.advanceTimersByTimeAsync(15000); });
  expect(mocks.destroy).toHaveBeenCalled(); expect(mocks.save).not.toHaveBeenCalled();
});
it('does not seek into a finished video and honestly reports missing tracking support', () => {
  show({ ...props, initialPosition:100 }); act(() => callbacks.ready(false,false));
  expect(mocks.seek).not.toHaveBeenCalled(); expect(screen.getByText('Position tracking is unavailable.')).toBeInTheDocument();
});
const sent = () => mocks.report.mock.calls.map(c => c[0].data);
it('reports forward watched segments and a seek to the end never forms one segment', async () => {
  show({ ...props, initialPosition: 0 }); act(() => callbacks.ready(true, true));
  await event('play', 0); await event('timeupdate', 1); await event('timeupdate', 2); await event('timeupdate', 95); await event('timeupdate', 96); await event('ended');
  const segs = sent().filter(d => d.to > d.from || d.ended);
  expect(segs).toEqual([{ lessonId: 'lesson1', from: 0, to: 2, ended: false }, { lessonId: 'lesson1', from: 95, to: 96, ended: true }]);
});
it('marks the lesson completed only when the server says so', async () => {
  mocks.report.mockResolvedValue({ lessonId: 'lesson1', watchedSeconds: 92, completed: true });
  show({ ...props, initialPosition: 0 }); act(() => callbacks.ready(true, true));
  await event('play', 98); await event('timeupdate', 99); await event('ended');
  expect(client.getQueryData<{ watchStats: { completed_at: string | null }[] }>(['student'])?.watchStats[0]?.completed_at).toBeTruthy();
});
it('ignores time updates while paused and stops reporting after lesson switch', async () => {
  const view = show({ ...props, initialPosition: 0 }); act(() => callbacks.ready(true, true));
  await event('play', 0); await event('timeupdate', 2); await event('pause'); const n = mocks.report.mock.calls.length;
  await event('timeupdate', 3); await event('timeupdate', 50); expect(mocks.report.mock.calls.length).toBe(n);
  view.unmount(); await event('play', 0); expect(mocks.report.mock.calls.length).toBe(n);
});
