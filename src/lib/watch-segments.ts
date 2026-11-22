// Client-side forward-segment builder for Phase 3 (server re-validates every segment).
// Seeks, backward jumps, pauses and lesson switches close the current segment; nothing is inferred.
export type Segment = { from: number; to: number; ended: boolean };
const MAX_STEP = 3; // seconds between consecutive timeupdates during normal playback
const MAX_SEGMENT = 15;

export class SegmentTracker {
  private start: number | null = null; private last: number | null = null; private playing = false; private known: number | null = null; private endSent = false;
  constructor(private emit: (s: Segment) => void) {}
  play(at?: number) { this.playing = true; this.endSent = false; if (at !== undefined) this.known = at; if (at !== undefined) { this.close(false); this.start = this.last = at; this.emit({ from: at, to: at, ended: false }); } }
  time(at: number) {
    if (!this.playing || !Number.isFinite(at) || at < 0) return;
    this.known = at;
    if (this.last === null || at < this.last || at - this.last > MAX_STEP) { this.close(false); this.start = this.last = at; this.emit({ from: at, to: at, ended: false }); return; }
    this.last = at; this.known = at;
    if (this.start !== null && this.last - this.start >= MAX_SEGMENT) this.close(false), this.start = this.last;
  }
  pause() { this.close(false); this.playing = false; this.start = this.last = null; }
  // Players often fire pause before ended, and the bridge reports ended once without and once with a time.
  // Always deliver exactly one zero-length ended marker at the real playhead; the server alone decides completion
  // from already-verified unique coverage, so this never adds watched seconds.
  ended(at?: number) {
    if (at !== undefined && this.playing) this.time(at);
    if (this.endSent) return;
    if (this.start !== null && this.last !== null) { this.close(true); this.endSent = true; }
    else { const pos = at ?? this.known; if (pos !== null) { this.emit({ from: pos, to: pos, ended: true }); this.endSent = true; } }
    if (this.endSent) { this.playing = false; this.start = this.last = null; }
  }
  private close(ended: boolean) {
    if (this.start === null || this.last === null) return;
    if (this.last > this.start || ended) this.emit({ from: this.start, to: this.last, ended });
    this.start = this.last;
  }
}

export type WatchStat = { lesson_id: string; watched_seconds: number; completed_at: string | null; updated_at?: string };
export type LessonStatus = 'not_started' | 'in_progress' | 'completed';
export function lessonStatus(stats?: { completed_at: string | null; watched_seconds: number } | null, position = 0): LessonStatus {
  if (stats?.completed_at) return 'completed';
  return (stats?.watched_seconds ?? 0) > 0 || position > 0 ? 'in_progress' : 'not_started';
}
export function courseCompletion(lessonIds: string[], stats: { lesson_id: string; completed_at: string | null }[]) {
  const ids = new Set(lessonIds);
  const done = new Set(stats.filter(s => s.completed_at && ids.has(s.lesson_id)).map(s => s.lesson_id)).size;
  return { done, total: ids.size, percent: ids.size ? Math.floor((done * 100) / ids.size) : 0 };
}
