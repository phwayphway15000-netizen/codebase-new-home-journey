import { can } from '@/lib/permissions';
import { useConfirm } from './useConfirm';
import { friendlyAdminError } from '@/lib/admin-todo';
import { useState } from 'react';
import { useQuery, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Workspace } from './Workspace';
import { GrantAccessPanel } from './GrantAccess';
import { adminQuery } from '@/lib/lms-query';
import { manageAccess } from '@/lib/lms.functions';
import { hasActiveAccess } from '@/lib/lms-rules';
import { extendExpiry } from '@/lib/access-extension';
import { StudentCourseProgress } from './StudentCourseProgress';
import { studentMatches } from '@/lib/student-search';
import { MVP } from '@/lib/mvp';
import { getStudentsProgress } from '@/lib/admin-progress.functions';
import { progressCell } from '@/lib/student-progress-summary';

const date = (v: string) => new Date(v).toLocaleDateString();
const chip = (on: boolean, label: string) => <span className={`rounded-full border px-2 py-0.5 text-xs ${on ? 'bg-foreground text-background' : 'text-muted-foreground'}`}>{label}</span>;

export function AdminStudents() {
  const { data } = useSuspenseQuery(adminQuery); const cache = useQueryClient();
  const access = useServerFn(manageAccess);
  const [tab, setTab] = useState<'all' | 'pending'>('all'); const [query, setQuery] = useState(''); const [selected, setSelected] = useState(''); const [edit, setEdit] = useState(''); const [expires, setExpires] = useState(''); const [busy, setBusy] = useState(false); const [ask, confirmDialog] = useConfirm();
  const refresh = () => cache.invalidateQueries({ queryKey: adminQuery.queryKey });
  async function run(fn: () => Promise<unknown>, ok: string) { setBusy(true); try { await fn(); await refresh(); toast.success(ok); } catch (e) { toast.error(friendlyAdminError(e)); } finally { setBusy(false); } }
  const setAccess = (id: string, iso: string) => run(() => access({ data: { id, revoke: false, expires: iso } }), 'Course access updated');
  const revoke = async (id: string) => { if (await ask({ title: 'Remove course access?', description: 'The student will immediately lose access to this course. You can give access again later.', confirm: 'Yes, remove access', destructive: true })) void run(() => access({ data: { id, revoke: true, expires: new Date(Date.now() + 60000).toISOString() } }), 'Access revoked'); };
  const q = query.trim().toLowerCase();
  const manage = can(data.access, 'enrollments.manage'); const view = tab === 'pending' && manage ? 'pending' : 'all';
  const list = data.students.filter(s => studentMatches(s, q));
  const student = data.students.find(s => s.id === selected);
  const course = (id: string) => data.courses.find(c => c.id === id)?.title ?? 'Course';
  const enrollments = data.enrollments.filter(e => e.user_id === selected);
  const orders = data.orders.filter(o => o.user_id === selected);
  const codes = data.codes.filter(c => c.assigned_to === selected || c.redeemed_by === selected);
  // One bounded request for the whole list (per course, never per student); only with the progress permission.
  const showProgress = can(data.access, 'progress.view'); const loadProgress = useServerFn(getStudentsProgress);
  const courseIds = [...new Set(data.enrollments.map(e => e.course_id))].sort().slice(0, 50);
  const progress = useQuery({ queryKey: ['admin', 'students-progress', courseIds.join(',')], enabled: showProgress && courseIds.length > 0, queryFn: () => loadProgress({ data: { courseIds } }) });
  const progressState = progress.isError ? 'error' as const : progress.data ? 'ready' as const : 'loading' as const;
  return <Workspace admin title="Students & Access">{confirmDialog}
    {manage && <div role="tablist" aria-label="Students and grants" className="mb-6 grid max-w-md grid-cols-2 rounded-md border p-1">{([['all', 'All Students'], ['pending', 'Pending Grants']] as const).map(([id, label]) => <button key={id} type="button" role="tab" id={`students-tab-${id}`} aria-selected={view === id} onClick={() => setTab(id)} className={`min-h-11 rounded-sm px-3 text-sm ${view === id ? 'bg-foreground font-medium text-background' : 'text-muted-foreground'}`}>{label}</button>)}</div>}
    {manage && <div className="mb-8 [&>section]:mt-0"><GrantAccessPanel history lists={view === 'pending'} /></div>}
    <div role="tabpanel" aria-labelledby={`students-tab-${view}`} hidden={view !== 'all'}>
    <div className="relative mb-6 max-w-lg"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search students" className="pl-9" placeholder="Search name, email or phone" value={query} onChange={e => setQuery(e.target.value)} /></div>
    <p className="mb-3 text-xs text-muted-foreground">{list.length} of {data.students.length} students</p>
    {showProgress && progress.isError && <p role="alert" className="mb-3 text-sm">Progress could not be loaded. <button type="button" className="underline" onClick={() => void progress.refetch()}>Try again</button></p>}
    <section className="divide-y border-y">{list.map(s => { const active = data.enrollments.filter(e => e.user_id === s.id && hasActiveAccess(e)).length;
      return <button key={s.id} type="button" onClick={() => setSelected(s.id)} className="flex w-full items-center gap-4 py-4 text-left hover:bg-surface"><div className="min-w-0 flex-1"><p className="font-medium">{s.display_name || 'Student'}</p><p className="mt-1 break-all text-sm text-muted-foreground">{s.email}{s.phone ? ` · ${s.phone}` : ''}</p>{showProgress && (() => { const cell = progressCell(progressState, new Set(data.enrollments.filter(e => e.user_id === s.id).map(e => e.course_id)).size, progress.data?.students[s.id]); return <div className="mt-2" data-progress={cell.kind}><p className="text-sm"><span className="text-muted-foreground">Progress: </span><span className={cell.kind === 'value' ? 'font-medium' : 'text-muted-foreground'}>{cell.text}</span></p>{cell.kind === 'value' && <progress aria-label={`Progress for ${s.display_name || s.email}`} value={cell.percent ?? 0} max={100} className="mt-1 h-1.5 w-full max-w-xs appearance-none overflow-hidden rounded-sm bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary" />}</div>; })()}</div><div className="hidden gap-2 sm:flex">{chip(active > 0, `${active} active`)}</div></button>; })}
      {list.length === 0 && <p className="py-8 text-sm text-muted-foreground">No students match “{query}”.</p>}</section>
    </div>
    <Sheet open={!!student} onOpenChange={o => !o && setSelected('')}><SheetContent className="w-full overflow-y-auto sm:max-w-lg">{student && <>
      <SheetHeader><SheetTitle>{student.display_name || 'Student'}</SheetTitle><SheetDescription className="break-all">{student.email}</SheetDescription></SheetHeader>
      <p className="mt-3 text-sm"><span className="text-muted-foreground">Viber / phone: </span>{student.phone ?? 'Not provided'}</p>
      <h3 className="mt-6 font-medium">Course access</h3>
      {enrollments.map(e => { const on = hasActiveAccess(e); return <div key={e.id} className="mt-3 border-t pt-3"><div className="flex items-center justify-between gap-2"><p className="font-medium">{course(e.course_id)}</p>{chip(on, on ? 'Active' : e.revoked_at ? 'Revoked' : 'Expired')}</div><p className="mt-1 text-sm text-muted-foreground">{on ? `Until ${date(e.expires_at)}` : e.revoked_at ? `Access revoked on ${date(e.revoked_at)}` : `Expired on ${date(e.expires_at)}`}</p>{can(data.access, 'progress.view') && <StudentCourseProgress courseId={e.course_id} studentId={student.id} />}
        {can(data.access,'enrollments.manage')&&<div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => setAccess(e.id, extendExpiry(e.expires_at, 15))}>+15 days</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => setAccess(e.id, extendExpiry(e.expires_at, 30))}>+30 days</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => { setEdit(e.id); setExpires(e.expires_at.slice(0, 10)); }}>Set date</Button>{on && <Button size="sm" variant="destructive" disabled={busy} onClick={() => revoke(e.id)}>Revoke</Button>}</div>}</div>; })}
      {enrollments.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No enrollments.</p>}
      {MVP.legacyPayments && <>
      <h3 className="mt-7 font-medium">Payments</h3>
      {orders.map(o => <div key={o.id} className="mt-3 flex justify-between gap-3 border-t pt-3 text-sm"><span>{course(o.course_id)} · {o.amount_mmk.toLocaleString()} MMK<br /><span className="text-xs text-muted-foreground">{date(o.created_at)} · {o.reference}</span></span>{chip(o.status === 'approved', o.status)}</div>)}
      {orders.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No payments.</p>}
      <h3 className="mt-7 font-medium">Redeem codes</h3>
      {codes.map(c => <div key={c.id} className="mt-3 flex justify-between gap-3 border-t pt-3 text-sm"><span>{course(c.course_id)}<br /><span className="text-xs text-muted-foreground">Expires {date(c.expires_at)}</span></span>{chip(!!c.redeemed_at, c.redeemed_at ? 'Redeemed' : c.revoked_at ? 'Revoked' : 'Unused')}</div>)}
      {codes.length === 0 && <p className="mt-2 mb-6 text-sm text-muted-foreground">No codes.</p>}
      </>}
    </>}</SheetContent></Sheet>
    <Dialog open={!!edit} onOpenChange={() => setEdit('')}><DialogContent><DialogHeader><DialogTitle>Set access end date</DialogTitle><DialogDescription>Choose a future date.</DialogDescription></DialogHeader><Input aria-label="New access expiry" type="date" value={expires} onChange={e => setExpires(e.target.value)} /><Button disabled={busy || !expires} onClick={async () => { await setAccess(edit, new Date(expires + 'T23:59:00').toISOString()); setEdit(''); }}>Save date</Button></DialogContent></Dialog>
  </Workspace>;
}
