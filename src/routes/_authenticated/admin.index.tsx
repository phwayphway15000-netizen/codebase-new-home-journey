import { createFileRoute } from '@tanstack/react-router';
import { AdminOverview } from '@/components/academy/AdminPages';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/admin/')({head:()=>pageHead('Admin overview','Grant course access and see what needs attention at Collin AI Marketing Academy.'),component:AdminOverview});