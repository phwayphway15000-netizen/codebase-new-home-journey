import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { GRANT_HISTORY_PAGE_SIZE, grantEditSchema, grantHistorySchema, grantInputSchema, grantOutcomeSchema, type GrantOutcome } from './access-grants';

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

// Read-only reconciliation list of every grant, newest first. Row rules in the database independently restrict it to permitted staff.
export const listGrantHistory = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(grantHistorySchema).handler(async ({ data, context }) => {
  await guard(context.supabase, context.userId);
  const db = context.supabase; const from = data.page * GRANT_HISTORY_PAGE_SIZE;
  let q = db.from('access_grants').select('id,email,course_id,grant_type,payment_note,phone,status,granted_by,created_at,updated_at,updated_by,resolved_at,resolved_by', { count: 'exact' });
  if (data.status !== 'all') q = q.eq('status', data.status);
  if (data.type !== 'all') q = q.eq('grant_type', data.type);
  if (data.search) q = q.or(`email.ilike.*${data.search}*,payment_note.ilike.*${data.search}*,phone.ilike.*${data.search}*`);
  const rows = await q.order('created_at', { ascending: false }).order('id').range(from, from + GRANT_HISTORY_PAGE_SIZE - 1);
  if (rows.error) throw new Error('Grant history could not be loaded.');
  const list = rows.data ?? [];
  const people = [...new Set(list.flatMap(g => [g.granted_by, g.resolved_by]).filter((v): v is string => !!v))];
  const courseIds = [...new Set(list.map(g => g.course_id))];
  const [profiles, courses] = await Promise.all([
    people.length ? db.from('profiles').select('id,display_name,email').in('id', people) : Promise.resolve({ data: [], error: null }),
    courseIds.length ? db.from('courses').select('id,title').in('id', courseIds) : Promise.resolve({ data: [], error: null }),
  ]);
  const name = (id: string | null) => { if (!id) return ''; const p = (profiles.data ?? []).find(x => x.id === id); return p ? p.display_name || p.email : 'Staff'; };
  const title = (id: string) => (courses.data ?? []).find(c => c.id === id)?.title ?? 'Course';
  return {
    total: rows.count ?? list.length, page: data.page, pageSize: GRANT_HISTORY_PAGE_SIZE,
    rows: list.map(g => ({ id: g.id, email: g.email, course: title(g.course_id), type: g.grant_type, note: g.payment_note, phone: g.phone ?? '', status: g.status, grantedBy: name(g.granted_by), createdAt: g.created_at, resolvedAt: g.resolved_at, resolvedBy: name(g.resolved_by), editedAt: g.updated_by ? g.updated_at : null })),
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
