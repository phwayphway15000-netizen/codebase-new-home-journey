import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({user:null as null|{id:string},query:{data:undefined as unknown,isError:false},seen:[] as unknown[]}));
vi.mock('@tanstack/react-router',()=>({Link:({children,to,params}:any)=><a href={String(to).replace('$slug',params?.slug??'')}>{children}</a>}));
vi.mock('@tanstack/react-query',()=>({useQuery:(o:unknown)=>{m.seen.push(o);return m.query;},queryOptions:(v:unknown)=>v}));
vi.mock('@/hooks/use-auth',()=>({useAuth:()=>({user:m.user,loading:false})}));
import { CourseAccessPanel } from './CourseAccessPanel';
const course={id:'course-1',slug:'ai-marketing-strategy',price_mmk:75000,price_approved:true,access_days:30};
const show=(ready=true)=>render(<CourseAccessPanel course={course} ready={ready}/>);
beforeEach(()=>{m.user=null;m.query={data:undefined,isError:false};m.seen.length=0;});
it('signed-out visitor sees price and sign-in actions, and no access check is made',()=>{
  show();expect(screen.getByText('75,000 MMK')).toBeTruthy();expect(screen.getByRole('link',{name:'Sign in to enroll'}).getAttribute('href')).toBe('/auth');
  expect(screen.getByRole('link',{name:'Sign in to redeem a code'})).toBeTruthy();expect((m.seen[0] as {enabled:boolean}).enabled).toBe(false);
});
it('active student sees Continue learning and expiry, with no price or payment action',()=>{
  m.user={id:'qa-a'};m.query={data:{state:'active',expiresAt:'2027-01-03T04:49:06Z'},isError:false};show();
  expect(screen.getByRole('link',{name:'Continue learning'}).getAttribute('href')).toBe('/learn/ai-marketing-strategy');
  expect(screen.getByText(/^Access until /)).toBeTruthy();
  expect(screen.queryByText('75,000 MMK')).toBeNull();expect(screen.queryByText('Continue to payment')).toBeNull();expect(screen.queryByText('I have a redeem code')).toBeNull();
  expect(m.seen[0]).toMatchObject({queryKey:['course-access','qa-a','course-1'],enabled:true});
});
it('signed-in student without access keeps payment and redeem actions',()=>{
  m.user={id:'qa-b'};m.query={data:{state:'none',expiresAt:null},isError:false};show();
  expect(screen.getByRole('link',{name:'Continue to payment'}).getAttribute('href')).toBe('/payments');expect(screen.getByRole('link',{name:'I have a redeem code'})).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();expect(screen.queryByText('Continue learning')).toBeNull();
});
it.each([[{state:'expired',expiresAt:'2026-11-01T00:00:00Z'},/ended on/],[{state:'revoked',expiresAt:null},/is not active/]])('expired or revoked student is told plainly and can enroll again',(data,text)=>{
  m.user={id:'qa-b'};m.query={data,isError:false};show();
  expect(screen.getByRole('status').textContent).toMatch(text);expect(screen.getByRole('link',{name:'Continue to payment'})).toBeTruthy();expect(screen.queryByText('Continue learning')).toBeNull();
});
it('while the server check is pending neither payment nor learning is offered',()=>{
  m.user={id:'qa-a'};show();
  expect(screen.getByRole('button',{name:'Checking your access…'}).hasAttribute('disabled')).toBe(true);
  expect(screen.queryByText('Continue to payment')).toBeNull();expect(screen.queryByText('Continue learning')).toBeNull();
});
it('a failed check never shows learning and points to My courses',()=>{
  m.user={id:'qa-a'};m.query={data:undefined,isError:true};show();
  expect(screen.getByRole('status').textContent).toMatch(/could not confirm/);expect(screen.getByRole('link',{name:'My courses'})).toBeTruthy();expect(screen.queryByText('Continue learning')).toBeNull();
});
it('payment not open stays disabled for students without access',()=>{
  m.user={id:'qa-b'};m.query={data:{state:'none',expiresAt:null},isError:false};show(false);
  expect(screen.getByRole('button',{name:'Payment not open'}).hasAttribute('disabled')).toBe(true);
});
