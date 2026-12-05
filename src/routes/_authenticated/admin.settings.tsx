import { createFileRoute } from '@tanstack/react-router';
import { AdminSettings } from '@/components/academy/AdminPages';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/admin/settings')({head:()=>pageHead('Settings','General, homepage, team and system settings for Collin AI Marketing Academy.'),component:AdminSettings});