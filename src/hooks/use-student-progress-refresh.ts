import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/** Re-entry and returning to a visible tab read durable progress, without polling or writes. */
export function useStudentProgressRefresh(userId: string | undefined) {
  const cache = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const refresh = () => { void cache.invalidateQueries({ queryKey: ['student'], exact: true }).catch(() => undefined); };
    const visible = () => { if (document.visibilityState === 'visible') refresh(); };
    refresh();
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [cache, userId]);
}