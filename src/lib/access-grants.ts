import { z } from 'zod';

// Public address students are sent to in Viber replies. Editorial value: change here when the primary domain changes.
export const LMS_PUBLIC_URL = 'https://lms.aitoolsbydavid.space';
export const GRANT_TYPES = [{ value: 'paid', label: 'Paid (Page/Viber)' }, { value: 'free', label: 'Free / Gift / Test' }] as const;
export type GrantType = (typeof GRANT_TYPES)[number]['value'];
export const grantTypeLabel = (t: string) => GRANT_TYPES.find(g => g.value === t)?.label ?? t;
export const normalizeEmail = (v: string) => v.trim().toLowerCase();
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^[0-9+() -]{5,30}$/;

const details = { email: z.string().max(300).transform(normalizeEmail).pipe(z.string().max(254).regex(EMAIL, 'Enter a valid email address.')), type: z.enum(['paid', 'free']), note: z.string().trim().max(500, 'Keep the note under 500 characters.'), phone: z.string().trim().max(30).refine(v => v === '' || PHONE.test(v), 'Use digits, spaces, + ( ) - only.') };
const paidNeedsNote = (v: { type: string; note: string }, ctx: z.RefinementCtx) => { if (v.type === 'paid' && !v.note) ctx.addIssue({ code: 'custom', path: ['note'], message: 'Add a payment note for paid access (amount, method, reference).' }); };
export const grantInputSchema = z.object({ ...details, courseId: z.string().uuid() }).superRefine(paidNeedsNote);
export const grantEditSchema = z.object({ ...details, id: z.string().uuid() }).superRefine(paidNeedsNote);

export const grantOutcomeSchema = z.object({
  outcome: z.enum(['granted', 'pending', 'conflict', 'pending_exists', 'course_unavailable', 'updated', 'not_pending', 'cancelled']),
  grantId: z.string().uuid().optional(), email: z.string().optional(), days: z.number().int().positive().optional(), expiresAt: z.string().optional(),
  active: z.boolean().optional(), revoked: z.boolean().optional(), accountExists: z.boolean().optional(),
});
export type GrantOutcome = z.infer<typeof grantOutcomeSchema>;

const day = (v?: string) => (v ? new Date(v).toLocaleDateString() : '');
/** Staff-facing explanation of a result that changed nothing. Returns null when the action succeeded. */
export function grantProblem(r: GrantOutcome): string | null {
  switch (r.outcome) {
    case 'conflict': return r.expiresAt === undefined
      ? 'That email already has an access record for this course. Nothing was changed.'
      : `This student already has an access record for this course (${r.active ? `active until ${day(r.expiresAt)}` : r.revoked ? 'revoked' : `ended ${day(r.expiresAt)}`}). Nothing was changed. To extend or restore it, open the student in Students & access.`;
    case 'pending_exists': return 'A pending grant already exists for this email and course. Edit or cancel it in Pending grants instead.';
    case 'course_unavailable': return 'This course is not published or has no access duration set. Nothing was changed.';
    case 'not_pending': return 'This grant is no longer pending, so it cannot be changed. The list has been refreshed.';
    default: return null;
  }
}

/** Customer-facing reply. Contains only the canonical email, course, duration and LMS link — never internal notes or phone.
 * For a pending grant, accountExists true means a verified account already uses the email (sign in only); false means none does (sign up); unknown gives both paths. */
export function viberReply(g: { email: string; courseTitle: string; days: number; pending: boolean; accountExists?: boolean }): string {
  const email = normalizeEmail(g.email), link = `${LMS_PUBLIC_URL}/auth`;
  if (!g.pending) return [`Hello! Your access to "${g.courseTitle}" is now active.`, '', 'Sign in with this email:', email, link, '', `Access is valid for ${g.days} days from today.`].join('\n');
  const head = [`Hello! Your access to "${g.courseTitle}" is reserved for this email:`, email, ''], tail = ['', `Access is valid for ${g.days} days from your first sign-in.`];
  if (g.accountExists === true) return [...head, `Sign in at ${link} with this email — your course will appear automatically.`, ...tail].join('\n');
  if (g.accountExists === false) return [...head, `1. Open ${link} and create an account with exactly this email.`, '2. Enter the verification code sent to your email.', '3. Sign in — your course will appear automatically.', ...tail].join('\n');
  return [...head, `Already have an account with this email? Sign in at ${link} and your course will appear automatically.`, '', 'New here?', `1. Open ${link} and create an account with exactly this email.`, '2. Enter the verification code sent to your email.', '3. Sign in — your course will appear automatically.', ...tail].join('\n');
}

export const GRANT_HISTORY_PAGE_SIZE = 25;
export const GRANT_STATUSES = [{ value: 'activated', label: 'Activated' }, { value: 'pending', label: 'Pending' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'conflict', label: 'Not applied' }] as const;
export const grantStatusLabel = (s: string) => GRANT_STATUSES.find(g => g.value === s)?.label ?? s;
/** Search text reduced to characters that are safe inside a filter expression. */
export const cleanGrantSearch = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9@._+ -]/g, '').slice(0, 100);
export const grantHistorySchema = z.object({ page: z.number().int().min(0).max(10000), search: z.string().max(200).transform(cleanGrantSearch), status: z.enum(['all', 'activated', 'pending', 'cancelled', 'conflict']), type: z.enum(['all', 'paid', 'free']) });
