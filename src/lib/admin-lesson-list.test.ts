import { describe, expect, it } from 'vitest';
import { adminLessonRows } from './admin-lesson-list';
const lessons = [{ id: 'b', title: 'Practice', description: 'Audience planning', position: 2, status: 'draft' }, { id: 'a', title: 'Introduction', description: '', position: 1, status: 'published' }];
describe('Admin lesson discovery', () => {
  it('preserves canonical ordering and indexes after filtering', () => {
    expect(adminLessonRows(lessons, '', 'all').map(r => [r.lesson.id, r.index])).toEqual([['a', 0], ['b', 1]]);
    expect(adminLessonRows(lessons, ' AUDIENCE ', 'draft').map(r => [r.lesson.id, r.index])).toEqual([['b', 1]]);
    expect(lessons.map(l => l.id)).toEqual(['b', 'a']);
  });
  it('intersects visibility and search and handles empty results', () => {
    expect(adminLessonRows(lessons, 'practice', 'published')).toEqual([]);
    expect(adminLessonRows([], '', 'all')).toEqual([]);
    expect(adminLessonRows(lessons, '', 'published').map(r => r.lesson.id)).toEqual(['a']);
  });
});