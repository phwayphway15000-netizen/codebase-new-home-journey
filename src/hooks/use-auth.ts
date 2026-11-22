import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { prepareIdentityCache } from '@/lib/auth-cache';
import { observeAnnouncementAuth } from '@/lib/announcement-login';

const AuthContext = createContext<{ user: User | null; loading: boolean }>({ user: null, loading: true });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    let disposed = false;
    let authEventSeen = false;
    let pending = Promise.resolve();
    let unsubscribe: (() => void) | undefined;
    function applySession(nextUser: User | null, event: string) {
      pending = pending.then(async () => {
        if (disposed) return;
        const nextIdentity = nextUser?.id ?? null;
        // Loaders establish ownership first; remounting for the same account
        // must not cancel the dashboard requests those loaders just started.
        await prepareIdentityCache(queryClient, nextIdentity);
        if (disposed) return;
        setUser(nextUser);
        setLoading(false);
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
          await router.invalidate();
          if (event !== 'SIGNED_OUT') await queryClient.invalidateQueries();
        }
      });
    }
    void import('@/integrations/supabase/client').then(({ supabase }) => {
      if (disposed) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        observeAnnouncementAuth(event, session);
        authEventSeen = true;
        // Leave the auth callback before doing asynchronous query/router work.
        queueMicrotask(() => applySession(session?.user ?? null, event));
      });
      unsubscribe = () => data.subscription.unsubscribe();
      return supabase.auth.getSession().then(({ data: { session } }) => {
        if (!authEventSeen) applySession(session?.user ?? null, 'INITIAL_SESSION');
      });
    }).catch(() => { if (!disposed) applySession(null, 'INITIAL_SESSION'); });
    return () => { disposed = true; unsubscribe?.(); };
  }, [router, queryClient]);
  return createElement(AuthContext.Provider, { value: { user, loading } }, children);
}
export function useAuth() { return useContext(AuthContext); }
