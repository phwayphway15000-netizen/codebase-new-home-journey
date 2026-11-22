import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({save:vi.fn(),success:vi.fn(),error:vi.fn()}));
vi.mock('@/lib/course-featured.functions',()=>({setCourseFeatured:m.save}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(fn:unknown)=>fn}));
vi.mock('sonner',()=>({toast:{success:m.success,error:m.error}}));
import {CourseFeaturedSwitch} from './CourseFeaturedSwitch';
afterEach(cleanup);beforeEach(()=>{vi.clearAllMocks();m.save.mockResolvedValue({id:'coding',is_featured:true});});
function show(featured=false){const cache=new QueryClient();const invalid=vi.spyOn(cache,'invalidateQueries');const view=render(<QueryClientProvider client={cache}><CourseFeaturedSwitch courseId="coding" title="AI Coding" featured={featured}/></QueryClientProvider>);return {cache,invalid,...view};}
it.each([true,false])('uses stored initial checked state %s',featured=>{show(featured);expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe(String(featured));});
it('saves true and refreshes only admin and public catalogue after success',async()=>{const {invalid}=show();fireEvent.click(screen.getByRole('switch'));await waitFor(()=>expect(m.save).toHaveBeenCalledWith({data:{courseId:'coding',featured:true}}));await waitFor(()=>expect(invalid).toHaveBeenCalledTimes(2));expect(invalid).toHaveBeenCalledWith({queryKey:['admin']});expect(invalid).toHaveBeenCalledWith({queryKey:['academy']});});
it('saves false from an existing featured course',async()=>{show(true);fireEvent.click(screen.getByRole('switch'));await waitFor(()=>expect(m.save).toHaveBeenCalledWith({data:{courseId:'coding',featured:false}}));});
it('preserves stored value on failure and shows error feedback',async()=>{m.save.mockRejectedValue(new Error('denied'));show();fireEvent.click(screen.getByRole('switch'));await waitFor(()=>expect(m.error).toHaveBeenCalled());expect(screen.getByRole('switch')).toHaveAttribute('aria-checked','false');expect(m.success).not.toHaveBeenCalled();});