import { supabase } from '@/integrations/supabase/client';
import { coverFileProblem } from './course-cover';
import { LESSON_COVER_BUCKET, lessonCoverPath } from './lesson-cover';
export function uploadLessonCover(file: File, lessonId: string, onProgress: (pct: number) => void) {
  const xhr = new XMLHttpRequest(); let cancelled = false;
  const promise = (async () => {
    const problem = coverFileProblem(file); if (problem) throw new Error(problem);
    const { data } = await supabase.auth.getSession();
    if (cancelled) throw new DOMException('Upload cancelled', 'AbortError');
    const session = data.session;
    if (!session) throw new Error('Sign in again with your admin account.');
    const path = lessonCoverPath(lessonId, session.user.id, file.type);
    await new Promise<void>((resolve, reject) => {
      xhr.open('POST', `${import.meta.env['VITE_SUPABASE_URL']}/storage/v1/object/${LESSON_COVER_BUCKET}/${path}`);
      xhr.timeout = 120000;
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.setRequestHeader('apikey', import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string);
      xhr.setRequestHeader('Content-Type', file.type); xhr.setRequestHeader('x-upsert', 'false'); xhr.setRequestHeader('cache-control', 'no-store');
      xhr.upload.onprogress = e => { if (e.lengthComputable && !cancelled) onProgress(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('The cover could not be uploaded. Check your admin access and try again.'));
      xhr.onerror = xhr.ontimeout = () => reject(new Error('The upload stopped. Check your connection and try again.'));
      xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
      xhr.send(file);
    });
    if (cancelled) throw new DOMException('Upload cancelled', 'AbortError');
    return { path };
  })();
  // No deletes: even uncertain uploads might have been saved in another editor.
  return { promise, cancel: () => { cancelled = true; xhr.abort(); } };
}