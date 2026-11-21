import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { descriptionSchema, titleSchema } from './bunny-upload';
import { LESSON_COVER_BUCKET, validLessonCover } from './lesson-cover';

// Temporary narrow contract for explicitly staged, unapplied RPCs. Replace with
// generated types after approved activation; never edit the generated schema.
type StagedRpc = { rpc: (name: 'lms_admin_lesson_cover_info' | 'lms_admin_save_lesson_cover', args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> };
const infoSchema = z.object({ configured: z.boolean(), path: z.string().nullable() });
export const getLessonCoverInfo = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ lessonId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || role.data !== true) throw new Error('Admin access required');
    const result = await (context.supabase as unknown as StagedRpc).rpc('lms_admin_lesson_cover_info', { p_lesson: data.lessonId });
    if (result.error) {
      if (result.error.code === 'PGRST202' || result.error.code === '42883') return { configured: false, path: null, url: null };
      throw new Error('Cover details could not be loaded. Please retry.');
    }
    const info = infoSchema.parse(result.data);
    if (!info.configured || !info.path) return { ...info, url: null };
    if (!validLessonCover(info.path, data.lessonId)) throw new Error('Cover details could not be loaded.');
    const signed = await context.supabase.storage.from(LESSON_COVER_BUCKET).createSignedUrl(info.path, 60);
    if (signed.error) throw new Error('The saved cover could not be opened. Please retry.');
    const publicBase = process.env['VITE_SUPABASE_URL']; const serverBase = process.env['SUPABASE_URL'];
    return { ...info, url: publicBase && serverBase ? signed.data.signedUrl.replace(serverBase, publicBase) : signed.data.signedUrl };
  });

export const saveLessonWithCover = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ lessonId: z.string().uuid(), title: titleSchema, description: descriptionSchema, autoPublish: z.boolean(), coverPath: z.string().max(250), expectedPath: z.string().max(250).nullable() }))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || role.data !== true) throw new Error('Admin access required');
    if (!validLessonCover(data.coverPath, data.lessonId, context.userId)) throw new Error('Choose a picture uploaded for this lesson.');
    const result = await (context.supabase as unknown as StagedRpc).rpc('lms_admin_save_lesson_cover', { p_lesson: data.lessonId, p_title: data.title, p_description: data.description, p_auto_publish: data.autoPublish, p_cover: data.coverPath, p_expected: data.expectedPath });
    if (result.error) throw new Error(result.error.message?.includes('Cover changed') ? 'Another editor changed this cover. Close and reopen the lesson before saving.' : 'The lesson and cover could not be saved. Your changes are still here; retry.');
    return { ok: true };
  });