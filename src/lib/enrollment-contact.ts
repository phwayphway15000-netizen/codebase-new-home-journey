// Page / Viber enrollment contacts. Values are owner-entered settings; nothing is shown until a valid value is published.
export const CONTACT_SETTING_KEYS = ['contact_messenger_url', 'contact_viber', 'enroll_guidance'] as const;
type Setting = { key: string; value: string; published: boolean };

/** Only Facebook Page / Messenger links over HTTPS are accepted. */
export function messengerUrl(value: string | undefined): string | null {
  try { const u = new URL((value ?? '').trim()); return u.protocol === 'https:' && /^(m\.me|(www\.|m\.)?facebook\.com|(www\.)?messenger\.com)$/.test(u.hostname) ? u.toString() : null; } catch { return null; }
}
/** Phone numbers: optional +, 7 to 15 digits. Spaces, dashes, dots and brackets are ignored. */
export function normalizePhone(value: string | undefined): string | null {
  const v = (value ?? '').replace(/[\s().-]/g, '');
  return /^\+?[0-9]{7,15}$/.test(v) ? v : null;
}
export function phoneError(value: string): string | null {
  if (!value.trim()) return 'Enter your Viber or phone number.';
  return normalizePhone(value) ? null : 'Enter a valid phone number, for example 09 123 456 789.';
}
/** Viber opens a chat by international number; a local 09… number is treated as Myanmar (+95). */
export function viberContact(value: string | undefined): { href: string; label: string } | null {
  const phone = normalizePhone(value); if (!phone) return null;
  const intl = phone.startsWith('+') ? phone : phone.startsWith('09') ? `+95${phone.slice(1)}` : `+${phone}`;
  return { href: `viber://chat?number=${encodeURIComponent(intl)}`, label: phone };
}
export function enrollmentContacts(settings: Setting[]) {
  const get = (k: string) => settings.find(s => s.key === k && s.published)?.value;
  return { messenger: messengerUrl(get('contact_messenger_url')), viber: viberContact(get('contact_viber')), guidance: get('enroll_guidance')?.trim() || null, supportEmail: get('support_email')?.trim() || 'cc@myanants.com' };
}
export function contactSettingError(key: string, value: string): string | null {
  if (!value.trim()) return null;
  if (key === 'contact_messenger_url' && !messengerUrl(value)) return 'Enter the Page link, for example https://m.me/yourpage';
  if (key === 'contact_viber' && !normalizePhone(value)) return 'Enter the Viber phone number, for example 09 123 456 789';
  return null;
}
/** Client-supplied wording for students without a course. Editorial content: change only on the client's instruction. */
export const DEFAULT_ENROLL_GUIDANCE = 'သင်တန်းအပ်ပြီးသားဆိုရင် အပ်တုန်းက ပေးခဲ့တဲ့ အီးမေးလ်နဲ့ ဝင်ထားလား စစ်ပါ။ သင်တန်းမပေါ်သေးရင် Messenger ဒါမှမဟုတ် Viber ကနေ ဆက်သွယ်ပါ။';
export function enrollmentOpen(course: { price_mmk: number | null; price_approved: boolean; access_days: number | null }) { return course.price_mmk !== null && course.price_approved && !!course.access_days && course.access_days > 0; }
export function priceLine(course: { price_mmk: number | null; price_approved: boolean; access_days: number | null }): string | null {
  return enrollmentOpen(course) ? `${course.price_mmk!.toLocaleString('en')} MMK · ${course.access_days} days access` : null;
}
