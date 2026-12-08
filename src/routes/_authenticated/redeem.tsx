import { createFileRoute } from '@tanstack/react-router';
import { RedeemPage } from '@/components/academy/StudentPages';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/redeem')({head:()=>pageHead('Redeem code','Enter a single-use code to open your course.'),component:RedeemPage});