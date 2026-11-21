import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ info: vi.fn(), upload: vi.fn(), size: vi.fn(), cancel: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/lesson-cover.functions', () => ({ getLessonCoverInfo: mocks.info }));
vi.mock('@/lib/lesson-cover-upload', () => ({ uploadLessonCover: mocks.upload }));
vi.mock('@/lib/course-cover-upload', () => ({ readImageSize: mocks.size }));
import { LessonCoverPicker } from './LessonCoverPicker';
const props = () => ({ lessonId: 'lesson', disabled: false, onChange: vi.fn(), onBusyChange: vi.fn(), onPendingChange: vi.fn() });
beforeEach(() => {
  vi.clearAllMocks(); mocks.info.mockResolvedValue({ configured: true, path: 'saved-path', url: 'https://example.test/private-signed' }); mocks.size.mockResolvedValue({ width: 1200, height: 675 });
  mocks.upload.mockReturnValue({ promise: Promise.resolve({ path: 'new-path' }), cancel: mocks.cancel });
  URL.createObjectURL = vi.fn().mockReturnValue('blob:preview'); URL.revokeObjectURL = vi.fn();
});
async function select(type = 'image/jpeg', size = 1) {
  await screen.findByRole('button', { name: 'Replace cover photo' });
  fireEvent.change(screen.getByLabelText('Lesson cover photo file'), { target: { files: [new File(['x'.repeat(size)], 'cover.jpg', { type })] } });
}
it('disables all uploads before shared backend activation', async () => {
  mocks.info.mockResolvedValue({ configured: false, path: null, url: null }); render(<LessonCoverPicker {...props()} />);
  await screen.findByText(/awaiting activation/); expect(screen.getByRole('button', { name: 'Choose cover photo' })).toBeDisabled(); expect(mocks.upload).not.toHaveBeenCalled();
});
it('rejects unsupported type, over 5 MB and undersized dimensions without uploads', async () => {
  render(<LessonCoverPicker {...props()} />); await select('application/pdf'); await screen.findByText('Choose a JPG, PNG or WebP picture.');
  await select('image/jpeg', 5 * 1024 * 1024 + 1); await screen.findByText(/larger than 5 MB/);
  mocks.size.mockResolvedValue({ width: 599, height: 300 }); await select(); await screen.findByText(/too small/); expect(mocks.upload).not.toHaveBeenCalled();
});
it('previews locally, uploads only on explicit action, and returns the expected saved cover', async () => {
  const p = props(); render(<LessonCoverPicker {...p} />); await select();
  await screen.findByRole('button', { name: 'Upload cover photo' }); expect(mocks.upload).not.toHaveBeenCalled();
  expect(screen.getByAltText('Lesson cover preview')).toHaveAttribute('src', 'blob:preview');
  fireEvent.click(screen.getByRole('button', { name: 'Upload cover photo' }));
  await waitFor(() => expect(p.onChange).toHaveBeenLastCalledWith({ path: 'new-path', expected: 'saved-path' }));
  expect(p.onPendingChange).toHaveBeenLastCalledWith(false);
});
it('retains a failed file for explicit retry and cancellation restores the saved cover without deletes', async () => {
  mocks.upload.mockImplementationOnce(() => ({ promise: Promise.reject(new Error('Offline')), cancel: mocks.cancel }));
  const p = props(); render(<LessonCoverPicker {...p} />); await select(); fireEvent.click(await screen.findByRole('button', { name: 'Upload cover photo' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Retry cover upload' })); await screen.findByText(/Cover uploaded/);
  expect(mocks.upload).toHaveBeenCalledTimes(2); fireEvent.click(screen.getByRole('button', { name: 'Cancel cover change' }));
  expect(p.onChange).toHaveBeenLastCalledWith(null); expect(screen.getByAltText('Lesson cover preview')).toHaveAttribute('src', 'https://example.test/private-signed');
});
it('cancels an in-flight upload and ignores a late successful result', async () => {
  let resolve: ((v: { path: string }) => void) | undefined;
  mocks.upload.mockReturnValue({ promise: new Promise(r => { resolve = r; }), cancel: mocks.cancel });
  const p = props(); render(<LessonCoverPicker {...p} />); await select(); fireEvent.click(await screen.findByRole('button', { name: 'Upload cover photo' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel cover upload' })); resolve?.({ path: 'late-path' });
  await waitFor(() => expect(mocks.cancel).toHaveBeenCalled()); expect(p.onChange).not.toHaveBeenCalledWith({ path: 'late-path', expected: 'saved-path' });
});
it('clears stale readiness when retrying fails, so a previously configured picker cannot upload', async () => {
  render(<LessonCoverPicker {...props()} />);
  await screen.findByRole('button', { name: 'Replace cover photo' });
  fireEvent.error(screen.getByAltText('Lesson cover preview'));
  mocks.info.mockRejectedValueOnce(new Error('Unavailable'));
  fireEvent.click(await screen.findByRole('button', { name: 'Retry cover details' }));
  await waitFor(() => expect(mocks.info).toHaveBeenCalledTimes(2));
  await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: 'Choose cover photo' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Lesson cover photo file'), { target: { files: [new File(['x'], 'cover.jpg', { type: 'image/jpeg' })] } });
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(mocks.size).not.toHaveBeenCalled();
});