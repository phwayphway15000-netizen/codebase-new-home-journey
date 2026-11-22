import { describe, expect, it } from 'vitest';
import { can, DENIED_ACCESS, STAFF_PERMISSIONS, SUPER_ONLY, routePermission, staffPermissionSchema } from './permissions';
describe('staff permission rules', () => {
  it('default zero-grant staff has no module or dangerous permission', () => { for (const p of [...STAFF_PERMISSIONS, ...SUPER_ONLY]) expect(can({ ...DENIED_ACCESS, active: true, staff: true }, p)).toBe(false); });
  it.each(STAFF_PERMISSIONS)('each single grant permits only %s', permission => { const access = { ...DENIED_ACCESS, active: true, staff: true, permissions: [permission] }; for (const p of [...STAFF_PERMISSIONS, ...SUPER_ONLY]) expect(can(access, p)).toBe(p === permission); });
  it.each(SUPER_ONLY)('%s is never delegable', p => { expect(staffPermissionSchema.safeParse(p).success).toBe(false); expect(can({ ...DENIED_ACCESS, permissions: [...STAFF_PERMISSIONS] }, p)).toBe(false); });
  it('super admins have all permissions', () => { for (const p of [...STAFF_PERMISSIONS, ...SUPER_ONLY]) expect(can({ ...DENIED_ACCESS, superAdmin: true }, p)).toBe(true); });
  it('team and settings have dedicated super-only guards', () => { expect(routePermission('/admin/team')).toBe('staff.manage'); expect(routePermission('/admin/settings')).toBe('security.manage'); });
});
