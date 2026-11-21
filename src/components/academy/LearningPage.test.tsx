import { act, render, waitFor, cleanup, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({learning:vi.fn(),student:{profile:{id:'student'},enrollments:[{course_id:'c',expires_at:'2099-01-01',revoked_at:null}],progress:[]},academy:{courses:[{id:'c',slug:'strategy',title:'Strategy'}],modules:[{id:'m',course_id:'c',position:0,title:'Module'}],lessons:[{id:'l1',module_id:'m',position:0,status:'published',video_status:'ready',title:'First'},{id:'l2',module_id:'m',position:1,status:'published',video_status:'ready',title:'Second'}],settings:[]}}));
vi.mock('./TrackedLessonPlayer',()=>({TrackedLessonPlayer:({url}:{url:string})=><iframe title="Protected course lesson" src={url}/>}));
vi.mock('./LessonCompletion',()=>({LessonCompletion:()=>null}));
vi.mock('@/lib/lms.functions',()=>({redeemCode:vi.fn(),submitOrder:vi.fn(),getPublicAcademy:vi.fn(),getStudent:vi.fn(),getAdmin:vi.fn()}));
vi.mock('@/lib/student-lesson-cover.functions',()=>({getStudentLessonCovers:vi.fn()}));
vi.mock('@/lib/lesson-completion.functions',()=>({setLessonCompletion:vi.fn()}));
vi.mock('@/lib/bunny.functions',()=>({getLessonPlayback:mocks.learning}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(fn:unknown)=>fn}));
vi.mock('@tanstack/react-query',()=>({queryOptions:(q:unknown)=>q,useSuspenseQuery:(q:{queryKey:string[]})=>({data:q.queryKey[0]==='student'?mocks.student:mocks.academy}),useQueryClient:()=>({invalidateQueries:()=>Promise.resolve()}),useQuery:()=>({data:[]})}));
vi.mock('@tanstack/react-router',()=>({Link:({children}:{children:React.ReactNode})=><a>{children}</a>}));
vi.mock('./Workspace',()=>({Workspace:({children}:{children:React.ReactNode})=><main>{children}</main>,EmptyState:vi.fn(),Stat:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
vi.mock('use-webmcp-tool',()=>({useWebMCP:vi.fn()}));
import { LearningPage } from './StudentPages';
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
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '0');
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