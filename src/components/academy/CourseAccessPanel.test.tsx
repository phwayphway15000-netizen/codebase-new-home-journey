import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({user:null as null|{id:string;email?:string},query:{data:undefined as unknown,isError:false},seen:[] as unknown[]}));
vi.mock('@tanstack/react-router',()=>({Link:({children,to,params}:any)=><a href={String(to).replace('$slug',params?.slug??'')}>{children}</a>}));
vi.mock('@tanstack/react-query',()=>({useQuery:(o:unknown)=>{m.seen.push(o);return m.query;},queryOptions:(v:unknown)=>v}));
vi.mock('@/hooks/use-auth',()=>({useAuth:()=>({user:m.user,loading:false})}));
import { CourseAccessPanel } from './CourseAccessPanel';
const course={id:'course-1',slug:'ai-marketing-strategy',price_mmk:75000,price_approved:true,access_days:30};
const contacts=[{key:'contact_messenger_url',value:'https://m.me/examplepage',published:true},{key:'contact_viber',value:'09 123 456 789',published:true}];
const show=(c=course,settings=contacts)=>render(<CourseAccessPanel course={c} settings={settings}/>);
const noPayment=()=>{expect(screen.queryByText('Continue to payment')).toBeNull();expect(screen.queryByText(/redeem/i)).toBeNull();};
beforeEach(()=>{m.user=null;m.query={data:undefined,isError:false};m.seen.length=0;});
it('signed-out visitor sees price, access days and Messenger/Viber enrollment, with no payment or redeem action and no access check',()=>{
  show();expect(screen.getByText('75,000 MMK')).toBeTruthy();expect(screen.getByText('30 days of access')).toBeTruthy();
  expect(screen.getByRole('link',{name:'Enroll via Messenger'}).getAttribute('href')).toBe('https://m.me/examplepage');
  expect(screen.getByRole('link',{name:/Enroll via Viber/}).getAttribute('href')).toBe('viber://chat?number=%2B959123456789');
  expect(screen.getByRole('link',{name:'Sign in or create an account'}).getAttribute('href')).toBe('/auth');noPayment();expect((m.seen[0] as {enabled:boolean}).enabled).toBe(false);
});
it('active student sees Continue learning and expiry, with no price, contact or payment action',()=>{
  m.user={id:'qa-a'};m.query={data:{state:'active',expiresAt:'2027-01-03T04:49:06Z'},isError:false};show();
  expect(screen.getByRole('link',{name:'Continue learning'}).getAttribute('href')).toBe('/learn/ai-marketing-strategy');
  expect(screen.getByText(/^Access until /)).toBeTruthy();
  expect(screen.queryByText('75,000 MMK')).toBeNull();expect(screen.queryByText(/Enroll via/)).toBeNull();noPayment();
  expect(m.seen[0]).toMatchObject({queryKey:['course-access','qa-a','course-1'],enabled:true});
});
it('signed-in student without access is asked to contact us and send their account email',()=>{
  m.user={id:'qa-b',email:'b@example.test'};m.query={data:{state:'none',expiresAt:null},isError:false};show();
  expect(screen.getByRole('link',{name:'Enroll via Messenger'})).toBeTruthy();expect(screen.getByText('b@example.test')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();expect(screen.queryByText('Continue learning')).toBeNull();noPayment();
});
it.each([[{state:'expired',expiresAt:'2026-11-01T00:00:00Z'},/ended on/],[{state:'revoked',expiresAt:null},/is not active/]])('expired or revoked student is told plainly and can contact us again',(data,text)=>{
  m.user={id:'qa-b'};m.query={data,isError:false};show();
  expect(screen.getByRole('status').textContent).toMatch(text);expect(screen.getByRole('link',{name:'Enroll via Messenger'})).toBeTruthy();expect(screen.queryByText('Continue learning')).toBeNull();
});
it('while the server check is pending neither enrollment contact nor learning is offered',()=>{
  m.user={id:'qa-a'};show();
  expect(screen.getByRole('button',{name:'Checking your access…'}).hasAttribute('disabled')).toBe(true);
  expect(screen.queryByText(/Enroll via/)).toBeNull();expect(screen.queryByText('Continue learning')).toBeNull();
});
it('a failed check never shows learning and points to My courses',()=>{
  m.user={id:'qa-a'};m.query={data:undefined,isError:true};show();
  expect(screen.getByRole('status').textContent).toMatch(/could not confirm/);expect(screen.getByRole('link',{name:'My courses'})).toBeTruthy();expect(screen.queryByText('Continue learning')).toBeNull();
});
it('unapproved or unpriced course shows no price and no enrollment contact',()=>{
  show({...course,price_approved:false});expect(screen.getByText('Enrollment not open yet')).toBeTruthy();expect(screen.queryByText('75,000 MMK')).toBeNull();expect(screen.queryByText(/Enroll via/)).toBeNull();
});
it('until contacts are published the support email is offered instead of an invented link',()=>{
  show(course,[]);expect(screen.getByRole('link',{name:'Contact us to enroll'}).getAttribute('href')).toBe('mailto:cc@myanants.com');expect(screen.queryByText(/Enroll via/)).toBeNull();
});
