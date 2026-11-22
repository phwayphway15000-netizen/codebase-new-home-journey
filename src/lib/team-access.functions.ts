import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { staffPermissionSchema } from './permissions';

const memberSchema = z.object({ userId: z.string().uuid(), email: z.string().email(), name: z.string(), status: z.enum(['active', 'inactive']), permissions: z.array(staffPermissionSchema), version: z.number().int(), superAdmin: z.boolean() });
const directorySchema = z.object({ members: z.array(memberSchema), total: z.number(), audit: z.array(z.object({ id: z.string(), actor_id: z.string().nullable(), grantee_id: z.string(), action: z.string(), old_grants: z.array(z.string()), new_grants: z.array(z.string()), created_at: z.string() })) });
export const getAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { readAccess } = await import('./permissions.server');
  setResponseHeader('Cache-Control', 'private, no-store');
  return readAccess(context.supabase, context.userId);
});
export const getTeam = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ page: z.number().int().min(0).max(10000), search: z.string().trim().max(100) }).strict()).handler(async ({ data, context }) => {
    const { requirePermission } = await import('./permissions.server'); await requirePermission(context.supabase, context.userId, 'staff.manage');
    const { data: result, error } = await (context.supabase as unknown as import('./permissions.server').PermissionDb).rpc('lms_team_directory', { p_page: data.page, p_search: data.search });
    if (error) throw new Error('Team access could not be loaded.'); return directorySchema.parse(result);
  });
export const findTeamAccount = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ email: z.string().trim().email().max(254) }).strict()).handler(async ({ data, context }) => {
    const { requirePermission } = await import('./permissions.server'); await requirePermission(context.supabase, context.userId, 'staff.manage');
    const r = await (context.supabase as unknown as import('./permissions.server').PermissionDb).rpc('lms_team_find_account', { p_email: data.email.toLowerCase() });
    if (r.error) throw new Error('Verified account lookup failed.');
    return z.object({ userId: z.string().uuid(), email: z.string().email(), name: z.string(), alreadyStaff: z.boolean(), superAdmin: z.boolean() }).nullable().parse(r.data);
  });
export const saveTeamAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), permissions: z.array(staffPermissionSchema).max(12), status: z.enum(['active', 'inactive']), expectedVersion: z.number().int().nonnegative() }).strict()).handler(async ({ data, context }) => {
    const { requirePermission } = await import('./permissions.server'); await requirePermission(context.supabase, context.userId, 'staff.manage');
    const r = await (context.supabase as unknown as import('./permissions.server').PermissionDb).rpc('lms_team_save', { p_user: data.userId, p_permissions: [...new Set(data.permissions)].sort(), p_active: data.status === 'active', p_expected_version: data.expectedVersion });
    if (r.error) throw new Error(r.error.code === '40001' ? 'Permissions changed in another window. Reload before saving.' : 'Team access was not saved.');
    return { ok: true };
  });
