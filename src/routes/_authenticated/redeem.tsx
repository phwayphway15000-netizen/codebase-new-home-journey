import { createFileRoute, redirect } from '@tanstack/react-router';
import { MVP } from '@/lib/mvp';
import { RedeemPage } from '@/components/academy/StudentPages';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/redeem')({
  // MVP (reversible via src/lib/mvp.ts): redeem codes are retired, so a typed address (any query) goes to My courses before the form loads.
  // The signed-in guard in route.tsx runs first, so signed-out visitors still go to sign-in.
  beforeLoad:()=>{if(!MVP.legacyPayments)throw redirect({to:'/my-courses'});},
  head:()=>pageHead('Redeem code','Enter a single-use code to open your course.'),component:RedeemPage});