export type WatchSaveState = 'idle' | 'saving' | 'saved' | 'error';
export const WATCH_SAVE_INTERVAL = 15000;
// One latest cursor, no unbounded event backlog, and at most one write in flight.
export class WatchPositionQueue {
  private latest: number | undefined;
  private saved: number;
  private busy = false;
  private failed = false;
  private closed = false;
  private forced = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(initial: number, private save: (position: number) => Promise<void>, private state: (state: WatchSaveState) => void, private allowed: () => boolean) { this.saved = initial; }
  observe(seconds: number) {
    if (this.closed || !Number.isFinite(seconds) || seconds < 0) return;
    this.latest = Math.floor(seconds);
    if (!this.timer && !this.busy && !this.failed && this.latest !== this.saved) this.timer = setTimeout(() => { this.timer = undefined; void this.flush(); }, WATCH_SAVE_INTERVAL);
  }
  async flush() {
    if (this.timer) clearTimeout(this.timer); this.timer = undefined;
    if (this.busy) { this.forced = true; return; }
    if (this.failed || !this.allowed() || this.latest === undefined || this.latest === this.saved) return;
    const position = this.latest; this.busy = true; this.state('saving');
    try { await this.save(position); this.saved = position; this.state('saved'); }
    catch { this.failed = true; this.state('error'); }
    finally {
      this.busy = false;
      if (!this.failed && this.latest !== this.saved && this.allowed()) {
        if (this.forced || this.closed) { this.forced = false; void this.flush(); }
        else if (this.latest !== undefined) this.observe(this.latest);
      }
    }
  }
  retry() { this.failed = false; void this.flush(); }
  close(flush: boolean) { this.closed = true; if (this.timer) clearTimeout(this.timer); this.timer = undefined; if (flush) void this.flush(); }
}