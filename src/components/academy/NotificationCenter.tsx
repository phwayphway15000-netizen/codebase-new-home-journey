import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bell, Check, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/integrations/supabase/client';
import { getAnnouncements, readAnnouncement } from '@/lib/announcements.functions';
import { announcementSchema, isActiveAnnouncement, isUnread, latestAnnouncement, type Announcement } from '@/lib/announcements';
import { claimAnnouncementLogin, pendingAnnouncementLogin, receiveAnnouncementLogin, sessionIdentity } from '@/lib/announcement-login';
import { subscribeAnnouncementRefresh } from '@/lib/announcement-refresh';

const feedSchema = z.object({ total: z.number(), unread: z.number(), rows: z.array(announcementSchema.extend({ id: z.string(), created_at: z.string(), updated_at: z.string(), published_at: z.string().nullable(), read_at: z.string().nullable().optional() })) });
const CenterContext = createContext<{ unread: number; open: () => void } | null>(null);

export function AnnouncementMessage({ announcement }: { announcement: Announcement }) {
  return <div className="min-w-0 space-y-4"><p className="text-xs font-medium capitalize text-muted-foreground">{announcement.severity} · {new Date(announcement.published_at ?? announcement.created_at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}</p><p className="whitespace-pre-wrap break-words text-sm leading-6">{announcement.content}</p>{announcement.expires_at && <p className="text-xs text-muted-foreground">Available until {new Date(announcement.expires_at).toLocaleString('en')}</p>}</div>;
}

export function NotificationProvider({ children, popupEnabled = true }: { children: ReactNode; popupEnabled?: boolean }) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const load = useServerFn(getAnnouncements), read = useServerFn(readAnnouncement);
  const [open, setOpen] = useState(false), [page, setPage] = useState(0), [popup, setPopup] = useState<{userId:string; announcement:Announcement} | null>(null);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [loginVersion, setLoginVersion] = useState(0);
  const identity = useRef(user?.id); identity.current = user?.id;
  const query = useQuery({ queryKey: ['announcements', user?.id, page], enabled: !!user, queryFn: async () => feedSchema.parse(await load({ data: { page } })), staleTime: 15000, refetchOnMount: 'always', refetchOnWindowFocus: true, refetchInterval: user ? 60000 : false, refetchIntervalInBackground: false, retry: 1 });
  // The latest item is always page zero, independently of the history page.
  const first = useQuery({ queryKey: ['announcements', user?.id, 0], enabled: !!user && page !== 0, queryFn: async () => feedSchema.parse(await load({ data: { page: 0 } })), staleTime: 15000 });
  const head = page === 0 ? query.data : first.data;

  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastRefresh = 0;
    const refresh = () => {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined; lastRefresh = Date.now();
        void cache.invalidateQueries({ queryKey: ['announcements', user.id] });
      }, Math.max(250, lastRefresh + 2000 - Date.now()));
    };
    // RLS intentionally hides archived rows, so their postgres UPDATE events
    // cannot reach students. A data-free hint prompts the same protected read.
    const leaveRefresh = subscribeAnnouncementRefresh(refresh);
    const channel = supabase.channel(`academy-notifications-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, refresh).subscribe();
    return () => { leaveRefresh(); clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [user?.id, cache]);

  useEffect(() => {
    const local = () => setLoginVersion(v => v + 1);
    const otherTab = (e: StorageEvent) => { if (e.key === 'academy-announcement-login-event') { receiveAnnouncementLogin(e.newValue); local(); } };
    window.addEventListener('academy-announcement-login', local); window.addEventListener('storage', otherTab);
    return () => { window.removeEventListener('academy-announcement-login', local); window.removeEventListener('storage', otherTab); };
  }, []);

  useEffect(() => {
    if (!popupEnabled || !user || !head || query.isFetching || !query.isFetchedAfterMount || ['/auth', '/reset-password'].includes(window.location.pathname)) return;
    const login = pendingAnnouncementLogin(user.id);
    if (!login) return;
    let disposed = false;
    // Claim even an empty feed: publishing later in this session updates the bell, not a popup.
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const current = sessionIdentity(data.session);
      if (disposed || current?.userId !== login.userId || current.sessionId !== login.sessionId) return false;
      const latest = latestAnnouncement(head.rows as Announcement[], Date.now());
      // Commit the visible popup inside the same lock as the session claim.
      // A refetch/unmount must not consume a claim whose UI commit was cancelled.
      return claimAnnouncementLogin(login, () => {
        if (latest) setPopup({ userId: user.id, announcement: latest });
      }, () => !disposed && identity.current === user.id);
    })().catch(() => { /* unavailable session: keep bell, never guess a login */ });
    return () => { disposed = true; };
  }, [user?.id, head, loginVersion, query.isFetching, popupEnabled]);

  useEffect(() => { setOpen(false); setPopup(null); setPage(0); setError(''); }, [user?.id]);
  useEffect(() => {
    if (!user || !query.data) return;
    const next = query.data.rows.map(a => a.expires_at ? Date.parse(a.expires_at) : Infinity).filter(t => t > Date.now()).sort((a, b) => a - b)[0];
    if (!next || !Number.isFinite(next)) return;
    const timer = setTimeout(() => void cache.invalidateQueries({ queryKey: ['announcements', user.id] }), Math.min(2147483647, Math.max(1, next - Date.now() + 20)));
    return () => clearTimeout(timer);
  }, [user?.id, query.data, cache]);
  // Remove expired/unpublished content when the feed changes; never reopen a dismissed popup.
  useEffect(() => {
    if (!popup || !head) return;
    if (!head.rows.some(a => a.id === popup.announcement.id && isActiveAnnouncement(a as Announcement, Date.now()))) setPopup(null);
    const expiry = popup.announcement.expires_at;
    if (!expiry) return;
    const timer = setTimeout(() => setPopup(null), Math.min(2147483647, Math.max(0, Date.parse(expiry) - Date.now())));
    return () => clearTimeout(timer);
  }, [popup, head]);

  async function markRead(a: Announcement) {
    if (!user || busy) return false;
    const owner = user.id; setBusy(a.id); setError('');
    try { await read({ data: { id: a.id } }); if (identity.current === owner) await cache.invalidateQueries({ queryKey: ['announcements', owner] }); return true; }
    catch { if (identity.current === owner) setError('Read status was not saved. Please try again.'); return false; }
    finally { if (identity.current === owner) setBusy(''); }
  }
  const visiblePopup = user && popup?.userId === user.id ? popup.announcement : null;
  return <CenterContext.Provider value={user ? { unread: head?.unread ?? 0, open: () => { setPage(0); setOpen(true); setError(''); void query.refetch(); } } : null}>
    {children}
    {user && <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto"><DialogHeader><DialogTitle>Notifications</DialogTitle><DialogDescription>Academy announcements</DialogDescription></DialogHeader>
      {query.isPending ? <p role="status">Loading notifications…</p> : query.isError ? <div role="alert" className="space-y-3"><p>Notifications could not be loaded.</p><Button variant="outline" onClick={() => void query.refetch()}><RefreshCw/>Try again</Button></div> : !query.data?.rows.length ? <p className="py-8 text-sm text-muted-foreground">No announcements right now.</p> : <ul className="divide-y">{query.data.rows.map(a => <li key={a.id} className="min-w-0 space-y-3 py-5"><div className="flex items-start justify-between gap-3"><h2 className="break-words font-semibold">{a.title}</h2><span className="shrink-0 text-xs text-muted-foreground">{isUnread(a as Announcement) ? 'Unread' : 'Read'}</span></div><AnnouncementMessage announcement={a as Announcement}/>{isUnread(a as Announcement) && <Button className="min-h-11" variant="outline" disabled={!!busy} onClick={() => void markRead(a as Announcement)}><Check/>{busy === a.id ? 'Saving…' : 'Mark read'}</Button>}</li>)}</ul>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between border-t pt-4"><Button size="icon" className="size-11" variant="outline" aria-label="Previous notifications" disabled={page === 0 || query.isFetching} onClick={() => setPage(p => p - 1)}><ChevronLeft/></Button><span className="text-xs text-muted-foreground">Page {page + 1}</span><Button size="icon" className="size-11" variant="outline" aria-label="Next notifications" disabled={(page + 1) * 20 >= (query.data?.total ?? 0) || query.isFetching} onClick={() => setPage(p => p + 1)}><ChevronRight/></Button></div>
    </DialogContent></Dialog>}
    <Dialog open={!!visiblePopup} onOpenChange={v => { if (!v) setPopup(null); }}><DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto"><DialogHeader><DialogTitle className="break-words pr-5">{visiblePopup?.title}</DialogTitle><DialogDescription>Latest academy announcement</DialogDescription></DialogHeader>{visiblePopup && <><AnnouncementMessage announcement={visiblePopup}/>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex flex-wrap gap-3"><Button className="min-h-11" disabled={!!busy} onClick={async () => { if (await markRead(visiblePopup)) setPopup(null); }}>{busy ? 'Saving…' : 'Mark read & close'}</Button><Button className="min-h-11" variant="outline" onClick={() => setPopup(null)}>Dismiss</Button></div></>}</DialogContent></Dialog>
  </CenterContext.Provider>;
}

export function NotificationBell() {
  const center = useContext(CenterContext);
  if (!center) return null;
  return <Button variant="outline" className="relative size-11 shrink-0" size="icon" title="Notifications" aria-label={`Notifications${center.unread ? `, ${center.unread} unread` : ''}`} onClick={center.open}><Bell className="size-5"/>{center.unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">{center.unread > 99 ? '99+' : center.unread}</span>}</Button>;
}