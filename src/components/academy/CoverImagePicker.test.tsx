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
  return { onUploaded, onBusy, input };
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
    m.upload.mockReturnValue({ promise: Promise.reject(new Error('Only admins can upload course pictures. Sign in again and retry.')), cancel: vi.fn() });
    const { input, onUploaded } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    expect(screen.getByRole('alert').textContent).toMatch(/Only admins/);
    expect(onUploaded).not.toHaveBeenCalled();
  });
  it('cancel stops the upload quietly and keeps the old cover', async () => {
    let reject!: (e: unknown) => void; const cancel = vi.fn(() => reject(new DOMException('x', 'AbortError')));
    m.upload.mockReturnValue({ promise: new Promise((_, r) => { reject = r; }), cancel });
    const { input, onUploaded } = setup();
    await act(async () => { fireEvent.change(input, { target: { files: [file()] } }); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Cancel upload/ })); });
    expect(cancel).toHaveBeenCalled(); expect(onUploaded).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
