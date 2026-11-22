import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const setCourseFeatured = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ courseId: z.string().uuid(), featured: z.boolean() }).strict())
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || !role.data) throw new Error('Admin access required');
    const result = await context.supabase.from('courses').update({ is_featured: data.featured })
      .eq('id', data.courseId).select('id,is_featured').single();
    if (result.error || !result.data) throw new Error('Featured selection could not be saved. Try again.');
    return result.data;
  });