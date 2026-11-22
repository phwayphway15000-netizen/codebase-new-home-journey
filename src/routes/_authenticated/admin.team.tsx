import { createFileRoute } from '@tanstack/react-router';
import { TeamAccess } from '@/components/academy/TeamAccess';
import { pageHead } from '@/lib/metadata';
export const Route = createFileRoute('/_authenticated/admin/team')({ head: () => pageHead('Staff & permissions', 'Super Admin team access and module permissions for Collin AI Marketing Academy.'), component: TeamAccess });
