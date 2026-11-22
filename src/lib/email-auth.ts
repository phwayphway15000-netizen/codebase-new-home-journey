// Pure validation and copy helpers for email/password sign-in.
export const PASSWORD_MIN = 10;
export const RESEND_COOLDOWN_SECONDS = 60;

export function normalizeEmail(value: string): string { return value.trim().toLowerCase(); }

export function emailError(value: string): string | null {
  const v = normalizeEmail(value);
  if (!v) return 'သင့်အီးမေးလ်ကို ထည့်ပေးပါ။';
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'အီးမေးလ်လိပ်စာကို မှန်အောင် ပြန်ထည့်ပါ။';
  return null;
}

export function passwordError(value: string): string | null {
  if (value.length < PASSWORD_MIN) return `စကားဝှက်ကို အနည်းဆုံး ${PASSWORD_MIN} လုံး ထည့်ပါ။`;
  if (value.length > 72) return 'စကားဝှက်ကို 72 လုံးအတွင်း ထည့်ပါ။';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'စကားဝှက်မှာ အင်္ဂလိပ်စာလုံးနဲ့ နံပါတ် ထည့်ပါ။';
  return null;
}

export function confirmError(password: string, confirm: string): string | null {
  return password === confirm ? null : 'စကားဝှက်နှစ်ခု မတူပါ။ တူအောင် ပြန်ထည့်ပါ။';
}

/** Hosted OTP length is configurable from 6 to 8 digits. */
export function otpError(value: string): string | null {
  return /^\d{6,8}$/.test(value.trim()) ? null : 'အီးမေးလ်ထဲက ကုဒ် 6–8 လုံးကို ထည့်ပါ။';
}

type AuthErr = { code?: string | undefined; message?: string | undefined; status?: number | undefined } | null | undefined;

/** Maps provider errors to neutral copy that does not reveal whether an account exists. */
export function friendlyAuthError(error: AuthErr, action: 'signin' | 'signup' | 'verify' | 'resend' | 'reset' | 'update'): string {
  const code = error?.code ?? '';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error?.status === 429) return 'ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ။ တစ်မိနစ်အတွင်း အကြိမ်များနေပါပြီ။';
  if (code === 'email_provider_disabled' || code === 'signup_disabled') return 'အခု ဝင်မရသေးပါ။ အကူအညီအတွက် ကျောင်းကို ဆက်သွယ်ပါ။';
  if (code === 'user_already_exists' || code === 'email_exists') return 'ဒီအီးမေးလ်နဲ့ အကောင့်ရှိနိုင်ပါတယ်။ Sign in သို့မဟုတ် Forgot password ကို သုံးပါ။';
  if (/network|fetch|connection/i.test(error?.message ?? '')) return 'အင်တာနက်စစ်ပြီး ပြန်ကြိုးစားပါ။';
  if (action === 'signin') return code === 'email_not_confirmed' ? 'အီးမေးလ်ထဲက ကုဒ်နဲ့ အရင်အတည်ပြုပါ။ ကုဒ်အသစ် ပြန်တောင်းနိုင်ပါတယ်။' : 'အီးမေးလ် သို့မဟုတ် စကားဝှက် မမှန်ပါ။ ပြန်စမ်းပါ၊ သို့မဟုတ် Forgot password ကိုနှိပ်ပါ။';
  if (action === 'verify') return code === 'otp_expired' ? 'ကုဒ်မမှန်ပါ သို့မဟုတ် သက်တမ်းကုန်ပါပြီ။ ကုဒ်အသစ် ပြန်တောင်းပါ။' : 'နောက်ဆုံးအီးမေးလ်ထဲက ကုဒ်ကို သုံးပါ။ မရရင် ကုဒ်အသစ် ပြန်တောင်းပါ။';
  if (action === 'update') return code === 'same_password' ? 'အရင်စကားဝှက်နဲ့ မတူတဲ့ စကားဝှက်အသစ်ကို ထည့်ပါ။' : code === 'weak_password' ? 'စကားဝှက်ကို ပိုရှည်အောင်ထားပြီး စာလုံးနဲ့ နံပါတ်ထည့်ပါ။' : 'လင့်ခ် သက်တမ်းကုန်နိုင်ပါတယ်။ Forgot password မှာ အသစ်ပြန်တောင်းပါ။';
  if (code === 'weak_password') return 'စကားဝှက်ကို ပိုရှည်အောင်ထားပြီး စာလုံးနဲ့ နံပါတ်ထည့်ပါ။';
  return 'အခု မရသေးပါ။ အင်တာနက်စစ်ပြီး ပြန်ကြိုးစားပါ။';
}

/** Recovery links return errors in the URL hash or query (e.g. otp_expired). */
export function recoveryLinkError(href: string): string | null {
  try {
    const url = new URL(href);
    const params = new URLSearchParams(url.hash.replace(/^#/, ''));
    const code = params.get('error_code') ?? url.searchParams.get('error_code');
    const err = params.get('error') ?? url.searchParams.get('error');
    if (!code && !err) return null;
    return code === 'otp_expired' ? 'ဒီလင့်ခ် သက်တမ်းကုန်ပါပြီ။ လင့်ခ်အသစ် ပြန်တောင်းပါ။' : 'ဒီလင့်ခ်ကို သုံးမရပါ။ လင့်ခ်အသစ် ပြန်တောင်းပါ။';
  } catch { return null; }
}
