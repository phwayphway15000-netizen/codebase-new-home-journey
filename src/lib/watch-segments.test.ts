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
  it('pause before ended still delivers one ended marker at the playhead', () => {
    expect(run(t => { t.play(0); for (let s = 1; s <= 30; s++) t.time(s); t.pause(); t.ended(); t.ended(30); })).toEqual([{ from: 0, to: 15, ended: false }, { from: 15, to: 30, ended: false }, { from: 30, to: 30, ended: true }]);
  });
  it('ended without time and no prior position waits for the timed ended', () => {
    expect(run(t => { t.ended(); t.ended(162); t.ended(162); })).toEqual([{ from: 162, to: 162, ended: true }]);
  });
  it('replay after ended can end again', () => {
    expect(run(t => { t.play(28); t.time(30); t.ended(30); t.play(0); t.time(2); t.ended(2); }).filter(s => s.ended).length).toBe(2);
  });
  it('stale playhead: pause→untimed ended→timed ended(30) sends a corrective end marker without coverage', () => {
    const out = run(t => { t.play(0); for (let s = 1; s <= 26; s++) t.time(s); t.pause(); t.ended(); t.ended(30); });
    expect(out.filter(s => !s.ended)).toEqual([{ from: 0, to: 15, ended: false }, { from: 15, to: 26, ended: false }]);
    expect(out.filter(s => s.ended)).toEqual([{ from: 26, to: 26, ended: true }, { from: 30, to: 30, ended: true }]);
    expect(out.every(s => !s.ended || s.to === s.from)).toBe(true);
  });
  it('correction is bounded to one and never lower/equal', () => {
    const ends = run(t => { t.play(0); t.time(1); t.pause(); t.ended(); t.ended(1); t.ended(30); t.ended(31); }).filter(s => s.ended);
    expect(ends).toEqual([{ from: 1, to: 1, ended: true }, { from: 30, to: 30, ended: true }]);
  });
  it('timed ended far beyond last timeupdate while playing is a seek gap, not coverage', () => {
    const out = run(t => { t.play(0); t.time(2); t.ended(30); });
    expect(out.filter(s => !s.ended)).toEqual([{ from: 0, to: 2, ended: false }]);
    expect(out.filter(s => s.ended)).toEqual([{ from: 30, to: 30, ended: true }]);
  });
  it('unresponsive time: untimed fallback alone uses last known playhead', () => {
    expect(run(t => { t.play(0); for (let s = 1; s <= 29; s++) t.time(s); t.pause(); t.ended(); }).filter(s => s.ended)).toEqual([{ from: 29, to: 29, ended: true }]);
  });
});
