import { describe, expect, it } from 'vitest';
import { readyLessons, resumeLesson, playbackFeedback } from './lesson-selection';
const lesson = (id: string, position: number, status = 'published', video_status = 'ready') => ({ id, position, module_id: 'm', status, video_status });
const lessons = [lesson('first', 0), lesson('second', 1), lesson('third', 2)];
describe('device-free lesson selection', () => {
  it('only offers published ready lessons in curriculum order', () => {
    expect(readyLessons([{ id: 'm', position: 0 }], [lesson('second', 1), lesson('draft', 2, 'draft'), lesson('processing', 3, 'published', 'processing'), lesson('first', 0)]) .map(l => l.id)).toEqual(['first', 'second']);
  });
  it('starts with the first lesson without progress', () => expect(resumeLesson(lessons, [])).toBe('first'));
  it('resumes the most recently unfinished lesson', () => expect(resumeLesson(lessons, [{ lesson_id: 'second', completed: false, updated_at: '2026-11-18' }, { lesson_id: 'third', completed: false, updated_at: '2026-11-19' }])).toBe('third'));
  it('retains a valid explicit lesson on refresh', () => expect(resumeLesson(lessons, [], 'second')).toBe('second'));
  it('rejects a stale or foreign explicit lesson', () => expect(resumeLesson(lessons, [], 'foreign')).toBe('first'));
  it('selects the first incomplete lesson after completed progress', () => expect(resumeLesson(lessons, [{ lesson_id: 'first', completed: true, updated_at: '2026-11-19' }])).toBe('second'));
  it('returns an intentional empty selection without ready lessons', () => expect(resumeLesson([], [])).toBe(''));
  it('does not offer retry for access refusal', () => expect(playbackFeedback('This lesson is not available for your current course access.').retry).toBe(false));
});