import type { Session } from '@supabase/supabase-js';

// UI-only session identifiers, never authentication tokens or email addresses.
export type LoginCandidate = { userId: string; sessionId: string };
let intentUntil = 0;
let candidate: LoginCandidate | null = null;
export function beginAnnouncementLogin() { intentUntil = Date.now() + 120000; }
export function cancelAnnouncementLogin() { intentUntil = 0; }
export function sessionIdentity(session: Session | null): LoginCandidate | null {
  if (!session) return null;
  try {
    const part = session.access_token.split('.')[1];
    if (!part) return null;
    const claims: unknown = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    if (!claims || typeof claims !== 'object' || !('session_id' in claims) || typeof claims.session_id !== 'string') return null;
    return { userId: session.user.id, sessionId: claims.session_id };
  } catch { return null; }
}
export function loginEventCandidate(event: string, identity: LoginCandidate | null, explicit: boolean): LoginCandidate | null {
  return event === 'SIGNED_IN' && explicit ? identity : null;
}
export function observeAnnouncementAuth(event: string, session: Session | null) {
  if (event === 'SIGNED_OUT' || event === 'PASSWORD_RECOVERY') { candidate = null; intentUntil = 0; return; }
  const next = loginEventCandidate(event, sessionIdentity(session), intentUntil > Date.now());
  if (!next) return;
  intentUntil = 0;
  candidate = next;
  // Broadcast only non-secret identity/session IDs to same-origin tabs.
  try { localStorage.setItem('academy-announcement-login-event', JSON.stringify(next)); } catch { /* storage unavailable: fail closed when claiming */ }
  window.dispatchEvent(new Event('academy-announcement-login'));
}
export function pendingAnnouncementLogin(userId: string) { return candidate?.userId === userId ? candidate : null; }
export function receiveAnnouncementLogin(raw: string | null) {
  try {
    const value: unknown = JSON.parse(raw ?? 'null');
    if (value && typeof value === 'object' && 'userId' in value && 'sessionId' in value && typeof value.userId === 'string' && typeof value.sessionId === 'string') candidate = { userId: value.userId, sessionId: value.sessionId };
  } catch { /* ignore malformed cross-tab events */ }
}
export async function claimAnnouncementLogin(login: LoginCandidate, onClaim?: () => void, isActive: () => boolean = () => true): Promise<boolean> {
  // Web Locks serializes simultaneous tabs. Without it, do not risk duplicate popups.
  if (!navigator.locks) return false;
  return navigator.locks.request('academy-announcement-popup', () => {
    try {
      if (!isActive()) return false;
      const key = `academy-announcement-session:${login.userId}`;
      if (localStorage.getItem(key) === login.sessionId) return false;
      localStorage.setItem(key, login.sessionId);
      onClaim?.();
      return true;
    } catch { return false; }
  });
}