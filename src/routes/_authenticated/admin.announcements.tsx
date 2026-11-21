import { createFileRoute } from '@tanstack/react-router';
import { AdminAnnouncements } from '@/components/academy/AdminAnnouncements';
import { pageHead } from '@/lib/metadata';
export const Route = createFileRoute('/_authenticated/admin/announcements')({
  head: () => pageHead('Academy announcements', 'Manage in-app broadcasts for registered Collin AI Marketing Academy accounts.'),
  component: AdminAnnouncements,
});