import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { grantEditSchema, grantInputSchema, grantOutcomeSchema, type GrantOutcome } from './access-grants';

type RpcResult = { data: unknown; error: { code?: string; message?: string } | null };
// The database functions re-check the permission and record the actor from the session; nothing here is trusted as authorization.
async function outcome(r: RpcResult): Promise<GrantOutcome> {
  if (r.error) {
    if (r.error.code === '42501') (await import('./permissions.server')).forbidden();
    if (r.error.code === '22023' && r.error.message) throw new Error(r.error.message);
    throw new Error('Access could not be saved. Nothing was changed. Please try again.');
  }
  const parsed = grantOutcomeSchema.safeParse(r.data);
  if (!parsed.success) throw new Error('Access could not be saved. Nothing was changed. Please try again.');
  // Internal ids of the matched account are not needed by the screen.
  const { outcome: o, grantId, email, days, expiresAt, active, revoked, accountExists } = parsed.data;
  return { outcome: o, ...(grantId ? { grantId } : {}), ...(email ? { email } : {}), ...(days ? { days } : {}), ...(expiresAt ? { expiresAt } : {}), ...(active === undefined ? {} : { active }), ...(revoked === undefined ? {} : { revoked }), ...(accountExists === undefined ? {} : { accountExists }) };
}
const guard = async (db: unknown, userId: string) => (await import('./permissions.server')).requirePermission(db, userId, 'enrollments.manage');

export const listAccessGrants = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await guard(context.supabase, context.userId);
  const db = context.supabase;
  const [grants, courses] = await Promise.all([
    db.from('access_grants').select('id,email,course_id,grant_type,payment_note,phone,status,granted_by,created_at').in('status', ['pending', 'conflict']).order('created_at', { ascending: false }).limit(200),
    db.from('courses').select('id,title,access_days').eq('status', 'published').order('created_at').order('id'),
  ]);
  if (grants.error || courses.error) throw new Error('Grants could not be loaded.');
  const ids = [...new Set((grants.data ?? []).map(g => g.granted_by))];
  const people = ids.length ? await db.from('profiles').select('id,display_name,email').in('id', ids) : { data: [], error: null };
  const name = (id: string) => { const p = (people.data ?? []).find(x => x.id === id); return p ? p.display_name || p.email : 'Staff'; };
  return {
    grants: (grants.data ?? []).map(g => ({ id: g.id, email: g.email, courseId: g.course_id, type: g.grant_type, note: g.payment_note, phone: g.phone ?? '', status: g.status, grantedBy: name(g.granted_by), createdAt: g.created_at })),
    courses: (courses.data ?? []).filter(c => (c.access_days ?? 0) > 0).map(c => ({ id: c.id, title: c.title, days: c.access_days as number })),
  };
});

export const grantAccessByEmail = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(grantInputSchema).handler(async ({ data, context }) => {
  await guard(context.supabase, context.userId);
  return outcome(await context.supabase.rpc('lms_grant_access_by_email', { p_email: data.email, p_course: data.courseId, p_type: data.type, p_note: data.note, p_phone: data.phone }));
});

export const updatePendingGrant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(grantEditSchema).handler(async ({ data, context }) => {
  await guard(context.supabase, context.userId);
  return outcome(await context.supabase.rpc('lms_update_pending_grant', { p_id: data.id, p_email: data.email, p_type: data.type, p_note: data.note, p_phone: data.phone }));
});

export const cancelPendingGrant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  await guard(context.supabase, context.userId);
  return outcome(await context.supabase.rpc('lms_cancel_pending_grant', { p_id: data.id }));
});
