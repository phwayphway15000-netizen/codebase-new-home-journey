import { createFileRoute, redirect } from '@tanstack/react-router';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/devices')({beforeLoad:()=>{throw redirect({to:'/my-courses',replace:true});},head:()=>pageHead('My courses redirect','Continue to your enrolled Academy courses.')});