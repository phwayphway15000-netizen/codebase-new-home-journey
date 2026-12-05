import { paymentReadiness } from './lms-rules';
import { isDemoPayment } from './demo-payment';
import { enrollmentContacts, enrollmentOpen } from './enrollment-contact';

export type StreamingReadiness = { passed: boolean; siteAllowed: boolean; checkedAt: string; lessonCount: number };

export function launchReadiness(
  courses: Parameters<typeof paymentReadiness>[0][],
  settings: Parameters<typeof paymentReadiness>[1],
  streaming?: StreamingReadiness | null,
  now = Date.now(),
) {
  const published = courses.filter(c => c.status === 'published');
  const paymentReady = published.length > 0 && published.every(c => paymentReadiness(c, settings).ready);
  const demo = settings.some(s => s.key === 'payment_instructions' && isDemoPayment(s.value));
  const checked = streaming ? Date.parse(streaming.checkedAt) : NaN;
  const streamingReady = !!streaming && streaming.passed && streaming.siteAllowed && streaming.lessonCount > 0 && checked <= now && checked > now - 6 * 60 * 60 * 1000;
  // Technical configuration never substitutes for client acceptance and real-world checks.
  return { paymentReady, demo, streamingReady, testReady: paymentReady && streamingReady, launchReady: false } as const;
}

/** MVP checklist: students enroll through Page / Viber and staff grant access by email. Manual checks are never reported as done. */
export function mvpReadiness(
  courses: { status: string; title?: string; price_mmk: number | null; price_approved: boolean; access_days: number | null }[],
  settings: { key: string; value: string; published: boolean }[],
  streaming?: StreamingReadiness | null,
  now = Date.now(),
) {
  const contacts = enrollmentContacts(settings);
  const published = courses.filter(c => c.status === 'published');
  const incompleteCourses = published.filter(c => !enrollmentOpen(c)).map(c => c.title ?? 'Course');
  const checked = streaming ? Date.parse(streaming.checkedAt) : NaN;
  const streamingReady = !!streaming && streaming.passed && streaming.siteAllowed && streaming.lessonCount > 0 && checked <= now && checked > now - 6 * 60 * 60 * 1000;
  return { messengerReady: !!contacts.messenger, viberReady: !!contacts.viber, contactsReady: !!contacts.messenger && !!contacts.viber,
    coursesReady: published.length > 0 && incompleteCourses.length === 0, publishedCourses: published.length, incompleteCourses, streamingReady, manualConfirmed: false, launchReady: false } as const;
}
