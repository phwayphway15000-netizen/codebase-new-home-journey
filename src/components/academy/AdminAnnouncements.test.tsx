import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({load:vi.fn(),save:vi.fn(),notify:vi.fn()}));
vi.mock('@/lib/announcement-refresh',()=>({notifyAnnouncementRefresh:()=>mock.notify()}));
vi.mock('@/hooks/use-auth',()=>({useAuth:()=>({user:{id:'admin'}})}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(f:unknown)=>f}));
vi.mock('@/lib/announcements.functions',()=>({getAdminAnnouncements:(a:unknown)=>mock.load(a),saveAnnouncement:(a:unknown)=>mock.save(a)}));
vi.mock('./Workspace',()=>({Workspace:({children}:{children:React.ReactNode})=><div>{children}</div>}));
vi.mock('./NotificationCenter',()=>({AnnouncementMessage:()=>null}));
import { AdminAnnouncements } from './AdminAnnouncements';
function mount(){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><AdminAnnouncements/></QueryClientProvider>);}
beforeEach(()=>{mock.load.mockReset().mockResolvedValue({rows:[],total:0});mock.save.mockReset().mockResolvedValue({id:'id'});mock.notify.mockReset().mockResolvedValue(undefined);});
describe('admin compose, mock saves only',()=>{
  it('preview does not publish; explicit Publish Broadcast saves one centrally published message',async()=>{
    mount();fireEvent.click(screen.getByRole('button',{name:'Compose'}));fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Title'}});fireEvent.change(screen.getByLabelText('Message'),{target:{value:'Content'}});
    fireEvent.click(screen.getByRole('button',{name:'Preview'}));expect(mock.save).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Publish Broadcast'}));
    await waitFor(()=>expect(mock.save).toHaveBeenCalledTimes(1));expect(mock.save.mock.calls[0]?.[0].data).toEqual({title:'Title',content:'Content',severity:'info',status:'published',expires_at:null});await waitFor(()=>expect(mock.notify).toHaveBeenCalledTimes(1));
  });
  it('save draft never publishes',async()=>{mount();fireEvent.click(screen.getByRole('button',{name:'Compose'}));fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Title'}});fireEvent.change(screen.getByLabelText('Message'),{target:{value:'Text'}});fireEvent.click(screen.getByRole('button',{name:'Save draft'}));await waitFor(()=>expect(mock.save).toHaveBeenCalled());expect(mock.save.mock.calls[0]?.[0].data.status).toBe('draft');});
  it('failed publish remains available for explicit retry without duplicating automatically',async()=>{mock.save.mockRejectedValue(new Error('Unavailable'));mount();fireEvent.click(screen.getByRole('button',{name:'Compose'}));fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Title'}});fireEvent.change(screen.getByLabelText('Message'),{target:{value:'Text'}});fireEvent.click(screen.getByRole('button',{name:'Preview'}));fireEvent.click(screen.getByRole('button',{name:'Publish Broadcast'}));await screen.findByRole('alert');expect(mock.save).toHaveBeenCalledTimes(1);expect(mock.notify).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Publish Broadcast'})).toBeEnabled();});
});