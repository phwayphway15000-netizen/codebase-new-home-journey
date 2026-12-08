import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ upload: vi.fn(), size: vi.fn() }));
vi.mock('@/lib/course-cover-upload', () => ({ uploadCover: m.upload, readImageSize: m.size, removeCovers: vi.fn() }));
import { CoverImagePicker } from './CoverImagePicker';

const file = (type = 'image/png', size = 2000) => new File([new Uint8Array(size)], 'c', { type });
function setup(value = '') {
  const onUploaded = vi.fn(); const onBusy = vi.fn();
  const view = render(<CoverImagePicker value={value} onUploaded={onUploaded} onBusyChange={onBusy} />);
  const input = view.container.querySelector('input[type=file]') as HTMLInputElement;
  return { onUploaded, onBusy, input, unmount: view.unmount };
}
beforeEach(() => { vi.clearAllMocks(); globalThis.URL.createObjectURL = vi.fn(() => 'blob:x'); globalThis.URL.revokeObjectURL = vi.fn(); m.size.mockResolvedValue({ width: 1200, height: 480 }); });

describe('CoverImagePicker', () => {
  it('rejects an unsupported type without uploading', async () => {
    const { input } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file('image/gif')] } }); });
    expect(screen.getByRole('alert').textContent).toMatch(/JPG, PNG or WebP/);
    expect(m.upload).not.toHaveBeenCalled();
  });
  it('rejects a too-small picture without uploading', async () => {
    m.size.mockResolvedValue({ width: 300, height: 200 });
    const { input } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    expect(screen.getByRole('alert').textContent).toMatch(/too small/);
    expect(m.upload).not.toHaveBeenCalled();
  });
  it('uploads, reports the new link, and offers replacement', async () => {
    m.upload.mockImplementation((_f: File, p: (n: number) => void) => { p(50); return { promise: Promise.resolve({ url: 'https://x/c.png', path: 'courses/a.png' }), cancel: vi.fn() }; });
    const { input, onUploaded, onBusy } = setup('https://cdn.example.com/old.png');
    expect(screen.getByRole('button', { name: /Replace cover image/ })).toBeTruthy();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    expect(onUploaded).toHaveBeenCalledWith('https://x/c.png');
    expect(onBusy).toHaveBeenNthCalledWith(1, true); expect(onBusy).toHaveBeenLastCalledWith(false);
  });
  it('shows the admin-only message when the upload is refused', async () => {
    m.upload.mockReturnValue({ promise: Promise.reject(new Error('Only admins can upload course images. Sign in again and try again.')), cancel: vi.fn() });
    const { input, onUploaded } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    expect(screen.getByRole('alert').textContent).toMatch(/Only admins/);
    expect(onUploaded).not.toHaveBeenCalled();
  });
  it('cancel stops the upload quietly and keeps the old cover', async () => {
    let reject: ((e: unknown) => void) | undefined; const cancel = vi.fn(() => reject?.(new DOMException('x', 'AbortError')));
    m.upload.mockReturnValue({ promise: new Promise((_, r) => { reject = r; }), cancel });
    const { input, onUploaded } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Cancel upload/ })); });
    expect(cancel).toHaveBeenCalled(); expect(onUploaded).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('retries a failed upload using the selected file and preserves the saved cover until success', async () => {
    m.upload.mockReturnValueOnce({ promise: Promise.reject(new Error('Connection problem')), cancel: vi.fn() })
      .mockReturnValueOnce({ promise: Promise.resolve({ url: 'https://x/new.png' }), cancel: vi.fn() });
    const chosen = file(); const { input, onUploaded } = setup('https://x/saved.png');
    await act(async () => { fireEvent.change(input, { target: { files: [chosen] } }); });
    expect(screen.getByAltText('Course cover preview')).toHaveAttribute('src', 'https://x/saved.png');
    expect(onUploaded).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry upload' })); });
    expect(m.upload.mock.calls[1]?.[0]).toBe(chosen);
    expect(onUploaded).toHaveBeenCalledWith('https://x/new.png');
    expect(screen.queryByRole('button', { name: 'Retry upload' })).toBeNull();
  });
  it('cancelling while dimensions load prevents any subsequent upload', async () => {
    let resolveSize: ((s: { width: number; height: number }) => void) | undefined;
    m.size.mockReturnValue(new Promise(r => { resolveSize = r; }));
    const { input, onBusy } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    expect(onBusy).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel upload' }));
    await act(async () => { resolveSize?.({ width: 1200, height: 480 }); });
    expect(m.upload).not.toHaveBeenCalled();
    expect(onBusy).toHaveBeenLastCalledWith(false);
  });
  it('unmounting during validation cannot start an upload in a departed editor', async () => {
    let resolveSize: ((s: { width: number; height: number }) => void) | undefined;
    m.size.mockReturnValue(new Promise(r => { resolveSize = r; }));
    const { input, unmount } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    unmount();
    await act(async () => { resolveSize?.({ width: 1200, height: 480 }); });
    expect(m.upload).not.toHaveBeenCalled();
  });
});
