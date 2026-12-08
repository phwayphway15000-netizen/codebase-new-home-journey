import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({data:null as unknown,panel:[] as unknown[],progress:{data:undefined as unknown,isError:false,refetch:()=>{}},queries:[] as any[]}));
vi.mock('@tanstack/react-start',()=>({useServerFn:()=>vi.fn(),createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:()=>vi.fn()};return b;}}));
vi.mock('@tanstack/react-query',()=>({useQueryClient:()=>({invalidateQueries:vi.fn()}),useSuspenseQuery:()=>({data:m.data}),useQuery:(o:any)=>{m.queries.push(o);return o.enabled===false?{data:undefined,isError:false,refetch:()=>{}}:m.progress;},queryOptions:(v:unknown)=>v}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
vi.mock('./Workspace',()=>({Workspace:({children}:any)=><main>{children}</main>}));
vi.mock('./GrantAccess',()=>({GrantAccessPanel:(p:any)=>{m.panel.push(p);return <div data-testid="grant-panel">{p.lists?'pending lists shown':'grant button only'}</div>;}}));
vi.mock('./StudentCourseProgress',()=>({StudentCourseProgress:()=><p>40% · 2 of 5 lessons</p>}));
import { AdminStudents } from './AdminStudentsPage';
import { DENIED_ACCESS } from '@/lib/permissions';
import { MVP } from '@/lib/mvp';
const students=[{id:'s1',email:'may@example.test',display_name:'May Thu',phone:'09123456789'},{id:'s2',email:'zaw@example.test',display_name:'Zaw',phone:null}];
const enrollments=[{id:'e1',user_id:'s1',course_id:'c1',expires_at:'2999-01-01T00:00:00Z',revoked_at:null}];
const data=(permissions:string[])=>({access:{...DENIED_ACCESS,configured:true,active:true,staff:true,permissions},students,enrollments,orders:[],codes:[],courses:[{id:'c1',title:'AI Marketing Strategy'}]});
beforeEach(()=>{m.panel.length=0;m.queries.length=0;m.progress={data:undefined,isError:false,refetch:()=>{}};MVP.legacyPayments=false;});
it('access managers get All Students / Pending Grants tabs; pending lists appear only on the second tab',()=>{
  m.data=data(['students.view','enrollments.manage','progress.view']);render(<AdminStudents/>);
  expect(screen.getByRole('tab',{name:'All Students'}).getAttribute('aria-selected')).toBe('true');expect(screen.getByTestId('grant-panel').textContent).toBe('grant button only');expect(screen.getByText('May Thu')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab',{name:'Pending Grants'}));
  expect(screen.getByTestId('grant-panel').textContent).toBe('pending lists shown');expect(screen.getByRole('tabpanel',{hidden:true}).hasAttribute('hidden')).toBe(true);
});
it('search finds a student by phone, name or email',()=>{
  m.data=data(['students.view']);render(<AdminStudents/>);const box=screen.getByLabelText('Search students');
  fireEvent.change(box,{target:{value:'09 123 456'}});expect(screen.getByText('May Thu')).toBeTruthy();expect(screen.queryByText('Zaw')).toBeNull();
  fireEvent.change(box,{target:{value:'zaw@'}});expect(screen.getByText('Zaw')).toBeTruthy();expect(screen.queryByText('May Thu')).toBeNull();
});
it('view-only staff see no tabs, grant panel, extend or revoke controls; profile shows phone',()=>{
  m.data=data(['students.view']);render(<AdminStudents/>);
  expect(screen.queryByRole('tab')).toBeNull();expect(screen.queryByTestId('grant-panel')).toBeNull();
  fireEvent.click(screen.getByText('May Thu'));
  expect(screen.getByText('09123456789')).toBeTruthy();expect(screen.queryByRole('button',{name:'+30 days'})).toBeNull();expect(screen.queryByRole('button',{name:'Revoke'})).toBeNull();expect(screen.queryByText(/of 5 lessons/)).toBeNull();
});
it('profile shows progress percent only with the progress permission, and extend / revoke only with the access permission',()=>{
  m.data=data(['students.view','enrollments.manage','progress.view']);render(<AdminStudents/>);fireEvent.click(screen.getByText('May Thu'));
  expect(screen.getByText('40% · 2 of 5 lessons')).toBeTruthy();expect(screen.getByRole('button',{name:'+30 days'})).toBeTruthy();expect(screen.getByRole('button',{name:'Revoke'})).toBeTruthy();
});

const rowOf=(name:string)=>screen.getByText(name).closest('button')!;
const big={students:[...students,{id:'s3',email:'aye@example.test',display_name:'Aye',phone:null},{id:'s4',email:'ko@example.test',display_name:'Ko',phone:null}],enrollments:[...enrollments,{id:'e2',user_id:'s1',course_id:'c2',expires_at:'2000-01-01T00:00:00Z',revoked_at:null},{id:'e3',user_id:'s3',course_id:'c2',expires_at:'2999-01-01T00:00:00Z',revoked_at:null},{id:'e4',user_id:'s4',course_id:'c1',expires_at:'2999-01-01T00:00:00Z',revoked_at:null}]};
it('All Students shows each student’s progress across their courses from one list-wide request, including the phone layout',()=>{
  m.data={...data(['students.view','progress.view']),...big};m.progress={data:{complete:true,students:{s1:{completed:3,total:9,courses:2},s3:{completed:0,total:0,courses:1},s4:{completed:0,total:5,courses:1}}},isError:false,refetch:()=>{}};render(<AdminStudents/>);
  expect(rowOf('May Thu').textContent).toContain('33% · 3 of 9 lessons');expect(rowOf('Zaw').textContent).toContain('No course yet');expect(rowOf('Aye').textContent).toContain('No lessons yet');expect(rowOf('Ko').textContent).toContain('0% · 0 of 5 lessons');
  expect((screen.getByLabelText('Progress for May Thu') as HTMLProgressElement).value).toBe(33);expect(screen.queryByLabelText('Progress for Aye')).toBeNull();
  // Not hidden at phone width: no ancestor up to the row carries a hiding class.
  for(let el:HTMLElement|null=screen.getByText('33% · 3 of 9 lessons');el&&el.tagName!=='BUTTON';el=el.parentElement)expect(el.className).not.toMatch(/(^|\s)hidden(\s|$)/);
  expect(m.queries).toHaveLength(1);expect(m.queries[0].enabled).toBe(true);expect(m.queries[0].queryKey).toEqual(['admin','students-progress','c1,c2']);
});
it('progress shows loading, then an error with a retry, never a false 0%',()=>{
  m.data={...data(['students.view','progress.view']),...big};const v=render(<AdminStudents/>);
  expect(rowOf('May Thu').textContent).toContain('Loading progress…');expect(rowOf('Zaw').textContent).toContain('No course yet');expect(document.body.textContent).not.toMatch(/0%/);v.unmount();
  const refetch=vi.fn();m.progress={data:undefined,isError:true,refetch};render(<AdminStudents/>);
  expect(rowOf('May Thu').textContent).toContain('Progress unavailable');expect(document.body.textContent).not.toMatch(/0%/);
  fireEvent.click(screen.getByRole('button',{name:'Try again'}));expect(refetch).toHaveBeenCalledTimes(1);
});
it('without the progress permission no progress is shown and no progress request is enabled',()=>{
  m.data={...data(['students.view','enrollments.manage']),...big};m.progress={data:{complete:true,students:{s1:{completed:3,total:9,courses:2}}},isError:false,refetch:()=>{}};render(<AdminStudents/>);
  expect(document.body.textContent).not.toMatch(/Progress|lessons/);expect(m.queries.every(q=>q.enabled===false)).toBe(true);
});
it('search, tabs and profile controls still work alongside progress',()=>{
  m.data={...data(['students.view','enrollments.manage','progress.view']),...big};m.progress={data:{complete:true,students:{s1:{completed:3,total:9,courses:2}}},isError:false,refetch:()=>{}};render(<AdminStudents/>);
  fireEvent.change(screen.getByLabelText('Search students'),{target:{value:'may'}});expect(screen.queryByText('Ko')).toBeNull();expect(rowOf('May Thu').textContent).toContain('33%');
  fireEvent.click(rowOf('May Thu'));expect(screen.getAllByRole('button',{name:'+30 days'}).length).toBe(2);expect(screen.getByRole('button',{name:'Revoke'})).toBeTruthy();
  expect(screen.getByRole('tab',{name:'Pending Grants',hidden:true})).toBeTruthy();
});
it('MVP: the student profile has no Payments or Redeem codes section, not even an empty heading, whatever records exist',()=>{
  const legacy={orders:[{id:'o1',user_id:'s1',course_id:'c1',amount_mmk:75000,created_at:'2026-11-01T00:00:00Z',reference:'REF-1',status:'approved'}],codes:[{id:'k1',course_id:'c1',assigned_to:'s1',redeemed_by:null,expires_at:'2999-01-01T00:00:00Z',redeemed_at:null,revoked_at:null}]};
  m.data={...data(['students.view','enrollments.manage','orders.view','payments.review','progress.view']),...legacy};const v=render(<AdminStudents/>);fireEvent.click(rowOf('May Thu'));
  expect(screen.getByRole('heading',{name:'Course access'})).toBeTruthy();expect(screen.queryByRole('heading',{name:'Payments'})).toBeNull();expect(screen.queryByRole('heading',{name:'Redeem codes'})).toBeNull();
  for(const hidden of [/No payments/,/No codes/,/REF-1/,/75,000/,/Unused/])expect(document.body.textContent).not.toMatch(hidden);
  expect(screen.getByRole('button',{name:'+30 days'})).toBeTruthy();v.unmount();
  m.data={...data(['students.view']),...legacy,orders:[],codes:[]};const w=render(<AdminStudents/>);fireEvent.click(rowOf('May Thu'));expect(document.body.textContent).not.toMatch(/Payments|Redeem codes|No payments|No codes/);w.unmount();
  MVP.legacyPayments=true;m.data={...data(['students.view','orders.view']),...legacy};render(<AdminStudents/>);fireEvent.click(rowOf('May Thu'));expect(screen.getByRole('heading',{name:'Payments'})).toBeTruthy();expect(document.body.textContent).toMatch(/REF-1/);
});

it('student profile: revoked access shows Revoked with its revocation date and never the future end date; expired and active stay distinct',()=>{
  const day=(v:string)=>new Date(v).toLocaleDateString();
  m.data={...data(['students.view','enrollments.manage']),courses:[{id:'c1',title:'AI Marketing Strategy'},{id:'c2',title:'Second course'},{id:'c3',title:'Third course'}],enrollments:[...enrollments,
    {id:'e2',user_id:'s1',course_id:'c2',expires_at:'2998-06-15T00:00:00Z',revoked_at:'2026-12-01T00:00:00Z'},{id:'e3',user_id:'s1',course_id:'c3',expires_at:'2000-01-01T00:00:00Z',revoked_at:null}]};
  render(<AdminStudents/>);fireEvent.click(screen.getByText('May Thu'));
  const row=(title:string)=>screen.getByText(title).closest('div')!.parentElement!.textContent??'';
  expect(row('AI Marketing Strategy')).toContain('Active');expect(row('AI Marketing Strategy')).toContain(`Until ${day('2999-01-01T00:00:00Z')}`);
  expect(row('Second course')).toContain('Revoked');expect(row('Second course')).toContain(`Access revoked on ${day('2026-12-01T00:00:00Z')}`);expect(row('Second course')).not.toContain(day('2998-06-15T00:00:00Z'));expect(row('Second course')).not.toContain('Until');
  expect(row('Third course')).toContain('Expired');expect(row('Third course')).toContain(`Expired on ${day('2000-01-01T00:00:00Z')}`);
  expect(screen.getAllByRole('button',{name:'Revoke'})).toHaveLength(1);
});
