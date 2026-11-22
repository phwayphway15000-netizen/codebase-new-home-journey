import { createServerFn } from '@tanstack/react-start';
import type { Database } from '@/integrations/supabase/types';

export const getPublicAcademy = createServerFn({ method: 'GET' }).handler(async () => {
  const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('Academy unavailable');
  // Keep the database SDK out of the public function's browser import graph.
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers, redirect: 'manual' });
    } },
  });
  // One shared read, parallel requests, public RLS remains the authority.
  // Lesson upload/provider-only fields never belong in a public payload.
  const [courses, modules, lessons, settings, cms] = await Promise.all([
    db.from('courses').select('id,title,slug,description,category,thumbnail,price_mmk,price_approved,access_days,status,created_at,is_featured').order('created_at').order('id'),
    db.from('modules').select('id,course_id,title,position').order('position'),
    db.from('lessons').select('id,module_id,title,description,position,duration_seconds,status,video_status').order('position'),
    db.from('academy_settings').select('key,value,published'),
    db.from('cms_sections').select('key,title,body,image,position,published').order('position'),
  ]);
  for (const r of [courses, modules, lessons, settings, cms]) if (r.error) throw new Error('Academy data unavailable');
  return { courses: courses.data ?? [], modules: modules.data ?? [], lessons: lessons.data ?? [], settings: settings.data ?? [], cms: cms.data ?? [] };
});