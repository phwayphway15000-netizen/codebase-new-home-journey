import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WatchPositionQueue } from './watch-position-queue';
beforeEach(() => vi.useFakeTimers()); afterEach(() => vi.useRealTimers());
it('coalesces rapid timeupdates into one latest position every 15 seconds', async () => {
  const save = vi.fn().mockResolvedValue(undefined); const q = new WatchPositionQueue(0, save, vi.fn(), () => true);
  for (const seconds of [1,2,10.9]) q.observe(seconds);
  await vi.advanceTimersByTimeAsync(14999); expect(save).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1); expect(save).toHaveBeenCalledExactlyOnceWith(10); q.close(false);
});
it('serializes forced saves, retaining only latest observation during a pending request', async () => {
  let resolve: (() => void) | undefined;
  const save = vi.fn().mockImplementationOnce(() => new Promise<void>(r => { resolve = r; })).mockResolvedValue(undefined);
  const q = new WatchPositionQueue(0, save, vi.fn(), () => true);
  q.observe(12); void q.flush(); q.observe(18); q.observe(21); void q.flush(); expect(save).toHaveBeenCalledTimes(1);
  resolve?.(); await vi.advanceTimersByTimeAsync(0); expect(save.mock.calls.map(c => c[0])).toEqual([12,21]); q.close(false);
});
it('failed writes stop automatic retries and explicit retry uses latest cursor', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined); const state = vi.fn();
  const q = new WatchPositionQueue(0, save, state, () => true); q.observe(10); await q.flush(); expect(state).toHaveBeenLastCalledWith('error');
  q.observe(20); await vi.advanceTimersByTimeAsync(60000); expect(save).toHaveBeenCalledTimes(1);
  q.retry(); await vi.advanceTimersByTimeAsync(0); expect(save).toHaveBeenLastCalledWith(20); expect(state).toHaveBeenLastCalledWith('saved'); q.close(false);
});
it('flushes on departure but never dispatches after account ownership changes', async () => {
  let allowed = true; const save = vi.fn().mockResolvedValue(undefined); const q = new WatchPositionQueue(0, save, vi.fn(), () => allowed);
  q.observe(10); allowed = false; q.close(true); await vi.advanceTimersByTimeAsync(60000); expect(save).not.toHaveBeenCalled();
});
it('ignores invalid positions and already acknowledged cursor', async () => {
  const save = vi.fn(); const q = new WatchPositionQueue(20, save, vi.fn(), () => true);
  for (const p of [NaN,Infinity,-1,20]) q.observe(p); await q.flush(); expect(save).not.toHaveBeenCalled(); q.close(false);
});