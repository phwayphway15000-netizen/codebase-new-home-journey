import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const setLessonCompletion = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ lessonId: z.string().uuid(), completed: z.boolean() }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const result = await context.supabase.rpc('lms_set_lesson_completion', {
      p_lesson: data.lessonId, p_completed: data.completed,
    });
    if (result.error) {
      if (/Active course access required/.test(result.error.message)) throw new Error('Your course access is not active. Your completion was not changed.');
      if (/Sign in again/.test(result.error.message)) throw new Error('Please sign in again to save your completion.');
      throw new Error('Your completion could not be saved. Please try again.');
    }
    const progress = result.data?.[0];
    if (!progress || progress.lesson_id !== data.lessonId || progress.completed !== data.completed) {
      throw new Error('Your completion could not be confirmed. Please try again.');
    }
    return { ...progress, user_id: context.userId, manual_completed: data.completed };
  });