import { isUsableImageLink } from '@/lib/course-image';
import { CoverImagePicker } from './CoverImagePicker';
import { removeCovers } from '@/lib/course-cover-upload';
import { useRef, useState } from 'react';
import { ArrowLeft, Eye, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { courseSchema } from '@/lib/lms-rules';
import { courseEditorError, suggestedCourseSlug } from './course-editor-feedback';

export type CourseDraft = {
  id: string; slug: string; title: string; description: string; category: string;
  thumbnail: string; price_approved: boolean; price_mmk: number | null;
  access_days: number | null; status: 'draft' | 'published';
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-2 text-sm"><span>{label}</span>{children}</label>;
}

export function CourseEditor({ initial, onClose, onSave }: {
  initial: CourseDraft; onClose: () => void; onSave: (draft: CourseDraft) => Promise<void>;
}) {
  const [form, setForm] = useState(initial);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const [customSlug, setCustomSlug] = useState(!!initial.id || !!initial.slug);
  const [uploading, setUploading] = useState(false);
  const uploads = useRef<string[]>([]);
  function leave() { void removeCovers(uploads.current); uploads.current = []; onClose(); }
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  function close() { if (busy || uploading) return; if (dirty) setDiscard(true); else leave(); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy || uploading) return;
    const parsed = courseSchema.safeParse({ ...form, id: form.id || undefined });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(field === 'slug' ? 'Use lowercase English letters, numbers and hyphens for the course link name (up to 120 characters).' : 'Check the course fields. Price and access duration must be whole numbers.');
      setReview(false); return;
    }
    setError('');
    if (!review) { setReview(true); return; }
    setBusy(true);
    try { await onSave(form); const stale = [...uploads.current, initial.thumbnail].filter(u => u && u !== form.thumbnail); uploads.current = []; void removeCovers(stale); onClose(); } catch (e) { setError(courseEditorError(e)); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={v => { if (!v) close(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" onEscapeKeyDown={e => { if (busy || uploading) e.preventDefault(); }}>
    <DialogHeader><DialogTitle>{discard ? 'Discard unsaved changes?' : review ? 'Review course' : initial.id ? 'Edit course' : 'Set up course'}</DialogTitle><DialogDescription>{discard ? 'The saved course will stay unchanged.' : review ? 'Review the details below. Nothing changes until you save.' : 'Course details, pricing and visibility.'}</DialogDescription></DialogHeader>
    {discard ? <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => setDiscard(false)}>Keep editing</Button><Button variant="destructive" onClick={leave}>Discard changes</Button></div> : <form onSubmit={submit} className="space-y-6" aria-busy={busy}>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {review ? <section aria-label="Course details preview" className="space-y-4 break-words">
        <p className="text-xs text-muted-foreground">UNSAVED COURSE PREVIEW · DETAILS ONLY</p>
        {isUsableImageLink(form.thumbnail) && <img src={form.thumbnail} alt="Cover preview" className="aspect-[2.5/1] w-full rounded-lg object-cover" />}<h2 className="text-xl font-semibold">{form.title}</h2><p className="whitespace-pre-wrap text-sm">{form.description || 'No description added.'}</p>
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">{[
          ['Category', form.category], ['Course link', `/courses/${form.slug}`],
          ['Price', form.price_mmk === null ? 'Not set' : `${form.price_mmk.toLocaleString()} MMK · ${form.price_approved ? 'Approved' : 'Unapproved'}`],
          ['Access duration', form.access_days === null ? 'Not set' : `${form.access_days} days`],
          ['Visibility after saving', form.status === 'published' ? 'Published' : 'Draft — not listed for students'],
          ['Cover image', form.thumbnail ? (isUsableImageLink(form.thumbnail) ? 'Set' : 'Invalid link — default cover used') : 'Default cover'],
        ].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 break-all">{value}</dd></div>)}</dl>
        <p className="border-t pt-4 text-sm text-muted-foreground">{form.status === 'published' ? 'Saving makes these course details public. Lesson visibility and payment availability still follow their existing checks.' : 'Save the draft first, then add lessons from Courses & lessons.'}</p>
      </section> : <>
        <fieldset className="space-y-4"><legend className="mb-3 font-semibold">1. Course details</legend>
          <Field label="Course title"><Input value={form.title} required maxLength={160} disabled={busy} onChange={e => setForm({ ...form, title: e.target.value, ...(!customSlug ? { slug: suggestedCourseSlug(e.target.value) } : {}) })} /></Field>
          <Field label="Description"><Textarea value={form.description} maxLength={5000} onChange={e => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Category"><Input value={form.category} required maxLength={100} onChange={e => setForm({ ...form, category: e.target.value })} /></Field>
          <Field label="Course link name"><Input value={form.slug} required maxLength={120} pattern="[a-z0-9-]+" aria-describedby="course-link-help" onChange={e => { setCustomSlug(true); setForm({ ...form, slug: e.target.value }); }} /></Field>
          <p id="course-link-help" className="break-all text-xs text-muted-foreground">/courses/{form.slug || 'course-name'}{initial.id ? ' · Changing this name changes the course address.' : ''}</p>
          <CoverImagePicker value={form.thumbnail} disabled={busy} onBusyChange={setUploading} onUploaded={url => { uploads.current.push(url); setForm(f => ({ ...f, thumbnail: url })); }} /><Field label="Or paste a cover image link (optional)"><Input value={form.thumbnail} maxLength={2000} onChange={e => setForm({ ...form, thumbnail: e.target.value })} /></Field>{form.thumbnail.trim() && !isUsableImageLink(form.thumbnail) && <p role="status" className="-mt-2 text-sm text-destructive">This doesn’t look like an image link (it should start with https://). Students will see the default cover instead.</p>}
        </fieldset>
        <fieldset className="space-y-4 border-t pt-4"><legend className="font-semibold">2. Price & access</legend>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Course price (MMK)"><Input type="number" min={0} step={1} value={form.price_mmk ?? ''} onChange={e => setForm({ ...form, price_mmk: e.target.value === '' ? null : Number(e.target.value), price_approved: false })} /></Field><Field label="Access duration (days)"><Input type="number" min={1} step={1} value={form.access_days ?? ''} onChange={e => setForm({ ...form, access_days: e.target.value === '' ? null : Number(e.target.value) })} /></Field></div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 size-4 shrink-0" checked={form.price_approved} onChange={e => setForm({ ...form, price_approved: e.target.checked })} />I confirm this is the owner-approved price, not temporary pricing.</label>
        </fieldset>
        <fieldset className="space-y-3 border-t pt-4"><legend className="font-semibold">3. Course visibility</legend><Field label="Visibility"><select className="h-11 w-full rounded-md border bg-background px-3 text-sm" value={form.status} onChange={e => setForm({ ...form, status: e.target.value === 'published' ? 'published' : 'draft' })}><option value="draft">Draft</option><option value="published">Published</option></select></Field></fieldset>
      </>}
      <div className="flex flex-wrap gap-3 border-t pt-4">{review && <Button type="button" variant="outline" disabled={busy} onClick={() => { setReview(false); setError(''); }}><ArrowLeft />Back to edit</Button>}<Button type="submit" disabled={busy || uploading}>{review ? <Save /> : <Eye />}{busy ? 'Saving…' : review ? form.status === 'published' ? 'Save published course' : 'Save draft' : 'Review course'}</Button><Button type="button" variant="ghost" disabled={busy} onClick={close}>Cancel</Button></div>
    </form>}
  </DialogContent></Dialog>;
}