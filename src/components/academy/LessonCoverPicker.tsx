import { useEffect, useId, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ImageUp, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { coverFileProblem, coverSizeProblem } from '@/lib/course-cover';
import { readImageSize } from '@/lib/course-cover-upload';
import { getLessonCoverInfo } from '@/lib/lesson-cover.functions';
import { uploadLessonCover } from '@/lib/lesson-cover-upload';

export function LessonCoverPicker({ lessonId, disabled, onChange, onBusyChange, onPendingChange }: {
  lessonId: string; disabled: boolean; onChange: (value: { path: string; expected: string | null } | null) => void; onBusyChange: (busy: boolean) => void; onPendingChange: (pending: boolean) => void;
}) {
  const load = useServerFn(getLessonCoverInfo); const id = useId(); const input = useRef<HTMLInputElement>(null);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof getLessonCoverInfo>> | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [reload, setReload] = useState(0);
  const [preview, setPreview] = useState<string | null>(null); const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null); const [uploaded, setUploaded] = useState(false);
  const [checking, setChecking] = useState(false); const job = useRef<ReturnType<typeof uploadLessonCover> | null>(null);
  const generation = useRef(0); const occupied = useRef(false);
  useEffect(() => {
    let stopped = false; setLoading(true); setInfo(null); setError('');
    void load({ data: { lessonId } }).then(r => { if (!stopped) setInfo(r); }).catch(() => { if (!stopped) setError('Cover details could not be loaded. Please retry.'); }).finally(() => { if (!stopped) setLoading(false); });
    return () => { stopped = true; };
  }, [load, lessonId, reload]);
  useEffect(() => () => { generation.current++; job.current?.cancel(); }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  function finish() { occupied.current = false; setChecking(false); setProgress(null); job.current = null; onBusyChange(false); }
  function cancel() { generation.current++; job.current?.cancel(); setFile(null); setPreview(null); setUploaded(false); onChange(null); onPendingChange(false); finish(); if (input.current) input.current.value = ''; }
  async function choose(next: File | undefined) {
    if (!next || disabled || occupied.current || !info?.configured) return;
    const problem = coverFileProblem(next); setError(problem ?? ''); if (problem) return;
    occupied.current = true; const attempt = ++generation.current;
    setChecking(true); onBusyChange(true);
    try {
      const dimensions = await readImageSize(next); if (generation.current !== attempt) return;
      const sizeProblem = coverSizeProblem(dimensions.width, dimensions.height); if (sizeProblem) throw new Error(sizeProblem);
      setFile(next); setPreview(URL.createObjectURL(next)); setUploaded(false); onChange(null); onPendingChange(true); setChecking(false);
    } catch (e) { if (generation.current === attempt) setError(e instanceof Error ? e.message : 'Choose another picture.'); }
    finally { if (generation.current === attempt) finish(); }
  }
  async function upload() {
    if (!file || occupied.current || disabled || !info?.configured) return;
    occupied.current = true; const attempt = ++generation.current; setError(''); setProgress(0); onBusyChange(true);
    const transfer = uploadLessonCover(file, lessonId, pct => { if (generation.current === attempt) setProgress(pct); }); job.current = transfer;
    try {
      const r = await transfer.promise; if (generation.current !== attempt) return;
      onChange({ path: r.path, expected: info.path }); onPendingChange(false); setUploaded(true);
    } catch (e) { if (generation.current === attempt && !(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error ? e.message : 'The cover could not be uploaded. Please retry.'); }
    finally { if (generation.current === attempt) finish(); }
  }
  const active = checking || progress !== null; const shown = preview ?? info?.url;
  return <section aria-label="Lesson cover photo" className="space-y-3 border-y py-4 text-sm">
    <h3 className="font-semibold">Cover photo</h3>
    {shown && <img src={shown} alt="Lesson cover preview" className="aspect-video w-full rounded-md border bg-surface object-contain" onError={() => { if (!preview) { setInfo(p => p ? { ...p, url: null } : p); setError('The saved cover could not be opened. Please retry.'); } }} />}
    {loading ? <p role="status" className="text-muted-foreground">Checking cover availability…</p> : info && !info.configured ? <p role="status" className="text-muted-foreground">Cover uploads are awaiting activation. Existing lesson editing is still available.</p> : null}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {active && <div role="status">{progress !== null && <Progress value={progress} aria-label="Cover upload progress" />}<p>{checking ? 'Checking picture…' : `Uploading cover… ${progress}%`}</p></div>}
    {uploaded && <p role="status" className="text-muted-foreground">Cover uploaded. Save lesson to use it.</p>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Lesson cover photo file" aria-describedby={`${id}-help`} className="sr-only" tabIndex={-1} disabled={disabled || active || !info?.configured} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
    <div className="flex flex-wrap gap-2 [&_button]:min-h-11">
      <Button type="button" variant="outline" disabled={disabled || active || loading || !info?.configured} onClick={() => input.current?.click()}><ImageUp />{shown ? 'Replace cover photo' : 'Choose cover photo'}</Button>
      {file && !uploaded && !active && <Button type="button" variant="outline" disabled={disabled} onClick={() => void upload()}>{error ? <RotateCcw /> : <ImageUp />}{error ? 'Retry cover upload' : 'Upload cover photo'}</Button>}
      {(file || active) && <Button type="button" variant="outline" disabled={disabled} onClick={cancel}><X />{active ? 'Cancel cover upload' : 'Cancel cover change'}</Button>}
      {!loading && error && !file && <Button type="button" variant="outline" disabled={disabled} onClick={() => setReload(n => n + 1)}><RotateCcw />Retry cover details</Button>}
    </div>
    <p id={`${id}-help`} className="text-xs text-muted-foreground">JPG, PNG or WebP · up to 5 MB · 600×300 to 6000×6000 pixels.</p>
  </section>;
}