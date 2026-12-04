import { queryOptions } from '@tanstack/react-query';
import { hasActiveAccess } from './lms-rules';

export type CourseAccess = { state: 'active' | 'expired' | 'revoked' | 'none'; expiresAt: string | null };

/** Decides a caller's access to one course from their own enrollment record. Runs on the server with the server clock. */
export function resolveCourseAccess(row: { expires_at: string; revoked_at: string | null } | null, now = Date.now()): CourseAccess {
  if (!row) return { state: 'none', expiresAt: null };
  if (row.revoked_at !== null) return { state: 'revoked', expiresAt: null };
  return hasActiveAccess(row, now) ? { state: 'active', expiresAt: row.expires_at } : { state: 'expired', expiresAt: row.expires_at };
}

export type CourseAction =
  | { kind: 'learn'; expiresAt: string }
  | { kind: 'checking' }
  | { kind: 'purchase'; signedIn: boolean; ready: boolean; note: 'none' | 'ended' | 'inactive' | 'unconfirmed'; endedAt: string | null };

/** What the public course page offers. Only a server-confirmed active record replaces the purchase path. */
export function courseAction(input: { signedIn: boolean; ready: boolean; access: CourseAccess | undefined; failed: boolean }): CourseAction {
  const purchase = (note: 'none' | 'ended' | 'inactive' | 'unconfirmed', endedAt: string | null = null): CourseAction => ({ kind: 'purchase', signedIn: input.signedIn, ready: input.ready, note, endedAt });
  if (!input.signedIn) return purchase('none');
  if (input.failed) return purchase('unconfirmed');
  if (!input.access) return { kind: 'checking' };
  if (input.access.state === 'active' && input.access.expiresAt) return { kind: 'learn', expiresAt: input.access.expiresAt };
  if (input.access.state === 'expired') return purchase('ended', input.access.expiresAt);
  if (input.access.state === 'revoked') return purchase('inactive');
  return purchase('none');
}

/** Keyed by account and course, never reused from cache: a different account or a changed record always asks the server again. */
export const courseAccessQuery = (userId: string, courseId: string) => queryOptions({
  queryKey: ['course-access', userId, courseId],
  queryFn: async () => (await import('./course-access.functions')).getMyCourseAccess({ data: { courseId } }),
  staleTime: 0, gcTime: 0, refetchOnWindowFocus: 'always', retry: 1,
});
