import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { announcementPageSchema, announcementSchema, ANNOUNCEMENT_PAGE_SIZE } from './announcements';

export const getAnnouncements = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ page: z.number().int().min(0).max(10000) }))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.rpc('lms_announcement_feed', { p_page: data.page });
    if (r.error) throw new Error('Notifications could not be loaded. Please try again.');
    return r.data;
  });

export const getAdminAnnouncements = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(announcementPageSchema).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || !role.data) throw new Error('Administrator access required.');
    let q = context.supabase.from('announcements').select('*', { count: 'exact' }).order('updated_at', { ascending: false }).order('id', { ascending: false });
    if (data.search) q = q.ilike('title', `%${data.search.replace(/[\\%_]/g, '\\$&')}%`);
    const r = await q.range(data.page * ANNOUNCEMENT_PAGE_SIZE, (data.page + 1) * ANNOUNCEMENT_PAGE_SIZE - 1);
    if (r.error) throw new Error('Announcements could not be loaded. Please try again.');
    return { rows: r.data ?? [], total: r.count ?? 0 };
  });

export const saveAnnouncement = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(announcementSchema).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || !role.data) throw new Error('Administrator access required.');
    if (data.status === 'published' && data.expires_at && Date.parse(data.expires_at) <= Date.now()) throw new Error('Choose an expiry in the future.');
    const { id, ...values } = data;
    const r = id ? await context.supabase.from('announcements').update(values).eq('id', id).select().single()
      : await context.supabase.from('announcements').insert(values).select().single();
    if (r.error) throw new Error('The announcement was not saved. Please try again.');
    return r.data;
  });

export const readAnnouncement = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
    // Caller identity only; there is no browser-supplied user ID.
    const r = await context.supabase.from('announcement_receipts').upsert({ user_id: context.userId, announcement_id: data.id }, { onConflict: 'user_id,announcement_id' });
    if (r.error) throw new Error('Read status was not saved. Please try again.');
    return { ok: true };
  });