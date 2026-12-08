import { act, render, waitFor, cleanup, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({learning:vi.fn(),student:{profile:{id:'student'},enrollments:[{course_id:'c',expires_at:'2099-01-01',revoked_at:null as string|null}],progress:[]},academy:{courses:[{id:'c',slug:'strategy',title:'Strategy'}],modules:[{id:'m',course_id:'c',position:0,title:'Module'}],lessons:[{id:'l1',module_id:'m',position:0,status:'published',video_status:'ready',title:'First'},{id:'l2',module_id:'m',position:1,status:'published',video_status:'ready',title:'Second'}],settings:[]}}));
vi.mock('./TrackedLessonPlayer',()=>({TrackedLessonPlayer:({url}:{url:string})=><iframe title="Protected course lesson" src={url}/>}));
vi.mock('@/lib/lms.functions',()=>({redeemCode:vi.fn(),submitOrder:vi.fn(),getPublicAcademy:vi.fn(),getStudent:vi.fn(),getAdmin:vi.fn()}));
vi.mock('@/lib/public-academy.functions',()=>({getPublicAcademy:vi.fn()}));
vi.mock('@/lib/student-lesson-cover.functions',()=>({getStudentLessonCovers:vi.fn()}));
vi.mock('@/lib/bunny.functions',()=>({getLessonPlayback:mocks.learning}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(fn:unknown)=>fn}));
vi.mock('@tanstack/react-query',()=>({queryOptions:(q:unknown)=>q,useSuspenseQuery:(q:{queryKey:string[]})=>({data:q.queryKey[0]==='student'?mocks.student:mocks.academy}),useQueryClient:()=>({invalidateQueries:()=>Promise.resolve()}),useQuery:()=>({data:[]})}));
vi.mock('@tanstack/react-router',()=>({Link:({children}:{children:React.ReactNode})=><a>{children}</a>}));
vi.mock('./Workspace',()=>({Workspace:({children,subtitle}:{children:React.ReactNode;subtitle?:string})=><main><p data-testid="subtitle">{subtitle}</p>{children}</main>,EmptyState:vi.fn(),Stat:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
vi.mock('use-webmcp-tool',()=>({useWebMCP:vi.fn()}));
import { LearningPage, StudentCourses } from './StudentPages';
beforeEach(()=>{vi.clearAllMocks();mocks.learning.mockResolvedValue({available:true,url:'https://player.mediadelivery.net/authorized',expires:300});});
afterEach(()=>{cleanup();vi.useRealTimers();});
it('authorizes initial selection without a browser token or registered device',async()=>{
  const view=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
  await waitFor(()=>expect(view.container.querySelector('iframe')).not.toBeNull());
  expect(mocks.learning).toHaveBeenCalledWith({data:{lessonId:'l1'}});
});
it('ignores late playback results from the previous lesson',async()=>{
  let resolve:((value:unknown)=>void)|undefined;
  mocks.learning.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
  const select=vi.fn();const view=render(<LearningPage slug="strategy" lessonId="l1" onSelect={select}/>);
  view.rerender(<LearningPage slug="strategy" lessonId="l2" onSelect={select}/>);
  await waitFor(()=>expect(view.container.querySelector('iframe')).not.toBeNull());
  await act(async()=>{resolve?.({available:true,url:'https://player.mediadelivery.net/old'});});
  expect(view.container.querySelector('iframe')?.getAttribute('src')).toBe('https://player.mediadelivery.net/authorized');
});
it('closes playback when the 30-second authorization check refuses access',async()=>{
  vi.useFakeTimers();mocks.learning.mockResolvedValueOnce({available:true,url:'https://player.mediadelivery.net/authorized'}).mockResolvedValue({available:false,reason:'This lesson is not available for your current course access.'});
  const view=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
  await act(async()=>{await Promise.resolve();});
  expect(view.container.querySelector('iframe')).not.toBeNull();
  await act(async()=>{await vi.advanceTimersByTimeAsync(30000);});
  expect(view.container.querySelector('iframe')).toBeNull();
});
it('does not request playback when no published ready lessons exist',()=>{
  const original=mocks.academy.lessons;mocks.academy.lessons=[];
  const view=render(<LearningPage slug="strategy" onSelect={vi.fn()}/>);
  expect(mocks.learning).not.toHaveBeenCalled();expect(view.container.querySelector('iframe')).toBeNull();
  mocks.academy.lessons=original;
});
it('does not request playback for expired access',()=>{
  const original=mocks.student.enrollments;mocks.student.enrollments=[{course_id:'c',expires_at:'2020-01-01',revoked_at:null}];
  const view=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
  expect(mocks.learning).not.toHaveBeenCalled();expect(view.container.querySelector('iframe')).toBeNull();
  mocks.student.enrollments=original;
});
it('closes playback if access re-verification fails',async()=>{
  vi.useFakeTimers();mocks.learning.mockResolvedValueOnce({available:true,url:'https://player.mediadelivery.net/authorized'}).mockRejectedValue(new Error('Network unavailable'));
  const view=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
  await act(async()=>{await Promise.resolve();});expect(view.container.querySelector('iframe')).not.toBeNull();
  await act(async()=>{await vi.advanceTimersByTimeAsync(30000);});expect(view.container.querySelector('iframe')).toBeNull();
});
it('successful 30-second checks do not reset the ongoing iframe; a page remount gets a fresh link',async()=>{
  vi.useFakeTimers();
  mocks.learning.mockResolvedValueOnce({available:true,url:'https://player.mediadelivery.net/initial',expires:30})
    .mockResolvedValue({available:true,url:'https://player.mediadelivery.net/fresh',expires:60});
  const props={slug:'strategy',lessonId:'l1',onSelect:vi.fn()};
  const view=render(<LearningPage {...props}/>);
  await act(async()=>{await Promise.resolve();});
  const frame=view.container.querySelector('iframe');
  await act(async()=>{await vi.advanceTimersByTimeAsync(29999);});
  expect(mocks.learning).toHaveBeenCalledTimes(1);
  await act(async()=>{await vi.advanceTimersByTimeAsync(1);});
  expect(mocks.learning).toHaveBeenCalledTimes(2);
  expect(view.container.querySelector('iframe')).toBe(frame);
  expect(frame?.getAttribute('src')).toBe('https://player.mediadelivery.net/initial');
  view.unmount();
  const refreshed=render(<LearningPage {...props}/>);
  await act(async()=>{await Promise.resolve();});
  expect(mocks.learning).toHaveBeenCalledTimes(3);
  expect(refreshed.container.querySelector('iframe')?.getAttribute('src')).toBe('https://player.mediadelivery.net/fresh');
});
it('next and previous select the correct lesson and authorize it without completing either lesson', async () => {
  function Learner() {
    const [id, setId] = useState('l1');
    return <LearningPage slug="strategy" lessonId={id} onSelect={setId} />;
  }
  render(<Learner />);
  await waitFor(() => expect(mocks.learning).toHaveBeenCalledWith({ data: { lessonId: 'l1' } }));
  fireEvent.click(screen.getByRole('button', { name: 'Next lesson' }));
  await waitFor(() => expect(mocks.learning).toHaveBeenLastCalledWith({ data: { lessonId: 'l2' } }));
  expect(screen.getByRole('button', { name: 'Next lesson' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Previous lesson' }));
  await waitFor(() => expect(mocks.learning).toHaveBeenLastCalledWith({ data: { lessonId: 'l1' } }));
  expect(mocks.student.progress).toEqual([]);
});
it('retains the selected lesson and navigation through playback failure and retry', async () => {
  mocks.learning.mockRejectedValueOnce(new Error('Network unavailable'));
  const view = render(<LearningPage slug="strategy" lessonId="l2" onSelect={vi.fn()} />);
  const retry = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.getByRole('button', { name: 'Next lesson' })).toBeDisabled();
  fireEvent.click(retry);
  await waitFor(() => expect(view.container.querySelector('iframe')).not.toBeNull());
  expect(mocks.learning).toHaveBeenLastCalledWith({ data: { lessonId: 'l2' } });
});
const withEnrollment=(e:{expires_at:string;revoked_at:string|null},run:()=>void)=>{const original=mocks.student.enrollments;mocks.student.enrollments=[{course_id:'c',...e}];Object.assign(mocks.student,{watchStats:[]});try{run();}finally{mocks.student.enrollments=original;}};
const future='2099-01-01T00:00:00Z',futureDay=new Date(future).toLocaleDateString(),past='2020-01-01T00:00:00Z',pastDay=new Date(past).toLocaleDateString();
it('player: revoked access says Access revoked, never a future date, and requests no playback',()=>withEnrollment({expires_at:future,revoked_at:'2026-12-01T00:00:00Z'},()=>{
  const view=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
  expect(screen.getByTestId('subtitle').textContent).toBe('Access revoked');expect(screen.getByRole('heading',{name:'Access revoked'})).toBeTruthy();
  expect(view.container.textContent).not.toContain(futureDay);expect(view.container.textContent).not.toMatch(/Access until/);
  expect(mocks.learning).not.toHaveBeenCalled();expect(view.container.querySelector('iframe')).toBeNull();expect(screen.queryByRole('button',{name:/Try again|Next|Previous/})).toBeNull();
}));
it('player: expired access names the past end date; active access keeps its date',()=>{
  withEnrollment({expires_at:past,revoked_at:null},()=>{render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
    expect(screen.getByTestId('subtitle').textContent).toBe(`Access expired on ${pastDay}`);expect(screen.getByRole('heading',{name:'Access expired'})).toBeTruthy();expect(mocks.learning).not.toHaveBeenCalled();});
  cleanup();
  withEnrollment({expires_at:future,revoked_at:null},()=>{render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);expect(screen.getByTestId('subtitle').textContent).toBe(`Access until ${futureDay}`);});
});
it('My courses card: revoked shows Access revoked with no date and no continue action; expired and active stay distinct',()=>{
  withEnrollment({expires_at:future,revoked_at:'2026-12-01T00:00:00Z'},()=>{const v=render(<StudentCourses/>);
    expect(screen.getByText('ACCESS REVOKED')).toBeTruthy();expect(screen.getByText('Access revoked')).toBeTruthy();expect(v.container.textContent).not.toContain(futureDay);expect(v.container.textContent).not.toMatch(/Access until|Continue learning|Open course/);
    expect(screen.getByText('View access status')).toBeTruthy();expect(screen.getByText('0 of 2 lessons completed')).toBeTruthy();});
  cleanup();
  withEnrollment({expires_at:past,revoked_at:null},()=>{const v=render(<StudentCourses/>);expect(screen.getByText('ACCESS EXPIRED')).toBeTruthy();expect(screen.getByText(`Access expired on ${pastDay}`)).toBeTruthy();expect(v.container.textContent).not.toMatch(/Access until|Continue learning|Open course/);});
  cleanup();
  withEnrollment({expires_at:future,revoked_at:null},()=>{render(<StudentCourses/>);expect(screen.getByText('ACTIVE ACCESS')).toBeTruthy();expect(screen.getByText(`Access until ${futureDay}`)).toBeTruthy();expect(screen.getByText('Continue learning')).toBeTruthy();});
});
it('a blank or whitespace-only lesson description renders no description block and no placeholder; a real one is shown as written',async()=>{
  const original=mocks.academy.lessons;
  for(const description of ['','   \n ']){mocks.academy.lessons=original.map(l=>({...l,description}));const v=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
    await waitFor(()=>expect(v.container.querySelector('iframe')).not.toBeNull());expect(v.container.querySelector('p.whitespace-pre-wrap')).toBeNull();expect(screen.getByRole('heading',{name:'First'}).nextElementSibling?.tagName).not.toBe('P');cleanup();}
  mocks.academy.lessons=original.map(l=>({...l,description:'Real notes'}));const v=render(<LearningPage slug="strategy" lessonId="l1" onSelect={vi.fn()}/>);
  expect(v.container.querySelector('p.whitespace-pre-wrap')?.textContent).toBe('Real notes');mocks.academy.lessons=original;
});
