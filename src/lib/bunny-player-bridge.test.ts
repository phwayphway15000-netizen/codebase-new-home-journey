import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { connectBunnyPlayer } from './bunny-player-bridge';
const url = 'https://player.mediadelivery.net/embed/123/test?token=fixture&expires=30';
let frame: HTMLIFrameElement; let bridge: ReturnType<typeof connectBunnyPlayer>;
const ready = vi.fn(); const onEvent = vi.fn();
let send: ReturnType<typeof vi.spyOn>;
const envelope = (event: string, value?: unknown, listener?: string) => JSON.stringify({ context: 'player.js', version: '0.0.11', event, value, listener });
function message(data: string, origin = 'https://player.mediadelivery.net', source: MessageEventSource | null = frame.contentWindow) { window.dispatchEvent(new MessageEvent('message', { data, origin, source })); }
function initialize() { message(envelope('ready', { src: url, methods: ['setCurrentTime','getCurrentTime'], events: ['play','pause','ended','timeupdate'] })); }
function id(event: string): string { for (const [data] of send.mock.calls) { const m = JSON.parse(String(data)); if (m.method === 'addEventListener' && m.value === event) return m.listener; } throw new Error('Missing listener'); }
beforeEach(() => { ready.mockClear(); onEvent.mockClear(); frame = document.createElement('iframe'); document.body.append(frame); bridge = connectBunnyPlayer(frame, url, { ready, event: onEvent }); if (!frame.contentWindow) throw new Error('Missing frame'); send = vi.spyOn(frame.contentWindow, 'postMessage'); });
afterEach(() => { bridge.destroy(); frame.remove(); vi.restoreAllMocks(); });
it('subscribes to exact supported events and seeks through verified targeted protocol', () => {
  initialize(); expect(ready).toHaveBeenCalledWith(true, true); expect(send).toHaveBeenCalledTimes(4);
  bridge.seek(23);
  expect(send).toHaveBeenLastCalledWith(JSON.stringify({ context: 'player.js', version: '0.0.11', method: 'setCurrentTime', value: 23 }), 'https://player.mediadelivery.net');
});
it('rejects wrong origin, sibling frame, untrusted ready source and malformed envelopes', () => {
  const r = envelope('ready', { src: url, methods: [], events: [] });
  message(r, 'https://evil.example'); message(r, 'https://player.mediadelivery.net', window); message('bad-json');
  message(envelope('ready', { src: 'other', methods: [], events: [] }));
  expect(ready).not.toHaveBeenCalled(); expect(onEvent).not.toHaveBeenCalled();
});
it('requires event listener correlation and finite valid position payloads', () => {
  initialize(); message(envelope('timeupdate', { seconds: 10, duration: 100 }, 'wrong'));
  for (const seconds of [-1, '10', null, 102]) message(envelope('timeupdate', { seconds, duration: 100 }, id('timeupdate')));
  expect(onEvent).not.toHaveBeenCalled();
  message(envelope('timeupdate', { seconds: 22.3, duration: 100 }, id('timeupdate')));
  expect(onEvent).toHaveBeenCalledExactlyOnceWith('timeupdate', 22.3);
});
it('detects play/pause/ended and correlates callback-style current-time replies', () => {
  initialize();
  for (const name of ['play','pause','ended']) { message(envelope(name, undefined, id(name))); expect(onEvent).toHaveBeenLastCalledWith(name); }
  const last = send.mock.calls.at(-1)?.[0]; const request = JSON.parse(String(last));
  expect(request.method).toBe('getCurrentTime');
  message(envelope('getCurrentTime', 98, request.listener)); expect(onEvent).toHaveBeenLastCalledWith('ended', 98);
});
it('unsubscribes and ignores departed iframe events', () => {
  initialize(); const listener = id('timeupdate'); bridge.destroy();
  message(envelope('timeupdate', { seconds: 5, duration: 100 }, listener)); expect(onEvent).not.toHaveBeenCalled();
});