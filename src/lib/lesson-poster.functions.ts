import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getLessonPoster = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ lessonId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const db = context.supabase;
    const role = await db.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || role.data !== true) throw new Error('Admin access required');
    // RLS-scoped mapping; do not issue playback or refresh/persist provider checks.
    const mapping = await db.from('lesson_bunny_videos').select('encrypted_video,library_id').eq('lesson_id', data.lessonId).maybeSingle();
    if (mapping.error || !mapping.data) return { image: null };
    try {
      const { bunnyConfig, decryptGuid, guidPattern, libraryRequest, safeVideo } = await import('./bunny-video.server');
      const { posterUrl, readPoster } = await import('./lesson-poster.server');
      const config = bunnyConfig();
      if (mapping.data.library_id !== config.library) return { image: null };
      const guid = await decryptGuid(mapping.data.encrypted_video, config.token);
      if (!guidPattern.test(guid)) return { image: null };
      const raw = await libraryRequest(`/${guid}`);
      const video = safeVideo(raw, config.library);
      if (video.guid !== guid || !video.ready) return { image: null };
      const url = posterUrl(raw, guid);
      return { image: url ? await readPoster(url) : null };
    } catch { return { image: null }; }
  });