import { supabase } from '@/integrations/supabase/client';
import { COVER_BUCKET, coverObjectPath, coverPathFromUrl } from './course-cover';

const base = () => import.meta.env['VITE_SUPABASE_URL'] as string;

export type CoverUpload = { promise: Promise<{ url: string; path: string }>; cancel: () => void };

/** Uploads with real progress; storage rules allow only admins to write here. */
export function uploadCover(file: File, onProgress: (pct: number) => void): CoverUpload {
  const xhr = new XMLHttpRequest();
  let cancelled = false;
  const path = coverObjectPath(file.type);
  const promise = (async () => {
    const { data } = await supabase.auth.getSession();
    if (cancelled) throw new DOMException('Upload cancelled', 'AbortError');
    const token = data.session?.access_token;
    if (!token) throw new Error('Sign in again to upload a picture.');
    await new Promise<void>((resolve, reject) => {
      xhr.open('POST', `${base()}/storage/v1/object/${COVER_BUCKET}/${path}`);
      xhr.timeout = 120000;
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('apikey', import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.setRequestHeader('cache-control', '31536000');
      xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
      xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(xhr.status === 403 || xhr.status === 401 || xhr.status === 400 ? 'Only admins can upload course pictures. Sign in again and retry.' : 'The picture could not be uploaded. Please try again.'));
      xhr.onerror = () => reject(new Error('The upload stopped because of a connection problem. Please try again.'));
      xhr.ontimeout = () => reject(new Error('The upload took too long. Check your connection and try again.'));
      xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
      xhr.send(file);
    });
    const url = supabase.storage.from(COVER_BUCKET).getPublicUrl(path).data.publicUrl;
    return { url, path };
  })();
  return { promise, cancel: () => { cancelled = true; xhr.abort(); } };
}

/** Best-effort removal of covers this app uploaded; other links are ignored. */
export async function removeCovers(urls: string[]): Promise<void> {
  const paths = urls.map(u => coverPathFromUrl(u, base())).filter((p): p is string => !!p);
  if (paths.length) await supabase.storage.from(COVER_BUCKET).remove(paths).catch(() => undefined);
}

export function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { reject(new Error('This file could not be opened as a picture.')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}
