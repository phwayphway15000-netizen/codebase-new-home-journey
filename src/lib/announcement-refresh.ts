import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

// A public, data-free hint only. The receiver always re-reads its authenticated
// feed; this room never carries announcement content, IDs, users or receipts.
const TOPIC = 'academy-announcement-refresh';
const listeners = new Set<() => void>();
let channel: RealtimeChannel | undefined;
let teardown: ReturnType<typeof setTimeout> | undefined;

export function subscribeAnnouncementRefresh(refresh: () => void) {
  clearTimeout(teardown);
  listeners.add(refresh);
  if (!channel) {
    channel = supabase.channel(TOPIC)
      .on('broadcast', { event: 'refresh' }, () => {
        for (const listener of listeners) listener();
      }).subscribe();
  }
  return () => {
    listeners.delete(refresh);
    if (!listeners.size) teardown = setTimeout(() => {
      if (listeners.size || !channel) return;
      const departed = channel;
      channel = undefined;
      void supabase.removeChannel(departed);
    }, 0);
  };
}

export async function notifyAnnouncementRefresh() {
  // Called only after a successful admin save, never instead of saving.
  if (!channel) return;
  try { await channel.send({ type: 'broadcast', event: 'refresh', payload: {} }); }
  catch { /* authenticated polling/focus refresh remain the fallback */ }
}