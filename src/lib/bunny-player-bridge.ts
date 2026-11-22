// Verified against Bunny's hosted Player.js 0.0.11 transport (see Phase 2 report).
// Unlike the upstream SDK, every inbound message must match both origin AND frame.
export type PlayerEvent = 'play' | 'pause' | 'ended' | 'timeupdate';
export type PlayerCallbacks = {
  ready: (seekSupported: boolean, trackingSupported: boolean) => void;
  event: (name: PlayerEvent, seconds?: number) => void;
};
export function connectBunnyPlayer(frame: HTMLIFrameElement, url: string, callbacks: PlayerCallbacks) {
  const origin = new URL(url).origin;
  if (origin !== 'https://player.mediadelivery.net') throw new Error('Unsupported lesson player');
  const ids = new Map<string, string>();
  let ready = false; let stopped = false; let canReadTime = false;
  let timeRequest: { id: string; name: PlayerEvent } | undefined;
  // Ended waits for the player's own timed reply (true EOF playhead); bounded untimed fallback if it never answers.
  let endRequest: { id: string; fallback: ReturnType<typeof setTimeout> | undefined } | undefined;
  const END_FALLBACK_MS = 1500;
  function send(method: string, value?: unknown, listener?: string) {
    if (stopped) return;
    frame.contentWindow?.postMessage(JSON.stringify({ context: 'player.js', version: '0.0.11', method,
      ...(value === undefined ? {} : { value }), ...(listener ? { listener } : {}) }), origin);
  }
  function receive(event: MessageEvent) {
    if (stopped || event.origin !== origin || event.source !== frame.contentWindow || typeof event.data !== 'string' || event.data.length > 16384) return;
    let message: Record<string, unknown>;
    try { const parsed: unknown = JSON.parse(event.data); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return; message = parsed as Record<string, unknown>; } catch { return; }
    if (message['context'] !== 'player.js' || message['version'] !== '0.0.11') return;
    if (message['event'] === 'ready' && !ready) {
      const value = message['value'];
      if (!value || typeof value !== 'object') return;
      const info = value as Record<string, unknown>;
      if (info['src'] !== url || !Array.isArray(info['events']) || !Array.isArray(info['methods'])) return;
      ready = true;
      for (const name of ['play', 'pause', 'ended', 'timeupdate'] as const) {
        if (!info['events'].includes(name)) continue;
        const id = crypto.randomUUID(); ids.set(name, id); send('addEventListener', name, id);
      }
      canReadTime = info['methods'].includes('getCurrentTime');
      callbacks.ready(info['methods'].includes('setCurrentTime'), info['events'].includes('timeupdate'));
      return;
    }
    const name = message['event'];
    if (ready && name === 'getCurrentTime' && endRequest && message['listener'] === endRequest.id) {
      const seconds = message['value']; const pending = endRequest; endRequest = undefined;
      if (pending.fallback) clearTimeout(pending.fallback);
      if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0) callbacks.event('ended', seconds);
      else if (pending.fallback) callbacks.event('ended');
      return;
    }
    if (ready && name === 'getCurrentTime' && timeRequest && message['listener'] === timeRequest.id) {
      const seconds = message['value']; const requested = timeRequest; timeRequest = undefined;
      if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0) callbacks.event(requested.name, seconds);
      return;
    }
    if (!ready || typeof name !== 'string' || !ids.has(name) || message['listener'] !== ids.get(name)) return;
    if (name === 'timeupdate') {
      const value = message['value'];
      if (!value || typeof value !== 'object') return;
      const { seconds, duration } = value as Record<string, unknown>;
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0 || typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0 || seconds > duration + 1) return;
      callbacks.event('timeupdate', seconds);
    } else if (name === 'ended' && canReadTime) {
      if (endRequest?.fallback) clearTimeout(endRequest.fallback);
      const id = crypto.randomUUID();
      const request: { id: string; fallback: ReturnType<typeof setTimeout> | undefined } = { id, fallback: undefined };
      // On timeout dispatch untimed ended but keep listening: a late timed reply still corrects the playhead.
      request.fallback = setTimeout(() => { request.fallback = undefined; if (!stopped) callbacks.event('ended'); }, END_FALLBACK_MS);
      endRequest = request; send('getCurrentTime', undefined, id);
    } else if (name === 'play' || name === 'pause' || name === 'ended') {
      callbacks.event(name);
      if (canReadTime) { const id = crypto.randomUUID(); timeRequest = { id, name }; send('getCurrentTime', undefined, id); }
    }
  }
  window.addEventListener('message', receive);
  // Listen before navigating: avoid the missed-ready race documented by Bunny.
  frame.src = url;
  return {
    seek: (seconds: number) => { if (ready && Number.isFinite(seconds) && seconds >= 0) send('setCurrentTime', seconds); },
    destroy: () => {
      if (endRequest?.fallback) clearTimeout(endRequest.fallback); endRequest = undefined;
      for (const [name, id] of ids) send('removeEventListener', name, id);
      stopped = true; window.removeEventListener('message', receive); ids.clear(); timeRequest = undefined;
    },
  };
}