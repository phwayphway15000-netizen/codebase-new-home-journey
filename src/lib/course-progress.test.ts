import { describe, expect, it } from 'vitest';
import { watchProgress, formatPosition } from './course-progress';
import { readyLessons } from './lesson-selection';

describe('watch-position progress, never completion', () => {
  it('uses the same published-ready curriculum and excludes unrelated progress', () => {
    const modules = [{ id: 'm', position: 0 }];
    const curriculum = readyLessons(modules, [
      { id: 'a', module_id: 'm', position: 0, status: 'published', video_status: 'ready' },
      { id: 'b', module_id: 'm', position: 1, status: 'published', video_status: 'ready' },
      { id: 'draft', module_id: 'm', position: 2, status: 'draft', video_status: 'ready' },
      { id: 'processing', module_id: 'm', position: 3, status: 'published', video_status: 'processing' },
    ]);
    expect(watchProgress(curriculum, [{ lesson_id: 'a', position_seconds: 20 }, { lesson_id: 'a', position_seconds: 20 }, { lesson_id: 'foreign', position_seconds: 100 }])).toEqual({ started: 1, total: 2, lastPosition: 20, lastLessonId: 'a' });
  });
  it('returns zero for an empty curriculum', () => {
    expect(watchProgress([], [{ lesson_id: 'foreign', position_seconds: 20 }])).toEqual({ started: 0, total: 0, lastPosition: 0, lastLessonId: undefined });
  });
  it('historical completion choices do not influence watch progress or produce a percentage', () => {
    const rows = [{ lesson_id: 'a', position_seconds: 0, completed: true }, { lesson_id: 'b', position_seconds: 100, completed: false }];
    const result = watchProgress([{ id: 'a' }, { id: 'b' }], rows);
    expect(result).toMatchObject({ started: 1, total: 2, lastPosition: 100 });
    expect(result).not.toHaveProperty('percent'); expect(result).not.toHaveProperty('completed');
  });
  it('chooses the most recent saved position and excludes invalid values', () => {
    expect(watchProgress([{id:'a'},{id:'b'}], [{lesson_id:'a',position_seconds:25,updated_at:'2026-11-20'}, {lesson_id:'b',position_seconds:10,updated_at:'2026-11-21'}, {lesson_id:'b',position_seconds:NaN}])).toMatchObject({ started:2,lastPosition:10,lastLessonId:'b' });
  });
  it('formats saved video positions without interpreting completion', () => {
    expect(formatPosition(23)).toBe('0:23'); expect(formatPosition(3661)).toBe('1:01:01'); expect(formatPosition(-1)).toBe('0:00');
  });
});