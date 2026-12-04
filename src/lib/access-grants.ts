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

/** Customer-facing reply. Contains only the canonical email, course, duration and LMS link — never internal notes or phone. */
export function viberReply(g: { email: string; courseTitle: string; days: number; pending: boolean }): string {
  const email = normalizeEmail(g.email), link = `${LMS_PUBLIC_URL}/auth`;
  return g.pending
    ? [`Hello! Your access to "${g.courseTitle}" is reserved for this email:`, email, '', `1. Open ${link} and create an account with exactly this email.`, '2. Enter the verification code sent to your email.', '3. Sign in — your course will appear automatically.', '', `Access is valid for ${g.days} days from your first sign-in.`].join('\n')
    : [`Hello! Your access to "${g.courseTitle}" is now active.`, '', 'Sign in with this email:', email, link, '', `Access is valid for ${g.days} days from today.`].join('\n');
}
