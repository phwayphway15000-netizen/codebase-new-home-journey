import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageShell } from '@/components/academy/PageShell';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { normalizePhone, phoneError } from '@/lib/enrollment-contact';
import { GuideHelpLink } from '@/components/academy/GuideHelpLink';
import { pageHead } from '@/lib/metadata';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import { beginAnnouncementLogin, cancelAnnouncementLogin } from '@/lib/announcement-login';
import { confirmError, emailError, friendlyAuthError, normalizeEmail, otpError, passwordError, PASSWORD_MIN, RESEND_COOLDOWN_SECONDS } from '@/lib/email-auth';

type Mode = 'signin' | 'signup' | 'verify' | 'forgot' | 'forgot-sent';
const MODES: Mode[] = ['signin', 'signup', 'forgot'];
type Search = { next?: string; mode?: Mode };

export const Route = createFileRoute('/auth')({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    if (s['next'] !== undefined) out.next = oauthReturnPath(s['next']);
    if (typeof s['mode'] === 'string' && (MODES as string[]).includes(s['mode'])) out.mode = s['mode'] as Mode;
    return out;
  },
  head: () => pageHead('Sign in', 'Sign in or create your Collin AI Marketing Academy account with your email.'),
  component: AuthPage,
});

function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(l => l - 1), 1000); return () => clearTimeout(t); }, [left]);
  return [left, () => setLeft(RESEND_COOLDOWN_SECONDS)] as const;
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string | null | undefined; hint?: string; children: ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}{hint && !error && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}{error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}</div>;
}

export function AuthPage() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const next = search.next ?? '/';
  const navigate = Route.useNavigate();
  const [mode, setMode] = useState<Mode>(search.mode ?? 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, startCooldown] = useCooldown();

  useEffect(() => { if (user) navigate({ href: next === '/' ? '/dashboard' : next, replace: true }); }, [user, navigate, next]);

  function go(m: Mode) { setMode(m); setError(''); setNotice(''); setTouched(false); setPassword(''); setConfirm(''); setCode(''); }

  const eErr = touched ? emailError(email) : null;
  const pErr = touched && mode === 'signup' ? passwordError(password) : touched && mode === 'signin' && !password ? 'သင့်စကားဝှက်ကို ထည့်ပေးပါ။' : null;
  const cErr = touched && mode === 'signup' ? confirmError(password, confirm) : null;
  const phErr = touched && mode === 'signup' ? phoneError(phone) : null;
  const oErr = touched && mode === 'verify' ? otpError(code) : null;

  async function run(fn: () => Promise<void>) { if (busy) return; setBusy(true); setError(''); setNotice(''); try { await fn(); } catch { cancelAnnouncementLogin(); setError('အင်တာနက်စစ်ပြီး ပြန်ကြိုးစားပါ။'); } finally { setBusy(false); } }

  function onSignIn(e: FormEvent) { e.preventDefault(); setTouched(true); if (emailError(email) || !password) return; void run(async () => {
    beginAnnouncementLogin();
    const { error: err } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
    if (err) { cancelAnnouncementLogin(); setError(friendlyAuthError(err, 'signin')); if (err.code === 'email_not_confirmed') setNotice('verify-offer'); }
  }); }

  function onSignUp(e: FormEvent) { e.preventDefault(); setTouched(true); const cleanPhone = normalizePhone(phone); if (emailError(email) || !cleanPhone || passwordError(password) || confirmError(password, confirm)) return; void run(async () => {
    const { error: err } = await supabase.auth.signUp({ email: normalizeEmail(email), password, options: { emailRedirectTo: `${window.location.origin}/auth`, data: { phone: cleanPhone } } });
    if (err) { setError(friendlyAuthError(err, 'signup')); return; }
    // Existing addresses return an obfuscated response: same next step, no account disclosure.
    setMode('verify'); setTouched(false); setPassword(''); setConfirm(''); startCooldown();
  }); }

  function onVerify(e: FormEvent) { e.preventDefault(); setTouched(true); if (otpError(code)) return; void run(async () => {
    beginAnnouncementLogin();
    const { error: err } = await supabase.auth.verifyOtp({ email: normalizeEmail(email), token: code.trim(), type: 'signup' });
    if (err) { cancelAnnouncementLogin(); setError(friendlyAuthError(err, 'verify')); }
  }); }

  function resend() { if (cooldown > 0 || emailError(email)) return; void run(async () => {
    const { error: err } = await supabase.auth.resend({ type: 'signup', email: normalizeEmail(email), options: { emailRedirectTo: `${window.location.origin}/auth` } });
    if (err) { setError(friendlyAuthError(err, 'resend')); return; }
    startCooldown(); setNotice('If this email is waiting for verification, a new code is on its way.');
  }); }

  function onForgot(e: FormEvent) { e.preventDefault(); setTouched(true); if (emailError(email)) return; void run(async () => {
    const { error: err } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo: `${window.location.origin}/reset-password` });
    if (err && (err.status === 429 || err.code?.startsWith('over_'))) { setError(friendlyAuthError(err, 'reset')); return; }
    setMode('forgot-sent'); startCooldown();
  }); }

  const title = { signin: 'Sign in', signup: 'Create your account', verify: 'Check your email', forgot: 'Reset your password', 'forgot-sent': 'Check your email' }[mode];
  const emailInput = <Field id="email" label="Email" error={eErr}><Input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} aria-invalid={!!eErr} aria-describedby={eErr ? 'email-error' : undefined} className="h-11" /></Field>;
  const submit = (label: string) => <Button type="submit" disabled={busy} aria-busy={busy} className="h-11 w-full">{busy ? 'Please wait…' : label}</Button>;
  const link = (label: string, m: Mode) => <button type="button" onClick={() => go(m)} className="min-h-11 text-sm underline underline-offset-4">{label}</button>;

  return <PageShell><div className="mx-auto w-full max-w-md py-12 sm:py-16">
    <p className="text-xs text-muted-foreground">YOUR LEARNING STARTS HERE</p>
    <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">{title}</h1>
    {mode === 'signin' && <form noValidate onSubmit={onSignIn} className="mt-8 space-y-4">
      {emailInput}
      <Field id="password" label="Password" error={pErr}><Input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} aria-invalid={!!pErr} className="h-11" /></Field>
      {submit('Sign in')}
      <div className="flex flex-wrap justify-between gap-2">{link('Forgot password?', 'forgot')}{link('Create an account', 'signup')}</div>
      <p className="text-xs text-muted-foreground">Used Google before? Choose “Forgot password?” with the same email to set a password. Your courses stay on your account.</p>
    </form>}
    {mode === 'signup' && <form noValidate onSubmit={onSignUp} className="mt-8 space-y-4">
      {emailInput}
      <Field id="phone" label="Viber / phone number" error={phErr} hint="We use this to confirm your enrollment on Viber."><Input id="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} placeholder="09…" value={phone} onChange={e => setPhone(e.target.value)} aria-invalid={!!phErr} aria-describedby={phErr ? 'phone-error' : 'phone-hint'} className="h-11" /></Field>
      <Field id="new-password" label="Password" error={pErr} hint={`အနည်းဆုံး ${PASSWORD_MIN} လုံး၊ အင်္ဂလိပ်စာလုံးနဲ့ နံပါတ်ပါရပါမယ်။`}><Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} aria-invalid={!!pErr} aria-describedby={pErr ? 'new-password-error' : 'new-password-hint'} className="h-11" /></Field>
      <Field id="confirm-password" label="Confirm password" error={cErr}><Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} aria-invalid={!!cErr} className="h-11" /></Field>
      {submit('Create account')}
      <p className="text-sm">Already have an account? {link('Sign in', 'signin')}</p>
    </form>}
    {mode === 'verify' && <form noValidate onSubmit={onVerify} className="mt-6 space-y-4">
      <p className="text-sm text-muted-foreground">If this email can be registered, we sent a verification code to <span className="font-medium text-foreground">{normalizeEmail(email)}</span>. The code expires after a short time.</p>
      <Field id="otp" label="Verification code" error={oErr}><Input id="otp" autoComplete="one-time-code" inputMode="numeric" maxLength={8} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-invalid={!!oErr} className="h-11 tracking-[0.3em]" /></Field>
      {submit('Verify email')}
      <div className="flex flex-wrap items-center justify-between gap-2"><Button type="button" variant="outline" className="h-11" disabled={busy || cooldown > 0} onClick={resend}>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</Button>{link('Use a different email', 'signup')}</div>
      <p className="text-xs text-muted-foreground">Already registered? {link('Sign in', 'signin')} or {link('reset your password', 'forgot')}.</p>
    </form>}
    {mode === 'forgot' && <form noValidate onSubmit={onForgot} className="mt-8 space-y-4">
      <p className="text-sm text-muted-foreground">Enter your account email. We will send a link to choose a new password.</p>
      {emailInput}{submit('Send reset link')}{link('Back to sign in', 'signin')}
    </form>}
    {mode === 'forgot-sent' && <div className="mt-6 space-y-4">
      <p className="text-sm text-muted-foreground">If an account exists for <span className="font-medium text-foreground">{normalizeEmail(email)}</span>, a password reset link is on its way. The link expires after a short time; open it on this device.</p>
      <Button type="button" variant="outline" className="h-11" disabled={busy || cooldown > 0} onClick={() => go('forgot')}>{cooldown > 0 ? `Send again in ${cooldown}s` : 'Send again'}</Button>
      <div>{link('Back to sign in', 'signin')}</div>
    </div>}
    <div aria-live="polite" className="mt-4 space-y-2">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice === 'verify-offer' ? <Button type="button" variant="outline" className="h-11" onClick={() => { setMode('verify'); setError(''); setNotice(''); resend(); }}>Send verification code</Button> : notice && <p className="text-sm text-muted-foreground">{notice}</p>}
    </div>
    <GuideHelpLink flow={mode==='forgot'||mode==='forgot-sent'?'password':'account'}/><p className="mt-8 text-sm text-muted-foreground"><Link to="/courses">Back to courses</Link></p>
  </div></PageShell>;
}
