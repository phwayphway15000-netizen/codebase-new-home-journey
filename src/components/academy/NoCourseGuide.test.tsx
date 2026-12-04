import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-router',()=>({Link:({children,to,params}:any)=><a href={String(to).replace('$slug',params?.slug??'')}>{children}</a>}));
import { NoCourseGuide } from './NoCourseGuide';
import { isActiveLink } from './Workspace';
import { DEFAULT_ENROLL_GUIDANCE } from '@/lib/enrollment-contact';
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
const courses=[{id:'1',slug:'strategy',title:'AI Marketing Strategy',description:'',price_mmk:75000,price_approved:true,access_days:30},{id:'2',slug:'draft',title:'Unpriced',description:'',price_mmk:null,price_approved:false,access_days:null}];
it('student without a course sees guidance, their email, contacts and the priced course list, and no counters, payment or redeem action',()=>{
  render(<NoCourseGuide email="new@example.test" courses={courses} settings={[{key:'contact_messenger_url',value:'https://m.me/page',published:true},{key:'contact_viber',value:'09123456789',published:true}]}/>);
  expect(screen.getByText(DEFAULT_ENROLL_GUIDANCE).getAttribute('lang')).toBe('my');expect(screen.getByText('new@example.test')).toBeTruthy();
  expect(screen.getByRole('link',{name:'Enroll via Messenger'})).toBeTruthy();expect(screen.getByRole('link',{name:/Enroll via Viber/})).toBeTruthy();
  expect(screen.getByText('75,000 MMK · 30 days access')).toBeTruthy();expect(screen.queryByText('Unpriced')).toBeNull();
  for(const t of [/continue learning/i,/redeem/i,/payment/i,/Active courses/,/Lessons completed/])expect(screen.queryByText(t)).toBeNull();
});
it('owner-published guidance replaces the default wording',()=>{
  render(<NoCourseGuide email="" courses={courses} settings={[{key:'enroll_guidance',value:'ပိုင်ရှင်စာသား',published:true}]}/>);
  expect(screen.getByText('ပိုင်ရှင်စာသား')).toBeTruthy();expect(screen.queryByText(DEFAULT_ENROLL_GUIDANCE)).toBeNull();
});
it('menu highlighting keeps hidden pages under their parent item',()=>{
  const my={to:'/my-courses',also:['/dashboard','/learn']},settings={to:'/admin/settings',also:['/admin/cms','/admin/team','/admin/reports']},overview={to:'/admin',also:[]};
  expect(isActiveLink('/dashboard',my)).toBe(true);expect(isActiveLink('/learn/strategy',my)).toBe(true);expect(isActiveLink('/courses',my)).toBe(false);
  expect(isActiveLink('/admin/team',settings)).toBe(true);expect(isActiveLink('/admin/students',overview)).toBe(false);expect(isActiveLink('/admin/',overview)).toBe(true);
});
