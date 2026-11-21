import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Upload as TusUpload } from 'tus-js-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { statusTone, toneClass } from '@/lib/lesson-status';
import { createLessonUpload, deleteCourseLesson, moveLesson, refreshLessonVideos, resumeLessonUpload, setLessonPublished, updateLessonDetails } from '@/lib/bunny-lessons.functions';
import { needsVideoRefresh, sanitizeTitle, TUS_ENDPOINT, uploadFailure, UPLOAD_RETRY_DELAYS, validateVideoFile } from '@/lib/bunny-upload';
import { adminLessonRows, type LessonVisibility } from '@/lib/admin-lesson-list';
import { LessonPoster } from './LessonPoster';
import { LessonCoverPicker } from './LessonCoverPicker';
import { saveLessonWithCover } from '@/lib/lesson-cover.functions';

type Lesson = { id: string; module_id: string; title: string; description: string; position: number; status: string; video_status: string; duration_seconds: number; auto_publish: boolean };
type Creds = Awaited<ReturnType<typeof createLessonUpload>>;
type Transfer = { name: string; progress: number; state: 'uploading' | 'paused' | 'error' | 'done'; error?: string | undefined };
const storageKey = (f: File) => `academy-upload:${f.name}:${f.size}:${f.lastModified}`;
const fmt = (s: number) => s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '—';
function friendlyError(e: unknown, fallback: string) {
  const text = e instanceof Error ? e.message : '';
  if (/security|protection/i.test(text)) return 'The video protection check has not passed. The lesson was not published. Try again later; contact support if this continues.';
  if (/auth|jwt|permission|admin access/i.test(text)) return 'Sign in again with your admin account, then retry. Your change was not saved.';
  if (/progress/i.test(text)) return 'Students have saved progress on this lesson. Unpublish it instead of deleting it.';
  if (/already has an uploaded video/i.test(text)) return 'This lesson already has a video. Wait for preparation to finish rather than uploading it again.';
  return fallback;
}

export function CourseLessons({ courseId, courseTitle, lessons }: { courseId: string; courseTitle: string; lessons: Lesson[] }) {
  const cache = useQueryClient();
  const refresh = useCallback(() => Promise.all([cache.invalidateQueries({ queryKey: ['admin'] }), cache.invalidateQueries({ queryKey: ['academy'] })]), [cache]);
  const create = useServerFn(createLessonUpload); const resume = useServerFn(resumeLessonUpload); const poll = useServerFn(refreshLessonVideos);
  const publish = useServerFn(setLessonPublished); const move = useServerFn(moveLesson); const remove = useServerFn(deleteCourseLesson); const update = useServerFn(updateLessonDetails);
  const [open, setOpen] = useState(false); const [form, setForm] = useState({ title: '', description: '', position: '', autoPublish: true });
  const [file, setFile] = useState<File | null>(null); const [fileError, setFileError] = useState(''); const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false); const inFlight = useRef(false); const requestId = useRef<string | null>(null);
  const uploads = useRef(new Map<string, TusUpload>()); const [transfers, setTransfers] = useState<Record<string, Transfer>>({});
  const [busy, setBusy] = useState(''); const [editing, setEditing] = useState<Lesson | null>(null); const [deleting, setDeleting] = useState<Lesson | null>(null); const [deleteVideo, setDeleteVideo] = useState(false);
  const [encode, setEncode] = useState<Record<string, number>>({}); const resumeFor = useRef<string | null>(null); const resumeInput = useRef<HTMLInputElement>(null);
  const [pollError, setPollError] = useState('');
  const [visibility, setVisibility] = useState<Lesson | null>(null);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState(''); const [filter, setFilter] = useState<LessonVisibility>('all');
  const [discardEdit, setDiscardEdit] = useState(false);
  const actionInFlight = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const saveCover = useServerFn(saveLessonWithCover);
  const [coverChange, setCoverChange] = useState<{ path: string; expected: string | null } | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverPending, setCoverPending] = useState(false);
  const [coverRevision, setCoverRevision] = useState(0);
  const sorted = [...lessons].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const rows = adminLessonRows(lessons, search, filter);
  const filtered = !!search.trim() || filter !== 'all';
  const original = lessons.find(l => l.id === editing?.id);
  const dirty = coverPending || !!coverChange || (!!editing && !!original && (editing.title !== original.title || editing.description !== original.description || editing.auto_publish !== original.auto_publish));
  function closeEdit() { if (busy || coverBusy) return; if (dirty) setDiscardEdit(true); else setEditing(null); }
  const patch = (id: string, t: Partial<Transfer>) => setTransfers(p => ({ ...p, [id]: { ...(p[id] ?? { name: '', progress: 0, state: 'uploading' }), ...t } }));
  const active = Object.values(transfers).some(t => t.state === 'uploading');

  useEffect(() => { if (!active) return; const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [active]);
  const needsPoll = sorted.some(needsVideoRefresh);
  useEffect(() => {
    if (!needsPoll) return; let stop = false;
    const tick = async () => { try { const r = await poll({ data: { courseId } }); if (stop) return; setPollError(r.some(x => x.error) ? 'Some videos could not be checked. Checks will retry automatically; they are not ready to publish yet.' : ''); setEncode(Object.fromEntries(r.map(x => [x.id, x.encodeProgress]))); if (r.some(x => x.video_status !== lessons.find(l => l.id === x.id)?.video_status || x.published)) await refresh(); } catch (e) { if (!stop) setPollError(friendlyError(e, 'Video status could not be checked. Retrying shortly.')); } };
    void tick(); const timer = setInterval(tick, 15000); return () => { stop = true; clearInterval(timer); };
  }, [needsPoll, courseId, poll, refresh, lessons]);

  async function startTransfer(f: File, c: Creds) {
    const tus = await import('tus-js-client');
    const key = storageKey(f); const saved = localStorage.getItem(key);
    const upload = new tus.Upload(f, {
      endpoint: TUS_ENDPOINT, retryDelays: UPLOAD_RETRY_DELAYS, removeFingerprintOnSuccess: true,
      headers: { AuthorizationSignature: c.signature, AuthorizationExpire: String(c.expirationTime), VideoId: c.videoId, LibraryId: c.libraryId },
      metadata: { filetype: c.filetype, title: c.title },
      onProgress: (sent, total) => patch(c.lessonId, { progress: total ? Math.floor((sent / total) * 100) : 0, state: 'uploading' }),
      onError: e => patch(c.lessonId, { state: 'error', error: uploadFailure('originalResponse' in e ? e.originalResponse?.getStatus() : undefined) }),
      onSuccess: async () => { localStorage.removeItem(key); uploads.current.delete(c.lessonId); patch(c.lessonId, { progress: 100, state: 'done' }); toast.success('Upload complete. The video is being prepared for playback.'); try { await poll({ data: { courseId } }); } catch { /* polling continues */ } await refresh(); },
    });
    uploads.current.set(c.lessonId, upload); localStorage.setItem(key, c.videoId);
    patch(c.lessonId, { name: f.name, progress: 0, state: 'uploading', error: undefined });
    if (!c.fresh && saved === c.videoId) { const [previous] = await upload.findPreviousUploads(); if (previous) upload.resumeFromPreviousUpload(previous); }
    upload.start();
  }

  function choose(f: File | undefined | null) { if (!f) return; const e = validateVideoFile(f); setFileError(e ?? ''); setFile(e ? null : f); if (!e && !form.title.trim()) setForm(p => ({ ...p, title: sanitizeTitle(f.name.replace(/\.[^.]+$/, '')) })); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (inFlight.current || !file) return;
    const title = sanitizeTitle(form.title); if (!title) { toast.error('Lesson title is required'); return; }
    inFlight.current = true; setSubmitting(true); requestId.current ??= crypto.randomUUID();
    try {
      const c = await create({ data: { courseId, title, description: form.description, position: form.position === '' ? null : Math.max(0, Math.floor(Number(form.position))), requestId: requestId.current, autoPublish: form.autoPublish, file: { name: file.name, size: file.size, type: file.type } } });
      await refresh(); await startTransfer(file, c);
      setOpen(false); setFile(null); setForm({ title: '', description: '', position: '', autoPublish: true }); requestId.current = null;
    } catch (err) { toast.error(friendlyError(err, 'Lesson could not be created. Your details are still here; please try again.')); }
    finally { inFlight.current = false; setSubmitting(false); }
  }
  async function resumeWith(f: File | undefined) {
    const id = resumeFor.current; resumeFor.current = null; if (!f || !id) return;
    const e = validateVideoFile(f); if (e) { toast.error(e); return; }
    setBusy(id); try { const c = await resume({ data: { lessonId: id, file: { name: f.name, size: f.size, type: f.type } } }); await startTransfer(f, c); } catch (err) { toast.error(friendlyError(err, 'Upload could not be resumed. Select the original video file and try again.')); } finally { setBusy(''); }
  }
  async function act(id: string, run: () => Promise<unknown>, ok: string) { if (actionInFlight.current) return false; actionInFlight.current = true; setBusy(id); setActionError(''); try { await run(); await refresh(); toast.success(ok); return true; } catch (err) { const text = friendlyError(err, 'The change could not be saved. Check your connection and try again.'); setActionError(text); toast.error(text); return false; } finally { actionInFlight.current = false; setBusy(''); } }
  async function confirmDelete() {
    const l = deleting; if (!l) return; uploads.current.get(l.id)?.abort(true).catch(() => undefined); uploads.current.delete(l.id);
    const saved = await act(l.id, async () => { const r = await remove({ data: { lessonId: l.id, deleteVideo } }); setTransfers(p => { const n = { ...p }; delete n[l.id]; return n; }); return r; }, 'Lesson deleted'); if (saved) { setDeleting(null); setDeleteVideo(false); }
  }

  function status(l: Lesson) {
    const t = transfers[l.id];
    if (t && t.state !== 'done') return t.state === 'error' ? 'Upload interrupted' : t.state === 'paused' ? `Paused · ${t.progress}%` : `Uploading · ${t.progress}%`;
    if (l.video_status === 'ready') return l.status === 'published' ? 'Published' : 'Ready · draft';
    if (l.video_status === 'processing') return `Processing${encode[l.id] ? ` · ${encode[l.id]}%` : ''}`;
    if (l.video_status === 'error') return 'Video failed — upload again';
    if (l.status === 'published') return 'Published details · video unavailable';
    return t?.state === 'done' ? 'Processing' : 'Waiting for video';
  }

  function videoActions(l: Lesson) {
    const t = transfers[l.id]; const uploading = t && t.state !== 'done';
    return <div className="flex flex-wrap gap-2 [&_button]:min-h-11">
      {t?.state === 'uploading' && <Button size="sm" variant="outline" onClick={() => { void uploads.current.get(l.id)?.abort(); patch(l.id, { state: 'paused' }); }}><X />Pause upload</Button>}
      {(t?.state === 'paused' || t?.state === 'error') && uploads.current.get(l.id) && <Button size="sm" variant="outline" onClick={() => { patch(l.id, { state: 'uploading', error: undefined }); uploads.current.get(l.id)?.start(); }}><RotateCcw />{t.state === 'error' ? 'Retry' : 'Resume'}</Button>}
      {!uploading && l.status === 'draft' && (l.video_status === 'unconfigured' || l.video_status === 'error') && t?.state !== 'done' && <Button size="sm" variant="outline" disabled={busy === l.id} onClick={() => { resumeFor.current = l.id; resumeInput.current?.click(); }}><Upload />{l.video_status === 'error' ? 'Upload again' : 'Resume upload'}</Button>}
    </div>;
  }

  return <section aria-label="Course lessons" className="@container">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-semibold">{courseTitle}</h2><p className="mt-1 text-sm text-muted-foreground">{sorted.length} lesson{sorted.length === 1 ? '' : 's'}</p></div><Button onClick={() => setOpen(true)}><Plus />Add lesson</Button></div>
    {sorted.length > 0 && <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <label className="min-w-0 text-sm">Search lessons<Input type="search" className="mt-2 h-11" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label className="text-sm">Visibility<select className="mt-2 block h-11 w-full rounded-md border bg-background px-3" value={filter} onChange={e => { const value = e.target.value; if (value === 'all' || value === 'published' || value === 'draft') setFilter(value); }}><option value="all">All lessons</option><option value="published">Published</option><option value="draft">Drafts</option></select></label>
      <p role="status" className="text-sm text-muted-foreground sm:col-span-2">{rows.length} of {sorted.length} lessons · {lessons.filter(l => l.status === 'published').length} published · {lessons.filter(l => l.status === 'draft').length} drafts</p>
      {filtered && <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button variant="outline" className="min-h-11" onClick={() => { setSearch(''); setFilter('all'); }}>Clear filters</Button><p className="text-sm text-muted-foreground">Clear filters to change lesson order.</p></div>}
    </div>}
    {actionError && !editing && !visibility && !deleting && <p role="alert" className="mt-4 text-sm text-destructive">{actionError}</p>}
    {pollError && <p role="alert" className="mt-4 text-sm text-destructive">{pollError}</p>}
    <input ref={resumeInput} type="file" accept="video/*" className="hidden" onChange={e => { void resumeWith(e.target.files?.[0]); e.target.value = ''; }} />
    {sorted.length === 0 ? <div className="mt-6 border border-dashed p-10 text-center"><p className="font-medium">No lessons yet</p><p className="mt-2 text-sm text-muted-foreground">Add your first lesson and upload its video.</p><Button className="mt-5" onClick={() => setOpen(true)}><Upload />Upload video</Button></div> :
      rows.length === 0 ? <div className="mt-6 border-y py-8"><p className="font-medium">No matching lessons</p><p className="mt-2 text-sm text-muted-foreground">Try another search or clear the filters.</p></div> :
      <ol aria-label="Lesson list" aria-busy={!!busy} className="mt-6 grid grid-cols-1 gap-4 @min-[520px]:grid-cols-2 @min-[840px]:grid-cols-3 @min-[1120px]:grid-cols-4">{rows.map(({ lesson: l, index: i }) => <li key={l.id} className="flex min-w-0 flex-col overflow-hidden rounded-md border bg-background">
        <Button variant="ghost" aria-label={`Edit ${l.title}`} disabled={!!busy} className="h-auto w-full flex-col items-stretch justify-start gap-0 rounded-none p-0 text-left whitespace-normal" onClick={e => { editTrigger.current = e.currentTarget; setActionError(''); setDiscardEdit(false); setCoverChange(null); setCoverBusy(false); setCoverPending(false); setEditing(l); }}>
          <LessonPoster key={`${l.id}:${coverRevision}`} lessonId={l.id} number={i + 1} />
          <span className="block w-full p-3"><span className="line-clamp-2 block min-h-12 break-words text-base font-semibold leading-6">{l.title}</span><span className="mt-2 flex flex-wrap items-center gap-2"><span className="rounded-sm border px-1.5 py-0.5 text-xs font-normal">{l.status === 'published' ? 'Published' : 'Draft'}</span><span className={`rounded-sm px-1.5 py-0.5 text-xs ${toneClass[statusTone(status(l))]}`}>{l.video_status === 'ready' ? 'Video ready' : status(l)}</span></span><span className="mt-2 block text-xs font-normal text-muted-foreground">Length {fmt(l.duration_seconds)}</span></span>
        </Button>
        <div className="mt-auto flex flex-wrap items-center gap-1 border-t px-2 py-1 [&_button]:min-h-11 [&_button]:min-w-11">
          <Button size="icon" variant="ghost" title="Move lesson up" aria-label={`Move ${l.title} up`} disabled={filtered || i === 0 || !!busy} onClick={() => act(l.id, () => move({ data: { lessonId: l.id, direction: 'up' } }), 'Order saved')}><ArrowUp /></Button>
          <Button size="icon" variant="ghost" title="Move lesson down" aria-label={`Move ${l.title} down`} disabled={filtered || i === sorted.length - 1 || !!busy} onClick={() => act(l.id, () => move({ data: { lessonId: l.id, direction: 'down' } }), 'Order saved')}><ArrowDown /></Button>
          {(l.video_status === 'ready' || l.status === 'published') && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => { setActionError(''); setVisibility(l); }}>{l.status === 'published' ? 'Unpublish' : 'Publish'}</Button>}
          <Button size="icon" variant="ghost" title="Delete lesson" aria-label={`Delete ${l.title}`} disabled={!!busy} onClick={() => { setActionError(''); setDeleteVideo(false); setDeleting(l); }}><Trash2 /></Button>
        </div>
      </li>)}</ol>}

    {Object.entries(transfers).some(([, t]) => t.state !== 'done') && !open && <div role="status" aria-label="Uploads in progress" className="fixed bottom-20 right-4 z-30 w-72 max-w-[calc(100vw-2rem)] lg:bottom-4 rounded-md border bg-background p-4 shadow-lg"><p className="mb-2 text-sm font-medium">Uploading videos</p>{Object.entries(transfers).filter(([, t]) => t.state !== 'done').map(([id, t]) => <div key={id} className="mt-2 text-xs"><p className="truncate">{sorted.find(l => l.id === id)?.title ?? 'Lesson'} · {t.state === 'uploading' ? `${t.progress}%` : t.state}</p><div className="mt-1 h-1 bg-surface"><div className="h-full bg-foreground" style={{ width: `${t.progress}%` }} /></div></div>)}<p className="mt-3 text-xs text-muted-foreground">Keep this page open. You can keep editing.</p></div>}
    <Dialog open={open} onOpenChange={v => { if (!submitting) setOpen(v); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Add lesson</DialogTitle><DialogDescription>Choose your lesson video. Interrupted uploads retry automatically while this page stays open.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <label className="block space-y-2 text-sm"><span>Lesson title</span><Input value={form.title} required maxLength={160} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
        <label className="block space-y-2 text-sm"><span>Description (optional)</span><Textarea value={form.description} maxLength={2000} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
        <div onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]); }} className={`border border-dashed p-6 text-center text-sm ${dragging ? 'bg-surface' : ''}`}>
          <Upload className="mx-auto mb-3 size-6" /><p>{file ? `${file.name} · ${(file.size / 1024 ** 2).toFixed(0)} MB` : 'Drag a video here, or'}</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => fileInput.current?.click()}>{file ? 'Choose another file' : 'Choose video file'}</Button><input ref={fileInput} aria-label="Lesson video file" type="file" accept="video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v,.mpg,.mpeg" className="sr-only" onChange={e => choose(e.target.files?.[0])} />
          <p className="mt-3 text-xs text-muted-foreground">MP4, MOV, MKV, WebM, AVI or MPEG · up to 15 GB</p>{fileError && <p role="alert" className="mt-2 text-xs text-destructive">{fileError}</p>}
        </div>
        <label className="block space-y-2 text-sm"><span>Lesson position (optional)</span><Input type="number" min={1} placeholder="Last" value={form.position} onChange={e => setForm({ ...form, position: e.target.value })} /></label>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={form.autoPublish} onChange={e => setForm({ ...form, autoPublish: e.target.checked })} />Publish automatically when the video is ready</label>
        <p className="text-xs text-muted-foreground">{form.autoPublish ? 'Students with course access can see this lesson after video preparation and protection checks pass, if the course is published.' : 'This lesson stays a draft after upload. Publish it separately when you are ready.'}</p>
        <Button className="w-full" disabled={submitting || !file || !form.title.trim()}><Upload />{submitting ? 'Starting upload…' : 'Upload lesson'}</Button>
      </form></DialogContent></Dialog>

    <Dialog open={!!editing} onOpenChange={v => { if (!v) closeEdit(); }}><DialogContent onCloseAutoFocus={e => { e.preventDefault(); editTrigger.current?.focus(); }} className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Edit lesson</DialogTitle><DialogDescription>Update the lesson details students see.</DialogDescription></DialogHeader>
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      {editing && <LessonCoverPicker key={editing.id} lessonId={editing.id} disabled={!!busy} onChange={setCoverChange} onBusyChange={setCoverBusy} onPendingChange={setCoverPending} />}
      {editing && <section aria-label="Lesson video" className="border-y py-4"><h3 className="text-sm font-semibold">Lesson video</h3><p role="status" className="my-2 text-sm text-muted-foreground">{status(original ?? editing)}</p>{videoActions(original ?? editing)}{transfers[editing.id]?.error && <p role="alert" className="mt-2 text-sm text-destructive">{transfers[editing.id]?.error?.replaceAll('Bunny', 'The video service')}</p>}</section>}
      {editing && <form className="space-y-4" onSubmit={async e => { e.preventDefault(); if (coverBusy || coverPending) return; const l = editing; const details = { lessonId: l.id, title: l.title, description: l.description, autoPublish: l.auto_publish }; const saved = await act(l.id, () => coverChange ? saveCover({ data: { ...details, coverPath: coverChange.path, expectedPath: coverChange.expected } }) : update({ data: details }), 'Lesson saved'); if (saved) { setCoverChange(null); setCoverRevision(n => n + 1); setEditing(null); } }}>
        <label className="block space-y-2 text-sm"><span>Lesson title</span><Input value={editing.title} required maxLength={160} onChange={e => setEditing({ ...editing, title: e.target.value })} /></label>
        <label className="block space-y-2 text-sm"><span>Description (optional)</span><Textarea value={editing.description} maxLength={2000} onChange={e => setEditing({ ...editing, description: e.target.value })} /></label>
        {editing.status === 'draft' && editing.video_status !== 'ready' && <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={editing.auto_publish} onChange={e => setEditing({ ...editing, auto_publish: e.target.checked })} />Publish automatically when the video is ready</label>}
        {dirty && <p role="status" className="text-sm text-muted-foreground">Unsaved changes</p>}
        <div className="flex flex-wrap gap-3"><Button className="min-h-11" disabled={!!busy || coverBusy || coverPending}>{busy ? 'Saving…' : actionError ? 'Retry save' : 'Save lesson'}</Button><Button type="button" variant="outline" className="min-h-11" disabled={!!busy || coverBusy} onClick={closeEdit}>Cancel</Button></div></form>}
      {discardEdit && <div className="border-t pt-4"><p className="text-sm font-medium">Discard your unsaved lesson changes?</p><div className="mt-3 flex flex-wrap gap-3"><Button variant="outline" className="min-h-11" onClick={() => setDiscardEdit(false)}>Keep editing</Button><Button variant="destructive" className="min-h-11" onClick={() => { setDiscardEdit(false); setCoverChange(null); setEditing(null); }}>Discard changes</Button></div></div>}
    </DialogContent></Dialog>

    <Dialog open={!!visibility} onOpenChange={v => { if (!v && !busy) setVisibility(null); }}><DialogContent><DialogHeader><DialogTitle>{visibility?.status === 'published' ? 'Hide lesson from students?' : 'Publish lesson?'}</DialogTitle><DialogDescription>{visibility?.title}. {visibility?.status === 'published' ? 'Students will lose access to this lesson until it is published again. Saved progress is kept.' : 'Students with course access can view this lesson if the course is published. Video protection checks must still pass.'}</DialogDescription></DialogHeader>
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      <div className="flex flex-wrap gap-3"><Button disabled={!!busy} onClick={async () => { const l = visibility; if (!l) return; const saved = await act(l.id, () => publish({ data: { lessonId: l.id, published: l.status !== 'published' } }), l.status === 'published' ? 'Lesson unpublished' : 'Lesson published'); if (saved) setVisibility(null); }}>{busy ? 'Saving…' : visibility?.status === 'published' ? 'Unpublish lesson' : 'Publish lesson'}</Button><Button variant="outline" disabled={!!busy} onClick={() => setVisibility(null)}>Cancel</Button></div>
    </DialogContent></Dialog>
    <Dialog open={!!deleting} onOpenChange={v => { if (!busy && !v) setDeleting(null); }}><DialogContent><DialogHeader><DialogTitle>Delete “{deleting?.title}”?</DialogTitle><DialogDescription>Students will no longer see this lesson. This cannot be undone.</DialogDescription></DialogHeader>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={deleteVideo} onChange={e => setDeleteVideo(e.target.checked)} />Also permanently delete the uploaded video (unfinished empty uploads are always cleaned up)</label>
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      <div className="flex flex-wrap gap-3"><Button variant="destructive" disabled={!!busy} onClick={confirmDelete}><Trash2 />Delete lesson</Button><Button variant="outline" onClick={() => setDeleting(null)}>Keep lesson</Button></div>
    </DialogContent></Dialog>
  </section>;
}
