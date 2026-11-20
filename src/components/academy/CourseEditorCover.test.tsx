import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const m = vi.hoisted(() => ({ remove: vi.fn(), n: 0 }));
vi.mock('@/lib/course-cover-upload', () => ({ removeCovers: m.remove }));
vi.mock('./CoverImagePicker', () => ({
  CoverImagePicker: ({ onUploaded, onBusyChange }: { onUploaded: (u: string) => void; onBusyChange: (b: boolean) => void }) => <>
    <button type="button" onClick={() => onUploaded(`https://x/storage/v1/object/public/course-covers/courses/new-${++m.n}.png`)}>Fake upload</button>
    <button type="button" onClick={() => onBusyChange(true)}>Start uploading</button>
  </>,
}));
import { CourseEditor, type CourseDraft } from './CourseEditor';

const OLD = 'https://x/storage/v1/object/public/course-covers/courses/old.png';
const base: CourseDraft = { id: '11111111-1111-4111-8111-111111111111', title: 'Strategy', slug: 'strategy', description: '', category: 'AI Marketing', thumbnail: OLD, price_mmk: 75000, price_approved: true, access_days: 30, status: 'draft' };
const review = () => fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
const saveBtn = () => screen.getByRole('button', { name: 'Save draft' });
beforeEach(() => { m.remove.mockReset(); m.n = 0; });

describe('Course cover in the editor', () => {
  it('saves the uploaded cover and removes only this editor’s unused uploads, never the persisted cover', async () => {
    const save = vi.fn().mockResolvedValue(undefined); const close = vi.fn();
    render(<CourseEditor initial={base} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByText('Fake upload')); fireEvent.click(screen.getByText('Fake upload'));
    review();
    expect(screen.getByAltText('Cover preview')).toHaveAttribute('src', expect.stringContaining('new-2.png'));
    fireEvent.click(saveBtn());
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(save.mock.calls[0]?.[0].thumbnail).toContain('new-2.png');
    const removed: string[] = m.remove.mock.calls[0]?.[0] ?? [];
    expect(removed).toEqual([expect.stringContaining('new-1.png')]);
    expect(removed).not.toContain(OLD);
    expect(removed.some(u => u.includes('new-2.png'))).toBe(false);
  });
  it('discarding removes unsaved uploads and never saves', () => {
    const save = vi.fn(); const close = vi.fn();
    render(<CourseEditor initial={base} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByText('Fake upload'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(save).not.toHaveBeenCalled(); expect(close).toHaveBeenCalled();
    expect(m.remove).toHaveBeenCalledWith([expect.stringContaining('new-1.png')]);
  });
  it('a failed save keeps the upload, deletes nothing, and a retry succeeds', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('network failure')).mockResolvedValue(undefined); const close = vi.fn();
    render(<CourseEditor initial={base} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByText('Fake upload')); review(); fireEvent.click(saveBtn());
    await screen.findByRole('alert');
    expect(m.remove).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
    fireEvent.click(saveBtn());
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(save.mock.calls[1]?.[0].thumbnail).toContain('new-1.png');
  });
  it('saving without a new picture deletes nothing', async () => {
    const close = vi.fn();
    render(<CourseEditor initial={base} onSave={vi.fn().mockResolvedValue(undefined)} onClose={close} />);
    review(); fireEvent.click(saveBtn());
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(m.remove).toHaveBeenCalledWith([]);
  });
  it('blocks reviewing and closing while a picture is uploading', () => {
    const close = vi.fn();
    render(<CourseEditor initial={base} onSave={vi.fn()} onClose={close} />);
    fireEvent.click(screen.getByText('Start uploading'));
    expect(screen.getByRole('button', { name: 'Review course' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).not.toHaveBeenCalled();
  });
  it('a later editor does not delete the previous editor’s saved upload', async () => {
    const save = vi.fn().mockResolvedValue(undefined); const close = vi.fn();
    const first = render(<CourseEditor initial={base} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByText('Fake upload')); review(); fireEvent.click(saveBtn());
    await waitFor(() => expect(close).toHaveBeenCalled());
    const saved = save.mock.calls[0]?.[0] as CourseDraft;
    first.unmount(); m.remove.mockClear();
    render(<CourseEditor initial={saved} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByText('Fake upload'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(m.remove).toHaveBeenCalledWith([expect.stringContaining('new-2.png')]);
    expect(m.remove.mock.calls[0]?.[0]).not.toContain(saved.thumbnail);
  });
});
