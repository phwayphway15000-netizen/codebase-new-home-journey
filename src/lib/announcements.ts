import { z } from 'zod';

export const announcementSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(160),
  content: z.string().trim().min(1).max(5000),
  severity: z.enum(['info', 'important', 'maintenance']),
  status: z.enum(['draft', 'published', 'archived']),
  expires_at: z.string().datetime({ offset: true }).nullable(),
});
export type AnnouncementDraft = z.infer<typeof announcementSchema>;
export type Announcement = AnnouncementDraft & { id: string; published_at: string | null; updated_at: string; created_at: string; read_at?: string | null };
export const announcementPageSchema = z.object({ page: z.number().int().min(0).max(10000), search: z.string().trim().max(160).default('') });
export const ANNOUNCEMENT_PAGE_SIZE = 20;
export function isActiveAnnouncement(a: Announcement, now: number) {
  return a.status === 'published' && a.published_at !== null && (!a.expires_at || Date.parse(a.expires_at) > now);
}
export function latestAnnouncement(rows: Announcement[], now: number) {
  return rows.filter(a => isActiveAnnouncement(a, now)).sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '') || b.id.localeCompare(a.id))[0] ?? null;
}
export function isUnread(a: Announcement) { return !a.read_at || Date.parse(a.read_at) < Date.parse(a.published_at ?? a.created_at); }