import { createFileRoute } from '@tanstack/react-router';
import { TeamAccess } from '@/components/academy/TeamAccess';
import { pageHead } from '@/lib/metadata';
export const Route = createFileRoute('/_authenticated/admin/team')({ head: () => pageHead('Staff & permissions', 'Staff accounts and permissions.'), component: TeamAccess });
