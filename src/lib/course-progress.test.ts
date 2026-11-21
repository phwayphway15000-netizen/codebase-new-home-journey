import { describe, expect, it } from 'vitest';
import { courseProgress } from './course-progress';
import { readyLessons } from './lesson-selection';

describe('course completion totals', () => {
  it('uses the same published-ready curriculum and excludes unrelated progress', () => {
    const modules = [{ id: 'm', position: 0 }];
    const curriculum = readyLessons(modules, [
      { id: 'a', module_id: 'm', position: 0, status: 'published', video_status: 'ready' },
      { id: 'b', module_id: 'm', position: 1, status: 'published', video_status: 'ready' },
      { id: 'draft', module_id: 'm', position: 2, status: 'draft', video_status: 'ready' },
      { id: 'processing', module_id: 'm', position: 3, status: 'published', video_status: 'processing' },
    ]);
    expect(courseProgress(curriculum, [{ lesson_id: 'a', completed: true }, { lesson_id: 'a', completed: true }, { lesson_id: 'foreign', completed: true }])).toEqual({ completed: 1, total: 2, percent: 50 });
  });
  it('returns zero for an empty curriculum', () => {
    expect(courseProgress([], [{ lesson_id: 'foreign', completed: true }])).toEqual({ completed: 0, total: 0, percent: 0 });
  });
  it('incomplete lessons reduce completion without changing the denominator', () => {
    expect(courseProgress([{ id: 'a' }, { id: 'b' }], [{ lesson_id: 'a', completed: false }, { lesson_id: 'b', completed: true }])).toEqual({ completed: 1, total: 2, percent: 50 });
  });
});