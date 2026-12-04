import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { resolveCourseAccess } from './course-access';

/** The signed-in caller's own access to one course. Returns only a state and an end date; never another account's record. */
export const getMyCourseAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    // Start access granted to this verified email first. The database decides and is idempotent; a failure is retried on the next entry.
    try { const a = await db.rpc('lms_activate_pending_grants'); if (a.error) console.error('pending grant activation failed', a.error.code); } catch { /* retried on next entry */ }
    const r = await db.from('enrollments').select('expires_at,revoked_at').eq('user_id', context.userId).eq('course_id', data.courseId).maybeSingle();
    if (r.error) throw new Error('Course access could not be checked');
    return resolveCourseAccess(r.data);
  });
