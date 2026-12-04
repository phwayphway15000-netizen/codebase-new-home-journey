import { useId, useState, type FormEvent } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Copy, MailPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cancelPendingGrant, grantAccessByEmail, listAccessGrants, listGrantHistory, updatePendingGrant } from '@/lib/access-grants.functions';
import { GRANT_STATUSES, GRANT_TYPES, cleanGrantSearch, grantEditSchema, grantInputSchema, grantProblem, grantStatusLabel, grantTypeLabel, normalizeEmail, viberReply, type GrantType } from '@/lib/access-grants';
import { friendlyAdminError } from '@/lib/admin-todo';
import { useConfirm } from './useConfirm';

// Under the ['admin'] key so existing admin refreshes and account-switch cache clearing cover it.
const grantsKey = ['admin', 'grants'] as const;
type Form = { email: string; courseId: string; type: GrantType; note: string; phone: string };
const blank: Form = { email: '', courseId: '', type: 'paid', note: '', phone: '' };
type Done = { email: string; courseTitle: string; days: number; pending: boolean; accountExists?: boolean; expiresAt?: string };
const selectClass = 'h-11 w-full rounded-md border bg-background px-3 text-sm';

async function copyReply(text: string) {
  try { await navigator.clipboard.writeText(text); toast.success('Viber reply copied'); }
  catch { toast.error('Could not copy. Select the text and copy it manually.'); }
}

export function GrantAccessPanel({ history = false, lists = true }: { history?: boolean; lists?: boolean }) {
  const cache = useQueryClient(); const uid = useId();
  const list = useServerFn(listAccessGrants), grant = useServerFn(grantAccessByEmail), update = useServerFn(updatePendingGrant), cancel = useServerFn(cancelPendingGrant);
  const q = useQuery({ queryKey: grantsKey, queryFn: () => list(), staleTime: 0 });
  const [open, setOpen] = useState(false); const [editId, setEditId] = useState('');
  const [form, setForm] = useState<Form>(blank); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<Done | null>(null);
  const [ask, confirmDialog] = useConfirm();
  const courses = q.data?.courses ?? []; const grants = q.data?.grants ?? [];
  const course = (id: string) => courses.find(c => c.id === id);
  const refresh = () => cache.invalidateQueries({ queryKey: ['admin'] });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setForm(f => ({ ...f, [k]: v })); setError(''); };
  const start = () => { setForm({ ...blank, courseId: courses[0]?.id ?? '' }); setEditId(''); setError(''); setDone(null); setOpen(true); };
  const edit = (g: (typeof grants)[number]) => { setForm({ email: g.email, courseId: g.courseId, type: g.type === 'free' ? 'free' : 'paid', note: g.note, phone: g.phone }); setEditId(g.id); setError(''); setDone(null); setOpen(true); };
  const firstIssue = (issues: { message: string }[]) => issues[0]?.message ?? 'Check the form and try again.';

  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    const c = course(form.courseId);
    if (!c) { setError('Choose a published course.'); return; }
    setBusy(true); setError('');
    try {
      if (editId) {
        const parsed = grantEditSchema.safeParse({ id: editId, email: form.email, type: form.type, note: form.note, phone: form.phone });
        if (!parsed.success) { setError(firstIssue(parsed.error.issues)); return; }
        const r = await update({ data: parsed.data }); await refresh();
        const problem = grantProblem(r); if (problem) { setError(problem); return; }
        toast.success(r.accountExists ? 'Saved. This email has a verified account; access starts when they next open the LMS.' : 'Pending grant updated');
        setDone({ email: r.email ?? parsed.data.email, courseTitle: c.title, days: c.days, pending: true, accountExists: r.accountExists === true });
      } else {
        const parsed = grantInputSchema.safeParse(form);
        if (!parsed.success) { setError(firstIssue(parsed.error.issues)); return; }
        const r = await grant({ data: parsed.data }); await refresh();
        const problem = grantProblem(r); if (problem) { setError(problem); return; }
        setDone({ email: r.email ?? parsed.data.email, courseTitle: c.title, days: r.days ?? c.days, pending: r.outcome === 'pending', ...(r.outcome === 'pending' ? { accountExists: false } : {}), ...(r.expiresAt ? { expiresAt: r.expiresAt } : {}) });
      }
    } catch (err) { setError(friendlyAdminError(err)); }
    finally { setBusy(false); }
  }
  async function remove(g: (typeof grants)[number]) {
    if (!(await ask({ title: 'Cancel this pending grant?', description: `${g.email} will not receive access to ${course(g.courseId)?.title ?? 'this course'}. You can grant again later.`, confirm: 'Yes, cancel grant', destructive: true }))) return;
    setBusy(true);
    try { const r = await cancel({ data: { id: g.id } }); await refresh(); const problem = grantProblem(r); if (problem) toast.error(problem); else toast.success('Pending grant cancelled'); }
    catch (err) { toast.error(friendlyAdminError(err)); }
    finally { setBusy(false); }
  }

  const pending = grants.filter(g => g.status === 'pending'); const conflicts = grants.filter(g => g.status === 'conflict');
  return <section aria-labelledby={`${uid}-title`} className="mt-10">{confirmDialog}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id={`${uid}-title`} className="text-xl font-semibold">Grant access by email</h2><p className="mt-1 text-sm text-muted-foreground">Give a student a course after payment on Page or Viber, or as a gift.</p></div>
      <Button className="min-h-11" onClick={start} disabled={q.isPending || courses.length === 0}><MailPlus className="size-4" />Grant access</Button>
    </div>
    {q.isError && <p role="alert" className="mt-4 border-y py-4 text-sm">Grants could not be loaded. <button type="button" className="underline" onClick={() => void q.refetch()}>Try again</button></p>}
    {q.isSuccess && courses.length === 0 && <p className="mt-4 border-y py-4 text-sm text-muted-foreground">No published course has an access duration yet, so access cannot be granted.</p>}
    {lists && <>
    <h3 className="mt-6 text-sm font-medium">Pending grants{q.isSuccess ? ` (${pending.length})` : ''}</h3>
    {q.isPending && <p className="mt-2 border-y py-4 text-sm text-muted-foreground">Loading…</p>}
    {q.isSuccess && pending.length === 0 && <p className="mt-2 border-y py-4 text-sm text-muted-foreground">No one is waiting. Grants for emails without a verified account appear here until that person signs in.</p>}
    {pending.length > 0 && <ul className="mt-2 divide-y border-y">{pending.map(g => { const c = course(g.courseId); return <li key={g.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0 text-sm"><p className="break-all font-medium">{g.email}</p><p className="mt-1 text-muted-foreground">{c?.title ?? 'Course unavailable'}{c ? ` · ${c.days} days from first sign-in` : ''}</p><p className="mt-1 text-xs text-muted-foreground">{grantTypeLabel(g.type)} · {new Date(g.createdAt).toLocaleDateString()} · by {g.grantedBy}{g.phone ? ` · ${g.phone}` : ''}</p>{g.note && <p className="mt-1 break-words text-xs text-muted-foreground">Note: {g.note}</p>}</div>
      <div className="flex flex-wrap gap-2">{c && <Button size="sm" variant="outline" className="min-h-11" onClick={() => void copyReply(viberReply({ email: g.email, courseTitle: c.title, days: c.days, pending: true }))}><Copy className="size-4" />Copy Viber reply</Button>}<Button size="sm" variant="outline" className="min-h-11" disabled={busy} onClick={() => edit(g)}>Edit</Button><Button size="sm" variant="outline" className="min-h-11" disabled={busy} onClick={() => void remove(g)}>Cancel grant</Button></div>
    </li>; })}</ul>}
    {conflicts.length > 0 && <><h3 className="mt-6 text-sm font-medium">Not applied ({conflicts.length})</h3><ul className="mt-2 divide-y border-y">{conflicts.map(g => <li key={g.id} className="py-4 text-sm"><p className="break-all font-medium">{g.email}</p><p className="mt-1 text-muted-foreground">{course(g.courseId)?.title ?? 'Course'} · The student already had an access record when they signed in, so nothing was changed. Open them in Students & access to extend or restore it.</p></li>)}</ul></>}

    {history && <GrantHistory />}
    </>}

    <Dialog open={open} onOpenChange={o => { if (!busy) setOpen(o); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>{done ? (done.pending ? 'Saved as pending' : 'Access granted') : editId ? 'Edit pending grant' : 'Grant access by email'}</DialogTitle>
        <DialogDescription>{done ? (done.pending ? (done.accountExists ? 'A verified account already uses this email. Access starts automatically the next time they sign in.' : 'No verified account uses this email yet. Access starts automatically the first time they verify the email and sign in.') : `Access is active now${done.expiresAt ? ` until ${new Date(done.expiresAt).toLocaleDateString()}` : ''}.`) : editId ? 'Correct the email or details. Access still starts on the first verified sign-in.' : 'A verified account gets access immediately. Otherwise the grant waits until that person signs up and verifies this email.'}</DialogDescription></DialogHeader>
      {done ? <div className="space-y-4">
        <p className="break-all text-sm"><span className="text-muted-foreground">Email</span><br /><span className="font-medium">{done.email}</span></p>
        <p className="text-sm"><span className="text-muted-foreground">Course</span><br /><span className="font-medium">{done.courseTitle} · {done.days} days</span></p>
        <pre aria-label="Viber reply preview" className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-surface p-3 text-xs">{viberReply(done)}</pre>
        <div className="flex flex-wrap gap-2"><Button className="min-h-11" onClick={() => void copyReply(viberReply(done))}><Copy className="size-4" />Copy Viber reply</Button><Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>Done</Button></div>
      </div> : <form className="space-y-4" onSubmit={e => void submit(e)} noValidate>
        <label className="block space-y-2 text-sm"><span>Student email</span><Input className="h-11" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={254} value={form.email} onChange={e => set('email', e.target.value)} onBlur={() => setForm(f => ({ ...f, email: normalizeEmail(f.email) }))} placeholder="student@example.com" /></label>
        <label className="block space-y-2 text-sm"><span>Course</span><select className={selectClass} value={form.courseId} disabled={!!editId} onChange={e => set('courseId', e.target.value)}>{courses.map(c => <option key={c.id} value={c.id}>{c.title} · {c.days} days</option>)}</select>{editId && <span className="block text-xs text-muted-foreground">To change the course, cancel this grant and create a new one.</span>}</label>
        <fieldset className="space-y-2 text-sm"><legend>Type</legend><div className="grid gap-2 sm:grid-cols-2">{GRANT_TYPES.map(t => <label key={t.value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 ${form.type === t.value ? 'border-foreground' : ''}`}><input type="radio" name={`${uid}-type`} value={t.value} checked={form.type === t.value} onChange={() => set('type', t.value)} />{t.label}</label>)}</div></fieldset>
        <label className="block space-y-2 text-sm"><span>{form.type === 'paid' ? 'Payment note (required)' : 'Note (optional)'}</span><Textarea rows={2} maxLength={500} required={form.type === 'paid'} value={form.note} onChange={e => set('note', e.target.value)} placeholder={form.type === 'paid' ? 'Amount, method and reference, e.g. 30,000 MMK KPay via Viber' : 'Reason, e.g. gift or test'} /><span className="block text-xs text-muted-foreground">Internal only. Never included in the Viber reply.</span></label>
        <label className="block space-y-2 text-sm"><span>Phone (optional)</span><Input className="h-11" type="tel" inputMode="tel" maxLength={30} value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="09…" /></label>
        {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm">{error}</p>}
        <div className="flex flex-wrap gap-2"><Button type="submit" className="min-h-11" disabled={busy}>{busy ? 'Saving…' : editId ? 'Save changes' : 'Grant access'}</Button><Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => setOpen(false)}>Close</Button></div>
      </form>}
    </DialogContent></Dialog>
  </section>;
}

const when = (v: string | null) => (v ? new Date(v).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '');
/** Read-only record of every grant for reconciliation. Activated, cancelled and not-applied rows cannot be edited here. */
export function GrantHistory() {
  const uid = useId(); const list = useServerFn(listGrantHistory);
  const [draft, setDraft] = useState(''); const [search, setSearch] = useState(''); const [status, setStatus] = useState<'all' | (typeof GRANT_STATUSES)[number]['value']>('all'); const [type, setType] = useState<'all' | GrantType>('all'); const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: [...grantsKey, 'history', { search, status, type, page }], queryFn: () => list({ data: { search, status, type, page } }), placeholderData: keepPreviousData, staleTime: 0 });
  const total = q.data?.total ?? 0, size = q.data?.pageSize ?? 25, rows = q.data?.rows ?? []; const pages = Math.max(1, Math.ceil(total / size));
  const apply = (e: FormEvent) => { e.preventDefault(); setSearch(cleanGrantSearch(draft)); setPage(0); };
  return <section aria-labelledby={`${uid}-h`} className="mt-10">
    <h3 id={`${uid}-h`} className="text-xl font-semibold">Grant history</h3>
    <p className="mt-1 text-sm text-muted-foreground">Every grant, newest first, for reconciliation. Payment notes are typed by staff and are not a verified bank record — check them against your bank or wallet statement.</p>
    <form onSubmit={apply} className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
      <Input aria-label="Search grant history" className="h-11" placeholder="Search email, payment note or phone" value={draft} maxLength={100} onChange={e => setDraft(e.target.value)} />
      <select aria-label="Status" className={selectClass} value={status} onChange={e => { setStatus(e.target.value as typeof status); setPage(0); }}><option value="all">All statuses</option>{GRANT_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
      <select aria-label="Type" className={selectClass} value={type} onChange={e => { setType(e.target.value as typeof type); setPage(0); }}><option value="all">All types</option>{GRANT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
      <Button type="submit" variant="outline" className="min-h-11">Search</Button>
    </form>
    {q.isPending && <p role="status" className="mt-4 border-y py-4 text-sm text-muted-foreground">Loading history…</p>}
    {q.isError && <p role="alert" className="mt-4 border-y py-4 text-sm">Grant history could not be loaded. <button type="button" className="underline" onClick={() => void q.refetch()}>Try again</button></p>}
    {q.isSuccess && rows.length === 0 && <p className="mt-4 border-y py-4 text-sm text-muted-foreground">{search || status !== 'all' || type !== 'all' ? 'No grants match these filters.' : 'No grants yet.'}</p>}
    {rows.length > 0 && <ul aria-label="Grant history" className="mt-4 divide-y border-y">{rows.map(g => <li key={g.id} className="grid gap-2 py-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <div className="min-w-0"><p className="break-all font-medium">{g.email}</p><p className="mt-1 text-muted-foreground">{g.course} · {grantTypeLabel(g.type)}</p>
        <p className="mt-1 break-words text-xs text-muted-foreground">{g.type === 'paid' ? 'Payment note (staff-entered)' : 'Note'}: {g.note || '—'}{g.phone ? ` · Phone: ${g.phone}` : ''}</p>
        <p className="mt-1 text-xs text-muted-foreground">Granted {when(g.createdAt)} by {g.grantedBy}{g.editedAt ? ` · edited ${when(g.editedAt)}` : ''}{g.resolvedAt ? ` · ${g.status === 'activated' ? 'access started' : g.status === 'cancelled' ? `cancelled${g.resolvedBy ? ` by ${g.resolvedBy}` : ''}` : 'not applied'} ${when(g.resolvedAt)}` : ''}</p></div>
      <span className={`w-fit rounded-full border px-2 py-0.5 text-xs ${g.status === 'activated' ? 'bg-foreground text-background' : g.status === 'pending' ? '' : 'text-muted-foreground'}`}>{grantStatusLabel(g.status)}</span>
    </li>)}</ul>}
    {q.isSuccess && total > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"><p className="text-muted-foreground">{total} {total === 1 ? 'grant' : 'grants'} · page {page + 1} of {pages}</p><div className="flex gap-2"><Button variant="outline" className="min-h-11" disabled={page === 0 || q.isFetching} onClick={() => setPage(p => Math.max(0, p - 1))}>Previous</Button><Button variant="outline" className="min-h-11" disabled={page + 1 >= pages || q.isFetching} onClick={() => setPage(p => p + 1)}>Next</Button></div></div>}
  </section>;
}
