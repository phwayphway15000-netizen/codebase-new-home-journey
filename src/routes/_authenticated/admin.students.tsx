import { createFileRoute } from '@tanstack/react-router';
import { AdminStudents } from '@/components/academy/AdminStudentsPage';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/admin/students')({head:()=>pageHead('Manage students','Students and their course access.'),component:AdminStudents});