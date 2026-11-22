// Client-side forward-segment builder for Phase 3 (server re-validates every segment).
// Seeks, backward jumps, pauses and lesson switches close the current segment; nothing is inferred.
export type Segment = { from: number; to: number; ended: boolean };
const MAX_STEP = 3; // seconds between consecutive timeupdates during normal playback
const MAX_SEGMENT = 15;

export class SegmentTracker {
  private start: number | null = null; private last: number | null = null; private playing = false; private known: number | null = null; private endAt: number | null = null; private corrected = false;
  constructor(private emit: (s: Segment) => void) {}
  play(at?: number) { this.playing = true; this.endAt = null; this.corrected = false; if (at !== undefined) this.known = at; if (at !== undefined) { this.close(false); this.start = this.last = at; this.emit({ from: at, to: at, ended: false }); } }
  time(at: number) {
    if (!this.playing || !Number.isFinite(at) || at < 0) return;
    this.known = at;
    if (this.last === null || at < this.last || at - this.last > MAX_STEP) { this.close(false); this.start = this.last = at; this.emit({ from: at, to: at, ended: false }); return; }
    this.last = at; this.known = at;
    if (this.start !== null && this.last - this.start >= MAX_SEGMENT) this.close(false), this.start = this.last;
  }
  pause() { this.close(false); this.playing = false; this.start = this.last = null; }
  // Players often fire pause before ended, and the bridge may report ended untimed (fallback) then timed.
  // Emit a zero-length ended marker at the playhead; a later ended with a strictly higher genuine time may send
  // one corrective marker (max two per playthrough). Zero-length markers add no coverage; the server alone
  // decides completion from already-verified unique ranges and is idempotent.
  ended(at?: number) {
    if (at !== undefined && this.playing) this.time(at);
    if (this.start !== null && this.last !== null && this.endAt === null) {
      const to = Math.max(this.last, at ?? this.last);
      this.emit({ from: this.start, to: this.last, ended: true }); this.endAt = this.last;
      if (to > this.last) { this.emit({ from: to, to, ended: true }); this.endAt = to; this.corrected = true; }
    } else {
      const pos = at ?? this.known;
      if (pos !== null && (this.endAt === null || (!this.corrected && at !== undefined && at > this.endAt))) {
        if (this.endAt !== null) this.corrected = true;
        this.emit({ from: pos, to: pos, ended: true }); this.endAt = pos;
      }
    }
    if (this.endAt !== null) { this.playing = false; this.start = this.last = null; }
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
