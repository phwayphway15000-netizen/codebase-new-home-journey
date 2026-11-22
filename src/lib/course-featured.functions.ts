import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const setCourseFeatured = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ courseId: z.string().uuid(), featured: z.boolean() }).strict())
  .handler(async ({ data, context }) => {
    await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'courses.manage');
    const result = await context.supabase.from('courses').update({ is_featured: data.featured })
      .eq('id', data.courseId).select('id,is_featured').single();
    if (result.error || !result.data) throw new Error('Featured selection could not be saved. Try again.');
    return result.data;
  });