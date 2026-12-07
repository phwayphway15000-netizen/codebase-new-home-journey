import { createFileRoute, redirect } from '@tanstack/react-router';
import { MVP } from '@/lib/mvp';
import { academyQuery, studentQuery } from '@/lib/lms-query';
import { PaymentsPage } from '@/components/academy/StudentPages';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/payments')({
  // MVP (reversible via src/lib/mvp.ts): the receipt form is retired, so a typed address goes to My courses instead of opening it.
  beforeLoad:()=>{if(!MVP.legacyPayments)throw redirect({to:'/my-courses'});},
  loader:({context})=>Promise.all([context.queryClient.ensureQueryData(studentQuery),context.queryClient.ensureQueryData(academyQuery)]),head:()=>pageHead('Payments','Submit manual payment receipts and check approval status.'),component:PaymentsPage});