import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CourseEditor, type CourseDraft } from './CourseEditor';

const initial: CourseDraft = { id: '', title: 'Strategy', slug: 'strategy', description: '', category: 'AI Marketing', thumbnail: '', price_mmk: 75000, price_approved: true, access_days: 30, status: 'draft' };
describe('Course editor task safety', () => {
  it('does not save before review and preserves approval and publication values', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(<CourseEditor initial={initial} onSave={save} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(initial));
  });
  it('changing price still clears approval', () => {
    render(<CourseEditor initial={initial} onSave={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Course price (MMK)'), { target: { value: '55000' } });
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
  it('retains unsaved details on failure and permits retry', async () => {
    const close = vi.fn(); const save = vi.fn().mockRejectedValue(new Error('network failure'));
    render(<CourseEditor initial={initial} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByRole('button', { name: 'Review course' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByRole('alert');
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled();
  });
  it('does not silently discard changes on cancel', () => {
    const close = vi.fn();
    render(<CourseEditor initial={initial} onSave={vi.fn()} onClose={close} />);
    fireEvent.change(screen.getByLabelText('Course title'), { target: { value: 'New title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText('Course title')).toHaveValue('New title');
  });
});