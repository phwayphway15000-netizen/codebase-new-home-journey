import { z } from 'zod';

export const PERMISSION_MODULES = [
  { label: 'Dashboard', keys: [{ key: 'dashboard.view', label: 'View' }] },
  { label: 'Students & Access', keys: [{ key: 'students.view', label: 'View students' }, { key: 'enrollments.manage', label: 'Manage access & codes' }] },
  { label: 'Courses & Lessons', keys: [{ key: 'courses.view', label: 'View' }, { key: 'courses.manage', label: 'Create / edit courses' }, { key: 'lessons.manage', label: 'Manage lessons' }] },
  { label: 'Payments', keys: [{ key: 'orders.view', label: 'View orders' }, { key: 'payments.review', label: 'Approve / reject' }] },
  { label: 'Announcements', keys: [{ key: 'announcements.manage', label: 'Manage' }] },
  { label: 'Homepage', keys: [{ key: 'cms.manage', label: 'Manage' }] },
  { label: 'Learning progress', keys: [{ key: 'progress.view', label: 'View' }] },
  { label: 'Reports & audit', keys: [{ key: 'reports.view', label: 'View' }] },
] as const;
export type StaffPermission = typeof PERMISSION_MODULES[number]['keys'][number]['key'];
export const STAFF_PERMISSIONS = PERMISSION_MODULES.flatMap(m => m.keys.map(k => k.key)) as StaffPermission[];
export const SUPER_ONLY = ['staff.manage', 'security.manage', 'roles.super_admin'] as const;
export type Permission = StaffPermission | typeof SUPER_ONLY[number];
export const staffPermissionSchema = z.enum(STAFF_PERMISSIONS as [StaffPermission, ...StaffPermission[]]);
export const accessSchema = z.object({ configured: z.boolean(), active: z.boolean(), superAdmin: z.boolean(), legacyAdmin: z.boolean().default(false), staff: z.boolean(), permissions: z.array(staffPermissionSchema), version: z.number().int().nonnegative() });
export type Access = z.infer<typeof accessSchema>;
export const DENIED_ACCESS: Access = { configured: false, active: false, superAdmin: false, legacyAdmin: false, staff: false, permissions: [], version: 0 };
export function can(access: Access, permission: Permission): boolean {
  return access.superAdmin || (!access.active && access.legacyAdmin && permission === 'security.manage') || (!SUPER_ONLY.some(p => p === permission) && access.permissions.some(p => p === permission));
}
export const ROUTE_PERMISSIONS = {
  '/admin': 'dashboard.view', '/admin/courses': 'courses.view', '/admin/payments': 'orders.view', '/admin/codes': 'enrollments.manage',
  '/admin/students': 'students.view', '/admin/cms': 'cms.manage', '/admin/settings': 'security.manage', '/admin/announcements': 'announcements.manage', '/admin/team': 'staff.manage', '/admin/progress': 'progress.view',
  // MVP: Reports & audit is Super Admin only. The reports.view staff permission is kept for future use but opens nothing.
  '/admin/reports': 'security.manage',
} as const satisfies Record<string, Permission>;
export function routePermission(path: string): Permission | undefined { return ROUTE_PERMISSIONS[path as keyof typeof ROUTE_PERMISSIONS]; }
// Extra permissions that may also open a page whose data they are already allowed to read. Never list a super-only page here.
// Settings is a hub: it opens for anyone who may use one of its sections, and each section is still checked on its own.
const ROUTE_ALTERNATIVES: Partial<Record<keyof typeof ROUTE_PERMISSIONS, readonly StaffPermission[]>> = { '/admin/students': ['enrollments.manage'], '/admin/settings': ['cms.manage'] };
/** Every permission that opens the page; empty for unknown paths (denied). */
export function routePermissions(path: string): Permission[] { const primary = routePermission(path); return primary ? [primary, ...(ROUTE_ALTERNATIVES[path as keyof typeof ROUTE_PERMISSIONS] ?? [])] : []; }
export function canOpenRoute(access: Access, path: string): boolean { return routePermissions(path).some(p => can(access, p)); }

