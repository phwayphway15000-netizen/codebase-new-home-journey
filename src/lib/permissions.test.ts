import { describe, expect, it } from 'vitest';
import { can, canOpenRoute, DENIED_ACCESS, ROUTE_PERMISSIONS, STAFF_PERMISSIONS, SUPER_ONLY, routePermission, routePermissions, staffPermissionSchema } from './permissions';
describe('staff permission rules', () => {
  it('default zero-grant staff has no module or dangerous permission', () => { for (const p of [...STAFF_PERMISSIONS, ...SUPER_ONLY]) expect(can({ ...DENIED_ACCESS, active: true, staff: true }, p)).toBe(false); });
  it.each(STAFF_PERMISSIONS)('each single grant permits only %s', permission => { const access = { ...DENIED_ACCESS, active: true, staff: true, permissions: [permission] }; for (const p of [...STAFF_PERMISSIONS, ...SUPER_ONLY]) expect(can(access, p)).toBe(p === permission); });
  it.each(SUPER_ONLY)('%s is never delegable', p => { expect(staffPermissionSchema.safeParse(p).success).toBe(false); expect(can({ ...DENIED_ACCESS, permissions: [...STAFF_PERMISSIONS] }, p)).toBe(false); });
  it('super admins have all permissions', () => { for (const p of [...STAFF_PERMISSIONS, ...SUPER_ONLY]) expect(can({ ...DENIED_ACCESS, superAdmin: true }, p)).toBe(true); });
  it('team stays super-only; the Settings hub opens for super admins and for staff who may use one of its sections', () => { expect(routePermissions('/admin/team')).toEqual(['staff.manage']); expect(routePermission('/admin/settings')).toBe('security.manage'); expect(routePermissions('/admin/settings')).toEqual(['security.manage', 'cms.manage', 'reports.view']); });
  const paths = Object.keys(ROUTE_PERMISSIONS); const staff = (permissions: typeof STAFF_PERMISSIONS) => ({ ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions });
  const open = (a: ReturnType<typeof staff>) => paths.filter(p => canOpenRoute(a, p)).sort();
  it('zero-grant staff can open no admin page or menu item', () => { expect(open(staff([]))).toEqual([]); });
  it('manage-only staff reach Students & access and Redeem codes, and nothing else', () => { expect(open(staff(['enrollments.manage']))).toEqual(['/admin/codes', '/admin/students']); });
  it('students-view-only staff reach Students only', () => { expect(open(staff(['students.view']))).toEqual(['/admin/students']); });
  it('super admin reaches every page; unknown paths stay denied', () => { expect(open({ ...DENIED_ACCESS, active: true, superAdmin: true })).toEqual([...paths].sort()); expect(canOpenRoute({ ...DENIED_ACCESS, active: true, superAdmin: true }, '/admin/unknown')).toBe(false); });
  it('alternative permissions never open super-only or unrelated pages', () => { for (const p of paths) { const extra = routePermissions(p).slice(1); if (extra.length) expect(['/admin/students', '/admin/settings']).toContain(p); for (const e of extra) expect(SUPER_ONLY.some(s => s === e)).toBe(false); } expect(routePermissions('/admin/team')).toEqual(['staff.manage']); expect(routePermissions('/admin')).toEqual(['dashboard.view']); });
  it('homepage staff reach Homepage and the Settings hub only; access managers do not reach Settings', () => { expect(open(staff(['cms.manage']))).toEqual(['/admin/cms', '/admin/settings']); expect(open(staff(['reports.view']))).toEqual(['/admin/reports', '/admin/settings']); expect(canOpenRoute(staff(['enrollments.manage']), '/admin/settings')).toBe(false); expect(canOpenRoute(staff(['cms.manage']), '/admin/team')).toBe(false); });
});
