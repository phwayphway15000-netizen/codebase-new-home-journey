// Pure validation and copy helpers for email/password sign-in.
export const PASSWORD_MIN = 10;
export const RESEND_COOLDOWN_SECONDS = 60;

export function normalizeEmail(value: string): string { return value.trim().toLowerCase(); }

export function emailError(value: string): string | null {
  const v = normalizeEmail(value);
  if (!v) return 'Enter your email address.';
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.';
  return null;
}

export function passwordError(value: string): string | null {
  if (value.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (value.length > 72) return 'Use 72 characters or fewer.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Include at least one letter and one number.';
  return null;
}

export function confirmError(password: string, confirm: string): string | null {
  return password === confirm ? null : 'Passwords do not match.';
}

/** Hosted OTP length is configurable from 6 to 8 digits. */
export function otpError(value: string): string | null {
  return /^\d{6,8}$/.test(value.trim()) ? null : 'Enter the code from your email (6–8 digits).';
}

type AuthErr = { code?: string | undefined; message?: string | undefined; status?: number | undefined } | null | undefined;

/** Maps provider errors to neutral copy that does not reveal whether an account exists. */
export function friendlyAuthError(error: AuthErr, action: 'signin' | 'signup' | 'verify' | 'resend' | 'reset' | 'update'): string {
  const code = error?.code ?? '';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error?.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  if (code === 'email_provider_disabled' || code === 'signup_disabled') return 'Email sign-in is not available yet. Please contact support.';
  if (action === 'signin') return code === 'email_not_confirmed' ? 'Please verify your email first. We can send you a new code.' : 'Email or password is incorrect.';
  if (action === 'verify') return code === 'otp_expired' ? 'This code has expired or is incorrect. Request a new code.' : 'This code is incorrect or has expired. Check the latest email or request a new code.';
  if (action === 'update') return code === 'same_password' ? 'Choose a password different from your current one.' : code === 'weak_password' ? 'Choose a stronger password.' : 'Your reset link may have expired. Request a new one.';
  if (code === 'weak_password') return 'Choose a stronger password.';
  return 'Something went wrong. Please try again.';
}

/** Recovery links return errors in the URL hash or query (e.g. otp_expired). */
export function recoveryLinkError(href: string): string | null {
  try {
    const url = new URL(href);
    const params = new URLSearchParams(url.hash.replace(/^#/, ''));
    const code = params.get('error_code') ?? url.searchParams.get('error_code');
    const err = params.get('error') ?? url.searchParams.get('error');
    if (!code && !err) return null;
    return code === 'otp_expired' ? 'This reset link has expired. Request a new one below.' : 'This reset link is invalid. Request a new one below.';
  } catch { return null; }
}
