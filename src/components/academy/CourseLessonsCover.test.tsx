import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const calls = vi.hoisted(() => ({ save: vi.fn(), update: vi.fn(), info: vi.fn(), upload: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/bunny-lessons.functions', () => ({ createLessonUpload: vi.fn(), resumeLessonUpload: vi.fn(), refreshLessonVideos: vi.fn().mockResolvedValue([]), setLessonPublished: vi.fn(), moveLesson: vi.fn(), deleteCourseLesson: vi.fn(), updateLessonDetails: calls.update }));
vi.mock('@/lib/lesson-poster.functions', () => ({ getLessonPoster: vi.fn().mockResolvedValue({ image: null }) }));
vi.mock('@/lib/lesson-cover.functions', () => ({ getLessonCoverInfo: calls.info, saveLessonWithCover: calls.save }));
vi.mock('@/lib/lesson-cover-upload', () => ({ uploadLessonCover: calls.upload }));
vi.mock('@/lib/course-cover-upload', () => ({ readImageSize: vi.fn().mockResolvedValue({ width: 1200, height: 675 }) }));
import { CourseLessons } from './CourseLessons';
const lesson = { id: 'lesson-one', module_id: 'm', title: 'Welcome', description: '', position: 0, status: 'draft', video_status: 'ready', duration_seconds: 60, auto_publish: false };
beforeEach(() => {
  vi.clearAllMocks(); calls.info.mockResolvedValue({ configured: true, path: 'saved-cover', url: null }); calls.save.mockResolvedValue({ ok: true });
  calls.upload.mockImplementation(() => ({ promise: Promise.resolve({ path: 'new-cover' }), cancel: vi.fn() }));
  URL.createObjectURL = vi.fn().mockReturnValue('blob:preview'); URL.revokeObjectURL = vi.fn();
});
async function setup() {
  const cache = new QueryClient(); const invalidate = vi.spyOn(cache, 'invalidateQueries');
  render(<QueryClientProvider client={cache}><CourseLessons courseId="course" courseTitle="Strategy" lessons={[lesson, { ...lesson, id: 'lesson-two', title: 'Second', position: 1 }]} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Choose cover photo' })).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Lesson cover photo file'), { target: { files: [new File(['x'], 'cover.jpg', { type: 'image/jpeg' })] } });
  await screen.findByRole('button', { name: 'Upload cover photo' });
  return { invalidate };
}
it('blocks save for a selected but unuploaded picture, then atomically persists and refreshes cards', async () => {
  const { invalidate } = await setup(); expect(screen.getByRole('button', { name: 'Save lesson' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Upload cover photo' })); await screen.findByText(/Cover uploaded/);
  fireEvent.click(screen.getByRole('button', { name: 'Save lesson' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(calls.save).toHaveBeenCalledWith({ data: { lessonId: 'lesson-one', title: 'Welcome', description: '', autoPublish: false, coverPath: 'new-cover', expectedPath: 'saved-cover' } });
  expect(calls.update).not.toHaveBeenCalled(); expect(invalidate).toHaveBeenCalledWith({ queryKey: ['admin'] }); expect(invalidate).toHaveBeenCalledWith({ queryKey: ['academy'] });
});
it('retains uploaded cover on failed save, retries same payload, and does not reupload', async () => {
  calls.save.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({ ok: true }); await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Upload cover photo' })); await screen.findByText(/Cover uploaded/);
  fireEvent.click(screen.getByRole('button', { name: 'Save lesson' })); fireEvent.click(await screen.findByRole('button', { name: 'Retry save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(calls.save).toHaveBeenCalledTimes(2); expect(calls.save.mock.calls[0]).toEqual(calls.save.mock.calls[1]); expect(calls.upload).toHaveBeenCalledTimes(1);
});
it('discards replacement safely, never saves/deletes old cover and does not leak it to another lesson editor', async () => {
  await setup(); fireEvent.click(screen.getByRole('button', { name: 'Upload cover photo' })); await screen.findByText(/Cover uploaded/);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Second' })); await waitFor(() => expect(calls.info).toHaveBeenCalledWith({ data: { lessonId: 'lesson-two' } }));
  expect(screen.queryByText(/Cover uploaded/)).not.toBeInTheDocument(); expect(calls.save).not.toHaveBeenCalled(); expect(calls.update).not.toHaveBeenCalled();
});