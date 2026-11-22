import { setResponseHeader, setResponseStatus } from '@tanstack/react-start/server';
import { accessSchema, DENIED_ACCESS, STAFF_PERMISSIONS, type Access, type Permission } from './permissions';
// Narrow staged RPC contract; never edit generated Cloud types for an unapplied migration.
export type PermissionDb = { rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> };
const missing = (e: { code?: string } | null) => e?.code === 'PGRST202' || e?.code === '42883';
export function forbidden(): never { setResponseStatus(403); throw new Error('Permission denied'); }
export async function requirePermission(db: unknown, userId: string, permission: Permission): Promise<void> {
  setResponseHeader('Cache-Control', 'private, no-store');
  const client = db as PermissionDb;
  const r = await client.rpc('lms_has_permission', { p_permission: permission });
  if (!r.error && r.data === true) return;
  // Explicit pre-cutover compatibility only when the NEW RPC does not exist. Never fallback on false, network error, or after activation.
  if (missing(r.error) && permission !== 'staff.manage' && permission !== 'roles.super_admin') {
    const old = await client.rpc('has_role', { _user_id: userId, _role: 'admin' });
    if (!old.error && old.data === true) return;
  }
  forbidden();
}
export async function readAccess(db: unknown, userId: string): Promise<Access> {
  const client = db as PermissionDb;
  const r = await client.rpc('lms_access_snapshot');
  if (!r.error) { const parsed=accessSchema.safeParse(r.data); if(!parsed.success)forbidden(); return parsed.data; }
  if (!missing(r.error)) forbidden();
  const old = await client.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (old.error) forbidden();
  return { ...DENIED_ACCESS, legacyAdmin: old.data === true, permissions: old.data === true ? [...STAFF_PERMISSIONS] : [] };
}
