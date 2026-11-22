import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { connectBunnyPlayer } from '@/lib/bunny-player-bridge';
import { WatchPositionQueue, type WatchSaveState } from '@/lib/watch-position-queue';
import { saveWatchPosition, recordWatchSegment } from '@/lib/watch-position.functions';
import { SegmentTracker } from '@/lib/watch-segments';
import { studentQuery } from '@/lib/lms-query';

type Props = { url: string; lessonId: string; userId: string; duration: number; initialPosition: number };
// Scope survives frame remounts so older writes cannot finish after newer local writes.
export function TrackedLessonPlayer({ url, lessonId, userId, duration, initialPosition }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const queue = useRef<WatchPositionQueue | null>(null);
  const initial = useRef(initialPosition);
  const cache = useQueryClient();
  const save = useServerFn(saveWatchPosition);
  const report = useServerFn(recordWatchSegment);
  const reportRef = useRef(report); reportRef.current = report;
  const [state, setState] = useState<WatchSaveState>('idle');
  const [notice, setNotice] = useState('');
  const mutation = useMutation({
    mutationKey: ['watch-position', userId, lessonId], scope: { id: `watch-position:${userId}:${lessonId}` }, retry: false,
    mutationFn: async (position: number) => {
      if (cache.getQueryData(studentQuery.queryKey)?.profile?.id !== userId) throw new Error('Account changed');
      return save({ data: { lessonId, position } });
    },
    onSuccess: result => {
      cache.setQueryData(studentQuery.queryKey, previous => {
        if (previous?.profile?.id !== userId || result.user_id !== userId || result.lesson_id !== lessonId) return previous;
        const existing = previous.progress.find(p => p.lesson_id === lessonId);
        if (existing && Date.parse(existing.updated_at) > Date.parse(result.updated_at)) return previous;
        return { ...previous, progress: [...previous.progress.filter(p => p.lesson_id !== lessonId), result] };
      });
    },
  });
  const persist = useRef(mutation.mutateAsync); persist.current = mutation.mutateAsync;
  useEffect(() => {
    const element = frame.current; if (!element) return;
    let alive = true; let resumeTarget: number | null = null;
    const owned = () => cache.getQueryData(studentQuery.queryKey)?.profile?.id === userId;
    const pending = new WatchPositionQueue(initial.current, async position => { await persist.current(position); }, next => { if (alive) setState(next); }, owned);
    queue.current = pending;
    let resumeTimer: ReturnType<typeof setTimeout> | undefined;
    const readyTimer = setTimeout(() => { if (alive) setNotice('Position tracking is unavailable.'); }, 15000);
    let bridge: ReturnType<typeof connectBunnyPlayer> | undefined;
    // Segments are sent in order; failures are dropped (fail closed, never inflate coverage).
    // Queued reports still flush after navigation/unmount, but only while the same account owns the cache.
    let chain = Promise.resolve();
    const tracker = new SegmentTracker(segment => {
      chain = chain.then(async () => {
        if (!owned()) return;
        try {
          const r = await reportRef.current({ data: { lessonId, from: segment.from, to: Math.min(segment.to, duration + 1), ended: segment.ended } });
          cache.setQueryData(studentQuery.queryKey, previous => {
            if (!previous || previous.profile?.id !== userId) return previous;
            const old = previous.watchStats.find(w => w.lesson_id === lessonId);
            const completed_at = old?.completed_at ?? (r.completed ? new Date().toISOString() : null);
            return { ...previous, watchStats: [...previous.watchStats.filter(w => w.lesson_id !== lessonId), { lesson_id: lessonId, watched_seconds: r.watchedSeconds, completed_at, updated_at: new Date().toISOString() }] };
          });
        } catch { /* not counted */ }
      });
    });
    try {
      bridge = connectBunnyPlayer(element, url, {
        ready: (canSeek, canTrack) => {
          clearTimeout(readyTimer); setNotice('');
          if (!canTrack) setNotice('Position tracking is unavailable.');
          const position = initial.current;
          // Finished videos start at the beginning rather than seeking into their end screen.
          if (position > 0 && position < duration - 2) {
            if (!canSeek) { setNotice('This player could not restore your saved position.'); return; }
            resumeTarget = position; bridge?.seek(position);
            resumeTimer = setTimeout(() => { resumeTarget = null; if (alive) setNotice('Your saved position could not be restored.'); }, 8000);
          }
        },
        event: (name, seconds) => {
          if (!alive || !owned()) return;
          if (seconds !== undefined && duration > 0) {
            if (resumeTarget !== null) { if (Math.abs(seconds - resumeTarget) > 3) return; resumeTarget = null; if (resumeTimer) clearTimeout(resumeTimer); }
            pending.observe(Math.min(seconds, duration));
          }
          if (name === 'play') tracker.play(seconds);
          else if (name === 'timeupdate' && seconds !== undefined) tracker.time(seconds);
          else if (name === 'pause') tracker.pause();
          else if (name === 'ended') tracker.ended(seconds);
          // Position cursor only; completion is decided server-side from verified segments.
          if (name === 'pause' || name === 'ended') void pending.flush();
        },
      });
    } catch { clearTimeout(readyTimer); setNotice('Position tracking is unavailable.'); }
    const visibility = () => { if (document.visibilityState === 'hidden') void pending.flush(); };
    const pagehide = () => { void pending.flush(); };
    const online = () => { if (owned()) pending.retry(); };
    document.addEventListener('visibilitychange', visibility); window.addEventListener('pagehide', pagehide); window.addEventListener('online', online);
    return () => {
      tracker.pause(); alive = false; clearTimeout(readyTimer); if (resumeTimer) clearTimeout(resumeTimer);
      bridge?.destroy(); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', pagehide); window.removeEventListener('online', online);
      pending.close(owned()); queue.current = null;
    };
  }, [url, lessonId, userId, duration, cache]);
  return <>
    <iframe ref={frame} title="Protected course lesson" className="aspect-video w-full border-0" allow="fullscreen; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    {state !== 'idle' && <p role="status" className="mt-2 text-sm text-muted-foreground">{state === 'saving' ? 'Saving position…' : state === 'saved' ? 'Position saved' : 'Your position could not be saved.'}</p>}
    {state === 'error' && <Button variant="outline" className="mt-2 min-h-11" onClick={() => queue.current?.retry()}><RefreshCw aria-hidden="true" />Retry saving position</Button>}
    {notice && <p role="status" className="mt-2 text-sm text-muted-foreground">{notice}</p>}
  </>;
}