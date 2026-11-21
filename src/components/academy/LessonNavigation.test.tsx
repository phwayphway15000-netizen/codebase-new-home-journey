import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LearningOutline, LessonNavigation } from './LessonNavigation';
import { readyLessons } from '@/lib/lesson-selection';

const modules = [{ id: 'm1', title: 'Start', position: 0 }, { id: 'm2', title: 'Practice', position: 1 }];
const lessons = [
  { id: 'first', title: 'Introduction', module_id: 'm1', position: 0, status: 'published', video_status: 'ready' },
  { id: 'second', title: 'Practice lesson', module_id: 'm2', position: 0, status: 'published', video_status: 'ready' },
];

describe('Learner navigation', () => {
  it('moves across modules using the ordered ready curriculum without saving progress', () => {
    const select = vi.fn();
    const curriculum = readyLessons(modules, [...lessons, { ...lessons[0], id: 'draft', title: 'Draft', module_id: 'm1', position: 1, status: 'draft', video_status: 'ready' }]);
    const view = render(<LessonNavigation lessons={curriculum} selected="first" onSelect={select} />);
    expect(screen.getByRole('button', { name: 'Previous lesson' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next lesson' }));
    expect(select).toHaveBeenLastCalledWith('second');
    view.rerender(<LessonNavigation lessons={curriculum} selected="second" onSelect={select} />);
    expect(screen.getByRole('button', { name: 'Next lesson' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous lesson' }));
    expect(select).toHaveBeenLastCalledWith('first');
  });
  it('offers no navigation for empty or stale selections', () => {
    const view = render(<LessonNavigation lessons={[]} selected="" onSelect={vi.fn()} />);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    view.rerender(<LessonNavigation lessons={lessons} selected="deleted" onSelect={vi.fn()} />);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
  it('disables both directions for a single lesson', () => {
    render(<LessonNavigation lessons={lessons.slice(0, 1)} selected="first" onSelect={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Previous lesson' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next lesson' })).toBeDisabled();
  });
  it('counts unique saved completions only for lessons in this curriculum', () => {
    render(<LearningOutline lessons={lessons} selected="second" modules={modules} progress={[{ lesson_id: 'first', completed: true }, { lesson_id: 'first', completed: true }, { lesson_id: 'second', completed: false }, { lesson_id: 'foreign', completed: true }]} onSelect={vi.fn()} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '1');
    expect(screen.getByRole('progressbar')).toHaveAttribute('max', '2');
    expect(screen.getByRole('button', { name: 'Introduction Completed' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practice lesson Not completed' })).toHaveAttribute('aria-current', 'true');
  });
  it('selecting an outline entry delegates only its own lesson ID', () => {
    const select = vi.fn();
    render(<LearningOutline lessons={lessons} selected="first" modules={modules} progress={[]} onSelect={select} />);
    fireEvent.click(screen.getByRole('button', { name: 'Practice lesson Not completed' }));
    expect(select).toHaveBeenCalledExactlyOnceWith('second');
  });
});