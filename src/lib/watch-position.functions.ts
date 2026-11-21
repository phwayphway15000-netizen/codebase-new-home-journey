import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Separate contract: callers cannot send an automatic completion value or an identity.
export const saveWatchPosition = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ lessonId: z.string().uuid(), position: z.number().int().min(0) }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const lesson = await context.supabase.from('lessons').select('id,status,video_status,duration_seconds').eq('id', data.lessonId).single();
    if (lesson.error || !lesson.data || lesson.data.status !== 'published' || lesson.data.video_status !== 'ready' || data.position > lesson.data.duration_seconds) {
      throw new Error('This lesson is not available for saving progress.');
    }
    // Existing caller-owned RPC independently checks current enrollment and published content.
    // false never auto-completes NULL rows; Phase 1 trigger preserves either manual choice.
    const saved = await context.supabase.rpc('lms_save_progress_v2', {
      p_lesson: data.lessonId, p_position: data.position, p_completed: false,
    });
    if (saved.error) {
      if (/Active course access required|Sign in again/.test(saved.error.message)) throw new Error('Sign in with active course access to save your position.');
      throw new Error('Your position could not be saved. Please try again.');
    }
    const row = await context.supabase.from('lesson_progress').select('*').eq('user_id', context.userId).eq('lesson_id', data.lessonId).single();
    if (row.error || !row.data) throw new Error('Your saved position could not be confirmed. Please try again.');
    return row.data;
  });
// Phase 3: forward watched segment; the database re-validates timing, access and coverage.
export const recordWatchSegment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ lessonId: z.string().uuid(), from: z.number().min(0).max(86400), to: z.number().min(0).max(86400), ended: z.boolean() }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const r = await context.supabase.rpc('lms_record_watch_segment', { p_lesson: data.lessonId, p_from: data.from, p_to: data.to, p_ended: data.ended });
    if (r.error || !r.data?.[0]) throw new Error('Watch progress could not be saved.');
    const row = r.data[0];
    return { lessonId: data.lessonId, watchedSeconds: row.watched_seconds, completed: row.completed };
  });
