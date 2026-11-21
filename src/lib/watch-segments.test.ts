import { describe, expect, it } from 'vitest';
import { SegmentTracker, courseCompletion, lessonStatus, type Segment } from './watch-segments';

function run(steps: (t: SegmentTracker) => void) { const out: Segment[] = []; const t = new SegmentTracker(s => out.push(s)); steps(t); return out.filter(s => s.to > s.from || s.ended); }

describe('watch segment tracker', () => {
  it('builds forward segments of at most 15s', () => {
    expect(run(t => { t.play(0); for (let s = 0.25; s <= 20; s += 0.25) t.time(s); t.pause(); })).toEqual([{ from: 0, to: 15, ended: false }, { from: 15, to: 20, ended: false }]);
  });
  it('a seek forward closes the segment and does not bridge the gap', () => {
    expect(run(t => { t.play(0); t.time(1); t.time(2); t.time(80); t.time(81); t.pause(); })).toEqual([{ from: 0, to: 2, ended: false }, { from: 80, to: 81, ended: false }]);
  });
  it('a backward seek starts a new segment', () => {
    expect(run(t => { t.play(10); t.time(12); t.time(5); t.time(6); t.pause(); })).toEqual([{ from: 10, to: 12, ended: false }, { from: 5, to: 6, ended: false }]);
  });
  it('ignores timeupdates while paused (background pause)', () => {
    expect(run(t => { t.play(0); t.time(2); t.pause(); t.time(3); t.time(50); })).toEqual([{ from: 0, to: 2, ended: false }]);
  });
  it('ended closes the segment with ended=true', () => {
    expect(run(t => { t.play(97); t.time(98); t.time(100); t.ended(100); })).toEqual([{ from: 97, to: 100, ended: true }]);
  });
});
describe('status and percent', () => {
  it('statuses', () => {
    expect(lessonStatus(null)).toBe('not_started');
    expect(lessonStatus({ completed_at: null, watched_seconds: 5 })).toBe('in_progress');
    expect(lessonStatus(null, 12)).toBe('in_progress');
    expect(lessonStatus({ completed_at: '2026-01-01', watched_seconds: 90 })).toBe('completed');
  });
  it('percent counts only auto-completed eligible lessons', () => {
    expect(courseCompletion(['a', 'b', 'c'], [{ lesson_id: 'a', completed_at: 'x' }, { lesson_id: 'z', completed_at: 'x' }, { lesson_id: 'b', completed_at: null }])).toEqual({ done: 1, total: 3, percent: 33 });
  });
});
