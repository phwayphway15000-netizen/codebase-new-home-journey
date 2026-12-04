import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({data:null as unknown,panel:[] as unknown[]}));
vi.mock('@tanstack/react-start',()=>({useServerFn:()=>vi.fn(),createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:()=>vi.fn()};return b;}}));
vi.mock('@tanstack/react-query',()=>({useQueryClient:()=>({invalidateQueries:vi.fn()}),useSuspenseQuery:()=>({data:m.data}),queryOptions:(v:unknown)=>v}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
vi.mock('./Workspace',()=>({Workspace:({children}:any)=><main>{children}</main>}));
vi.mock('./GrantAccess',()=>({GrantAccessPanel:(p:any)=>{m.panel.push(p);return <div data-testid="grant-panel">{p.lists?'pending lists shown':'grant button only'}</div>;}}));
vi.mock('./StudentCourseProgress',()=>({StudentCourseProgress:()=><p>40% · 2 of 5 lessons</p>}));
import { AdminStudents } from './AdminStudentsPage';
import { DENIED_ACCESS } from '@/lib/permissions';
const students=[{id:'s1',email:'may@example.test',display_name:'May Thu',phone:'09123456789'},{id:'s2',email:'zaw@example.test',display_name:'Zaw',phone:null}];
const enrollments=[{id:'e1',user_id:'s1',course_id:'c1',expires_at:'2999-01-01T00:00:00Z',revoked_at:null}];
const data=(permissions:string[])=>({access:{...DENIED_ACCESS,configured:true,active:true,staff:true,permissions},students,enrollments,orders:[],codes:[],courses:[{id:'c1',title:'AI Marketing Strategy'}]});
beforeEach(()=>{m.panel.length=0;});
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
