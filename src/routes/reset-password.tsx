import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageShell } from '@/components/academy/PageShell';
import { supabase } from '@/integrations/supabase/client';
import { pageHead } from '@/lib/metadata';
import { confirmError, friendlyAuthError, passwordError, PASSWORD_MIN, recoveryLinkError } from '@/lib/email-auth';

export const Route = createFileRoute('/reset-password')({
  head: () => pageHead('Choose a new password', 'Set a new password for your Collin AI Marketing Academy account.'),
  component: ResetPasswordPage,
});

type State = 'checking' | 'ready' | 'invalid' | 'done';

export function ResetPasswordPage() {
  const navigate = Route.useNavigate();
  const [state, setState] = useState<State>('checking');
  const [linkError, setLinkError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const bad = recoveryLinkError(window.location.href);
    if (bad) { setLinkError(bad); setState('invalid'); return; }
    const { data } = supabase.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') setState('ready'); });
    // Give the client time to read the recovery link; then require a session.
    const t = setTimeout(async () => {
      const { data: s } = await supabase.auth.getSession();
      setState(cur => cur !== 'checking' ? cur : s.session ? 'ready' : 'invalid');
      setLinkError(l => l || 'This reset link is invalid or has already been used. Request a new one.');
    }, 1200);
    return () => { clearTimeout(t); data.subscription.unsubscribe(); };
  }, []);

  const pErr = touched ? passwordError(password) : null;
  const cErr = touched ? confirmError(password, confirm) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setTouched(true); if (busy || passwordError(password) || confirmError(password, confirm)) return;
    setBusy(true); setError('');
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) { setError(friendlyAuthError(err, 'update')); return; }
      setState('done');
      setTimeout(() => navigate({ to: '/dashboard', replace: true }), 1500);
    } catch { setError('Network problem. Check your connection and try again.'); } finally { setBusy(false); }
  }

  return <PageShell><div className="mx-auto w-full max-w-md py-12 sm:py-16">
    <h1 className="text-2xl font-semibold sm:text-3xl">Choose a new password</h1>
    {state === 'checking' && <p className="mt-6 text-sm text-muted-foreground" role="status">Checking your reset link…</p>}
    {state === 'invalid' && <div className="mt-6 space-y-4"><p role="alert" className="text-sm text-destructive">{linkError}</p><Button asChild className="h-11"><Link to="/auth" search={{ mode: 'forgot' }}>Request a new link</Link></Button></div>}
    {state === 'done' && <p role="status" className="mt-6 text-sm">Your password has been updated. Taking you to your courses…</p>}
    {state === 'ready' && <form noValidate onSubmit={onSubmit} className="mt-8 space-y-4">
      <div className="space-y-1.5"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} aria-invalid={!!pErr} className="h-11" />{pErr ? <p className="text-xs text-destructive">{pErr}</p> : <p className="text-xs text-muted-foreground">At least {PASSWORD_MIN} characters, with a letter and a number.</p>}</div>
      <div className="space-y-1.5"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} aria-invalid={!!cErr} className="h-11" />{cErr && <p className="text-xs text-destructive">{cErr}</p>}</div>
      <Button type="submit" disabled={busy} aria-busy={busy} className="h-11 w-full">{busy ? 'Saving…' : 'Save new password'}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>}
  </div></PageShell>;
}
