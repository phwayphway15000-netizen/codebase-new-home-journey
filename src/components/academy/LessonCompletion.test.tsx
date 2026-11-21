import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider, useSuspenseQuery } from '@tanstack/react-query';
const mocks = vi.hoisted(() => ({ save: vi.fn(), read: vi.fn() }));
vi.mock('@/lib/lesson-completion.functions', () => ({ setLessonCompletion: mocks.save }));
vi.mock('@/lib/lms.functions', () => ({ getStudent: mocks.read, getPublicAcademy: vi.fn(), getAdmin: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
import { LessonCompletion } from './LessonCompletion';
import { studentQuery } from '@/lib/lms-query';
import { useStudentProgressRefresh } from '@/hooks/use-student-progress-refresh';
import type { getStudent } from '@/lib/lms.functions';

type Student = Awaited<ReturnType<typeof getStudent>>;
type Row = Student['progress'][number];
const user = '11111111-1111-4111-8111-111111111111';
const first = '55555555-5555-4555-8555-555555555555';
const second = '66666666-6666-4666-8666-666666666666';
function student(id = user): Student {
  return { profile: { id, email: 'test@example.invalid', display_name: 'Test', legacy_user_id: null, created_at: '2026-11-21', updated_at: '2026-11-21' }, admin: false, enrollments: [], orders: [], devices: [], deviceSession: 'available', codeStatus: {}, progress: [] };
}
let durable: Student;
let cache: QueryClient;
let version: number;
function row(id: string, completed: boolean, position = 76): Row {
  version += 1;
  return { lesson_id: id, user_id: user, completed, manual_completed: completed, position_seconds: position, updated_at: new Date(Date.UTC(2026, 10, 21, 3, 0, version)).toISOString() };
}
function Learner({ id = first, active = true }: { id?: string; active?: boolean }) {
  const { data } = useSuspenseQuery(studentQuery);
  return <LessonCompletion key={`${data.profile?.id}:${id}`} lessonId={id} userId={data.profile?.id ?? ''} completed={data.progress.find(p => p.lesson_id === id)?.completed ?? false} active={active} />;
}
function Reentry() { useStudentProgressRefresh(user); return <Learner />; }
function wrap(child: React.ReactNode) { return <QueryClientProvider client={cache}>{child}</QueryClientProvider>; }
beforeEach(() => {
  vi.clearAllMocks(); version = 0; durable = student();
  cache = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  cache.setQueryData(studentQuery.queryKey, durable);
  mocks.read.mockImplementation(async () => durable);
  mocks.save.mockImplementation(async ({ data }: { data: { lessonId: string; completed: boolean } }) => {
    const previous = durable.progress.find(p => p.lesson_id === data.lessonId);
    const saved = row(data.lessonId, data.completed, previous?.position_seconds ?? 0);
    durable = { ...durable, progress: [...durable.progress.filter(p => p.lesson_id !== data.lessonId), saved] };
    return saved;
  });
});

describe('manual completion UI with real Query cache and mocked writes', () => {
  it('confirms complete then incomplete and preserves position in the shared student cache', async () => {
    durable = { ...durable, progress: [row(first, false)] }; cache.setQueryData(studentQuery.queryKey, durable);
    render(wrap(<Learner />));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Complete' }));
    await screen.findByRole('button', { name: 'Mark as Incomplete' });
    expect(cache.getQueryData(studentQuery.queryKey)?.progress[0]).toMatchObject({ completed: true, position_seconds: 76 });
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Incomplete' }));
    await screen.findByRole('button', { name: 'Mark as Complete' });
    expect(cache.getQueryData(studentQuery.queryKey)?.progress[0]).toMatchObject({ completed: false, position_seconds: 76 });
    expect(mocks.read).toHaveBeenCalled();
  });
  it('keeps confirmed status on failure and retries the same incomplete intent', async () => {
    durable = { ...durable, progress: [row(first, true)] }; cache.setQueryData(studentQuery.queryKey, durable);
    mocks.save.mockRejectedValueOnce(new Error('Connection lost. Please try again.'));
    render(wrap(<Learner />));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Incomplete' }));
    await screen.findByRole('alert');
    expect(cache.getQueryData(studentQuery.queryKey)?.progress[0]?.completed).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry saving' }));
    await screen.findByRole('button', { name: 'Mark as Complete' });
    expect(mocks.save.mock.calls.map(c => c[0].data)).toEqual([{ lessonId: first, completed: false }, { lessonId: first, completed: false }]);
  });
  it('blocks double clicks until the request is acknowledged', async () => {
    let finish: ((value: Row) => void) | undefined;
    mocks.save.mockImplementationOnce(() => new Promise<Row>(resolve => { finish = resolve; }));
    render(wrap(<Learner />));
    const button = screen.getByRole('button', { name: 'Mark as Complete' });
    fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    await screen.findByRole('button', { name: 'Saving…' });
    expect(cache.getQueryData(studentQuery.queryKey)?.progress).toEqual([]);
    const saved = row(first, true, 0); durable = { ...durable, progress: [saved] };
    await act(async () => { finish?.(saved); });
    await screen.findByRole('button', { name: 'Mark as Incomplete' });
  });
  it('late acknowledgement after switching lessons updates only the original lesson', async () => {
    let finish: ((value: Row) => void) | undefined;
    mocks.save.mockImplementationOnce(() => new Promise<Row>(resolve => { finish = resolve; }));
    const view = render(wrap(<Learner />));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Complete' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    view.rerender(wrap(<Learner id={second} />));
    const saved = row(first, true, 0); durable = { ...durable, progress: [saved] };
    await act(async () => { finish?.(saved); });
    await waitFor(() => expect(cache.getQueryData(studentQuery.queryKey)?.progress[0]?.lesson_id).toBe(first));
    expect(screen.getByRole('button', { name: 'Mark as Complete' })).toBeEnabled();
    expect(cache.getQueryData(studentQuery.queryKey)?.progress.some(p => p.lesson_id === second)).toBe(false);
  });
  it('does not insert a departed account’s late response into the next account cache', async () => {
    let finish: ((value: Row) => void) | undefined;
    mocks.save.mockImplementationOnce(() => new Promise<Row>(resolve => { finish = resolve; }));
    render(wrap(<Learner />)); fireEvent.click(screen.getByRole('button', { name: 'Mark as Complete' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    const next = student('22222222-2222-4222-8222-222222222222'); durable = next;
    await act(async () => { cache.setQueryData(studentQuery.queryKey, next); });
    await act(async () => { finish?.(row(first, true, 0)); });
    expect(cache.getQueryData(studentQuery.queryKey)?.profile?.id).toBe(next.profile?.id);
    expect(cache.getQueryData(studentQuery.queryKey)?.progress).toEqual([]);
  });
  it('expired or revoked access disables completion without sending a write', () => {
    render(wrap(<Learner active={false} />));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Complete' }));
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it('returning to a lesson with an unfinished save cannot submit a duplicate', async () => {
    let finish: ((value: Row) => void) | undefined;
    mocks.save.mockImplementationOnce(() => new Promise<Row>(resolve => { finish = resolve; }));
    const view = render(wrap(<Learner />));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Complete' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    view.rerender(wrap(<Learner id={second} />));
    view.rerender(wrap(<Learner />));
    await screen.findByRole('button', { name: 'Saving…' });
    fireEvent.click(screen.getByRole('button', { name: 'Saving…' }));
    expect(mocks.save).toHaveBeenCalledTimes(1);
    const saved = row(first, true, 0); durable = { ...durable, progress: [saved] };
    await act(async () => { finish?.(saved); });
    await screen.findByRole('button', { name: 'Mark as Incomplete' });
  });
  it('a late older acknowledgement does not replace a newer cross-device state', async () => {
    let finish: ((value: Row) => void) | undefined;
    mocks.save.mockImplementationOnce(() => new Promise<Row>(resolve => { finish = resolve; }));
    render(wrap(<Learner />));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Complete' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    const older = row(first, true, 0); const newer = row(first, false, 0);
    durable = { ...durable, progress: [newer] };
    await act(async () => { cache.setQueryData(studentQuery.queryKey, durable); finish?.(older); });
    await waitFor(() => expect(cache.getQueryData(studentQuery.queryKey)?.progress[0]?.updated_at).toBe(newer.updated_at));
    expect(cache.getQueryData(studentQuery.queryKey)?.progress[0]?.completed).toBe(false);
  });
  it('re-entry and visibility refresh read persisted completion from another device', async () => {
    render(wrap(<Reentry />));
    await waitFor(() => expect(mocks.read).toHaveBeenCalled());
    durable = { ...durable, progress: [row(first, true)] };
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    fireEvent(document, new Event('visibilitychange'));
    await screen.findByRole('button', { name: 'Mark as Incomplete' });
    expect(mocks.save).not.toHaveBeenCalled();
  });
});