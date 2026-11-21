import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { LESSON_COVER_BUCKET, validLessonCover } from './lesson-cover';

export const STUDENT_COVER_SECONDS = 120;
export type StudentCover = { lessonId: string; url: string };
type Signer = { from: (b: string) => { createSignedUrl: (p: string, s: number) => PromiseLike<{ data: { signedUrl: string } | null; error: unknown }> } };

/** Signs only paths for lessons the caller's own RPC confirmed; never returns paths. */
export async function signEntitledCovers(ids: string[], rows: { lesson_id: string; cover_path: string | null }[], storage: Signer, rewrite: (u: string) => string = u => u): Promise<StudentCover[]> {
  const allowed = new Set(ids); const out: StudentCover[] = [];
  for (const r of rows) {
    if (!allowed.has(r.lesson_id) || !r.cover_path || !validLessonCover(r.cover_path, r.lesson_id)) continue;
    const s = await storage.from(LESSON_COVER_BUCKET).createSignedUrl(r.cover_path, STUDENT_COVER_SECONDS);
    if (!s.error && s.data) out.push({ lessonId: r.lesson_id, url: rewrite(s.data.signedUrl) });
  }
  return out;
}

export const getStudentLessonCovers = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ courseId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const ent = await context.supabase.rpc('lms_student_cover_lessons', { p_course: data.courseId });
    if (ent.error) throw new Error('Lesson pictures could not be loaded.');
    const ids = ((ent.data ?? []) as unknown[]).filter((v): v is string => typeof v === 'string');
    if (!ids.length) return { covers: [] as StudentCover[] };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const rows = await supabaseAdmin.from('lesson_cover_paths').select('lesson_id,cover_path').in('lesson_id', ids);
    if (rows.error) throw new Error('Lesson pictures could not be loaded.');
    const pub = process.env['VITE_SUPABASE_URL']; const srv = process.env['SUPABASE_URL'];
    return { covers: await signEntitledCovers(ids, rows.data ?? [], supabaseAdmin.storage as unknown as Signer, u => pub && srv ? u.replace(srv, pub) : u) };
  });
