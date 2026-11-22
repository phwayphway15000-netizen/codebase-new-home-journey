import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
const mock=vi.hoisted(()=>({ user:{id:'student'} as {id:string}|null,load:vi.fn(),read:vi.fn(),session:null as Session|null,refreshHint:null as (()=>void)|null }));
vi.mock('@/lib/announcement-refresh',()=>({subscribeAnnouncementRefresh:(callback:()=>void)=>{mock.refreshHint=callback;return()=>{mock.refreshHint=null;};}}));
vi.mock('@/hooks/use-auth',()=>({useAuth:()=>({user:mock.user,loading:false})}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(fn:unknown)=>fn}));
vi.mock('@/lib/announcements.functions',()=>({getAnnouncements:(a:unknown)=>mock.load(a),readAnnouncement:(a:unknown)=>mock.read(a)}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:async()=>({data:{session:mock.session}})},channel:()=>({on:()=>({subscribe:()=>({})})}),removeChannel:vi.fn()}}));
import { AnnouncementMessage, NotificationBell, NotificationProvider } from './NotificationCenter';
import { beginAnnouncementLogin,observeAnnouncementAuth } from '@/lib/announcement-login';
import type { Announcement } from '@/lib/announcements';
const a:Announcement={id:'11111111-1111-4111-8111-111111111111',title:'Update',content:'Message',severity:'info',status:'published',published_at:'2026-11-21T10:00:00Z',created_at:'2026-11-21T10:00:00Z',updated_at:'2026-11-21T10:00:00Z',expires_at:null,read_at:'2026-11-21T10:01:00Z'};
function login(id:string){mock.session={user:{id:'student'},access_token:`header.${btoa(JSON.stringify({session_id:id}))}.signature`} as Session;beginAnnouncementLogin();observeAnnouncementAuth('SIGNED_IN',mock.session);}
function mount(){const client=new QueryClient({defaultOptions:{queries:{retry:false}}});return render(<QueryClientProvider client={client}><NotificationProvider><NotificationBell/></NotificationProvider></QueryClientProvider>);}
beforeEach(()=>{window.history.replaceState({},'', '/dashboard');localStorage.clear();observeAnnouncementAuth('SIGNED_OUT',null);mock.user={id:'student'};mock.load.mockReset().mockResolvedValue({rows:[a],total:1,unread:0});mock.read.mockReset().mockResolvedValue({ok:true});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(_name:string,fn:()=>boolean)=>fn()}});});
describe('notification behavior, all data mocked',()=>{
  it('archive hint removes stale content through an authenticated refetch without opening a popup',async()=>{
    mount();fireEvent.click(await screen.findByRole('button',{name:'Notifications'}));
    await screen.findByRole('heading',{name:'Update'});
    await waitFor(()=>expect(mock.load).toHaveBeenCalledTimes(2));
    mock.load.mockClear();
    mock.load.mockResolvedValue({rows:[],total:0,unread:0});
    await act(async()=>{mock.refreshHint?.();});
    await waitFor(()=>expect(screen.queryByRole('heading',{name:'Update'})).toBeNull());
    expect(mock.load).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
  it('departing auth tree does not consume login claim before protected tree mounts',async()=>{
    login('transition');
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
    const authTree=render(<QueryClientProvider client={client}><NotificationProvider popupEnabled={false}><NotificationBell/></NotificationProvider></QueryClientProvider>);
    await waitFor(()=>expect(mock.load).toHaveBeenCalled());
    expect(localStorage.getItem('academy-announcement-session:student')).toBeNull();
    authTree.unmount();mount();
    await screen.findByRole('dialog');
    expect(localStorage.getItem('academy-announcement-session:student')).toBe('transition');
  });
  it('read announcements popup again on a separate explicit login but never on remount or unchanged session',async()=>{
    login('one');const first=mount();await screen.findByRole('dialog');fireEvent.click(screen.getByRole('button',{name:'Dismiss'}));
    first.unmount();mount();await waitFor(()=>expect(mock.load).toHaveBeenCalledTimes(2));expect(screen.queryByRole('dialog')).toBeNull();
    await act(async()=>{login('one');await new Promise(r=>setTimeout(r,20));});expect(screen.queryByRole('dialog')).toBeNull();
    await act(async()=>{login('two');});await screen.findByRole('dialog');
  });
  it('a new broadcast while already signed in updates the bell without opening a popup',async()=>{
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}});login('empty-session');mock.load.mockResolvedValue({rows:[],total:0,unread:0});
    render(<QueryClientProvider client={client}><NotificationProvider><NotificationBell/></NotificationProvider></QueryClientProvider>);
    await waitFor(()=>expect(mock.load).toHaveBeenCalled());await new Promise(r=>setTimeout(r,20));
    mock.load.mockResolvedValue({rows:[{...a,read_at:null}],total:1,unread:1});await client.invalidateQueries({queryKey:['announcements']});
    await screen.findByRole('button',{name:'Notifications, 1 unread'});expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('mark read is per announcement and never supplies a caller-selected user identity',async()=>{
    mock.load.mockResolvedValue({rows:[{...a,read_at:null}],total:1,unread:1});mount();
    fireEvent.click(await screen.findByRole('button',{name:'Notifications, 1 unread'}));fireEvent.click(await screen.findByRole('button',{name:'Mark read'}));
    await waitFor(()=>expect(mock.read).toHaveBeenCalledWith({data:{id:a.id}}));
  });
  it('never fetches or shows a bell/modal while signed out',async()=>{mock.user=null;mount();expect(mock.load).not.toHaveBeenCalled();expect(screen.queryByRole('button')).toBeNull();expect(screen.queryByRole('dialog')).toBeNull();});
  it('stale cross-tab session candidates cannot show a popup',async()=>{login('old');mock.session={user:{id:'student'},access_token:`header.${btoa(JSON.stringify({session_id:'current'}))}.signature`} as Session;mount();await waitFor(()=>expect(mock.load).toHaveBeenCalled());await act(async()=>{await new Promise(r=>setTimeout(r,20));});expect(screen.queryByRole('dialog')).toBeNull();});
  it('content is inert plain text, including malicious HTML',()=>{const {container}=render(<AnnouncementMessage announcement={{...a,content:'<img src=x onerror="window.bad=true"><script>window.bad=true</script>'}}/>);expect(container.querySelector('script,img')).toBeNull();});
});