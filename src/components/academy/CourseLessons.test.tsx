import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const calls = vi.hoisted(() => ({ create: vi.fn(), start: vi.fn(), publish: vi.fn(), update: vi.fn(), move: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn, createServerFn: () => { const b: any = { middleware: () => b, inputValidator: () => b, handler: () => b }; return b; } }));
vi.mock('@/lib/bunny-lessons.functions', () => ({ createLessonUpload: calls.create, resumeLessonUpload: vi.fn(), refreshLessonVideos: vi.fn().mockResolvedValue([]), setLessonPublished: calls.publish, moveLesson: calls.move, deleteCourseLesson: vi.fn(), updateLessonDetails: calls.update }));
vi.mock('@/lib/lesson-poster.functions', () => ({ getLessonPoster: vi.fn().mockResolvedValue({ image: null }) }));
vi.mock('@/lib/lesson-cover.functions', () => ({ getLessonCoverInfo: vi.fn().mockResolvedValue({ configured: false, path: null, url: null }), saveLessonWithCover: vi.fn() }));
vi.mock('tus-js-client', () => ({ Upload: class { constructor(public file: File, public opts: any) {} findPreviousUploads = async () => []; resumeFromPreviousUpload() {} start() { calls.start(this.opts); } abort() { return Promise.resolve(); } } }));
import { CourseLessons } from './CourseLessons';

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
const lesson = { id: 'l1', module_id: 'm', title: 'Welcome', description: '', position: 0, status: 'draft', video_status: 'processing', duration_seconds: 0, auto_publish: true };

describe('Add lesson upload form', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it('shows an empty course with an upload call to action', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[]} />);
    expect(screen.getByText('No lessons yet')).toBeInTheDocument();
  });
  it('rejects non-video files and keeps Upload disabled', async () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /Add lesson/ }));
    fireEvent.change(document.querySelector('input[type=file].sr-only')!, { target: { files: [new File(['x'], 'notes.pdf', { type: 'application/pdf' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose an MP4');
    expect(screen.getByRole('button', { name: /Upload lesson/ })).toBeDisabled();
  });
  it('double-clicking Upload creates one lesson and starts one direct upload with presigned headers only', async () => {
    let resolve!: (v: unknown) => void;
    calls.create.mockImplementation(() => new Promise(r => { resolve = r; }));
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /Add lesson/ }));
    fireEvent.change(document.querySelector('input[type=file].sr-only')!, { target: { files: [new File(['video'], 'Intro lesson.mp4', { type: 'video/mp4' })] } });
    expect((screen.getByLabelText('Lesson title') as HTMLInputElement).value).toBe('Intro lesson');
    const button = screen.getByRole('button', { name: /Upload lesson/ });
    fireEvent.click(button); fireEvent.click(button);
    resolve({ lessonId: 'l1', videoId: '32d140e2-e4f4-4eec-9d53-20371e9be607', libraryId: '759', expirationTime: 2000000000, signature: 'sig', filetype: 'video/mp4', title: 'Intro lesson', fresh: true });
    await waitFor(() => expect(calls.start).toHaveBeenCalledTimes(1));
    expect(calls.create).toHaveBeenCalledTimes(1);
    const opts = calls.start.mock.calls[0]![0];
    expect(opts.endpoint).toBe('https://video.bunnycdn.com/tusupload');
    expect(Object.keys(opts.headers).sort()).toEqual(['AuthorizationExpire', 'AuthorizationSignature', 'LibraryId', 'VideoId']);
    expect(opts.retryDelays.length).toBeGreaterThan(5);
    expect(opts.metadata).toEqual({ filetype: 'video/mp4', title: 'Intro lesson' });
  });
  it('shows processing status for lessons still encoding', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[lesson]} />);
    expect(screen.getByText(/^Processing/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
  });
  it('offers Publish only once the video is ready', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[{ ...lesson, video_status: 'ready', auto_publish: false }]} />);
    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
  });
  it('requires confirmation before publishing through the existing authorized action', async () => {
    calls.publish.mockResolvedValue({ ok: true });
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[{ ...lesson, video_status: 'ready', auto_publish: false }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(calls.publish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Publish lesson' }));
    await waitFor(() => expect(calls.publish).toHaveBeenCalledWith({ data: { lessonId: 'l1', published: true } }));
  });
  it('keeps the lesson editor and typed details when save fails', async () => {
    calls.update.mockRejectedValue(new Error('Network unavailable'));
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[lesson]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome' }));
    fireEvent.change(screen.getByLabelText('Lesson title'), { target: { value: 'Changed title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save lesson' }));
    await waitFor(() => expect(calls.update).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retry save' })).toBeEnabled());
    expect(screen.getByLabelText('Lesson title')).toHaveValue('Changed title');
  });
  it('filters title/description and visibility without reindexing or persisting order', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[{ ...lesson, video_status: 'ready', title: 'First' }, { ...lesson, id: 'l2', title: 'Second', description: 'Audience planning', position: 1, status: 'published', video_status: 'ready' }]} />);
    fireEvent.change(screen.getByLabelText('Search lessons'), { target: { value: 'audience' } });
    expect(screen.queryByRole('button', { name: 'Edit First' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move Second up' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Visibility'), { target: { value: 'draft' } });
    expect(screen.getByText('No matching lessons')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('button', { name: 'Move Second up' })).toBeEnabled();
    expect(calls.move).not.toHaveBeenCalled();
  });
  it('keeps order controls available after failure and only retries on another explicit action', async () => {
    calls.move.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValue({ ok: true });
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[{ ...lesson, video_status: 'ready', title: 'First' }, { ...lesson, id: 'l2', title: 'Second', position: 1, video_status: 'ready' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move Second up' }));
    await screen.findByRole('alert');
    expect(calls.move).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Move Second up' }));
    await waitFor(() => expect(calls.move).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(calls.move).toHaveBeenLastCalledWith({ data: { lessonId: 'l2', direction: 'up' } });
  });
  it('preserves unsaved edits on close and retries saving the same details', async () => {
    calls.update.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({ ok: true });
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[lesson]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome' }));
    fireEvent.change(screen.getByLabelText('Lesson title'), { target: { value: 'Updated introduction' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save lesson' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.update).toHaveBeenCalledTimes(2);
    expect(calls.update).toHaveBeenLastCalledWith({ data: { lessonId: 'l1', title: 'Updated introduction', description: '', autoPublish: true } });
  });
  it('discarding typed details never calls persistence', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[lesson]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome' }));
    fireEvent.change(screen.getByLabelText('Description (optional)'), { target: { value: 'Unsaved description' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.update).not.toHaveBeenCalled();
  });
  it('opens the correct card editor with video status and closes clean edits without saving', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[lesson]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Lesson title')).toHaveValue('Welcome');
    expect(screen.getByRole('region', { name: 'Lesson video' })).toHaveTextContent('Processing');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.update).not.toHaveBeenCalled();
  });
  it('keeps existing interrupted-video recovery in the card popup', () => {
    wrap(<CourseLessons courseId="c" courseTitle="Strategy" lessons={[{ ...lesson, video_status: 'unconfigured' }]} />);
    expect(screen.queryByRole('button', { name: 'Resume upload' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome' }));
    expect(screen.getByRole('button', { name: 'Resume upload' })).toBeEnabled();
    expect(calls.create).not.toHaveBeenCalled();
  });
});
