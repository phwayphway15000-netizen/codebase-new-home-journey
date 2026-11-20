import { useEffect, useId, useRef, useState } from 'react';
import { ImageUp, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { coverFileProblem, coverSizeProblem } from '@/lib/course-cover';
import { readImageSize, uploadCover, type CoverUpload } from '@/lib/course-cover-upload';
import { isUsableImageLink } from '@/lib/course-image';

export function CoverImagePicker({ value, onUploaded, onBusyChange, disabled }: {
  value: string; onUploaded: (url: string) => void; onBusyChange: (busy: boolean) => void; disabled?: boolean;
}) {
  const inputId = useId(); const input = useRef<HTMLInputElement>(null); const job = useRef<CoverUpload | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  useEffect(() => () => { job.current?.cancel(); }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const uploading = progress !== null;
  function finish() { job.current = null; setProgress(null); onBusyChange(false); if (input.current) input.current.value = ''; }
  async function choose(file: File | undefined) {
    if (!file || uploading) return;
    setError('');
    const problem = coverFileProblem(file);
    if (problem) { setError(problem); if (input.current) input.current.value = ''; return; }
    try { const s = await readImageSize(file); const p = coverSizeProblem(s.width, s.height); if (p) { setError(p); if (input.current) input.current.value = ''; return; } }
    catch (e) { setError(e instanceof Error ? e.message : 'This file could not be opened as a picture.'); return; }
    setPreview(URL.createObjectURL(file)); setProgress(0); onBusyChange(true);
    const upload = uploadCover(file, setProgress); job.current = upload;
    try { const { url } = await upload.promise; onUploaded(url); setPreview(null); }
    catch (e) { setPreview(null); if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error ? e.message : 'The picture could not be uploaded.'); }
    finally { finish(); }
  }
  const shown = preview ?? (isUsableImageLink(value) ? value : null);
  return <div className="space-y-3 text-sm">
    <span id={`${inputId}-label`} className="block">Cover image</span>
    <div className="overflow-hidden rounded-lg border bg-muted">{shown ? <img src={shown} alt="Course cover preview" className="aspect-[2.5/1] w-full object-cover" /> : <div className="flex aspect-[2.5/1] items-center justify-center text-muted-foreground">No cover yet — the default cover is used</div>}</div>
    {uploading && <div className="space-y-1" aria-live="polite"><Progress value={progress} aria-label="Upload progress" /><p className="text-muted-foreground">Uploading… {progress}%</p></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <input ref={input} id={inputId} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-labelledby={`${inputId}-label`} aria-describedby={`${inputId}-help`} tabIndex={-1} disabled={disabled || uploading} onChange={e => choose(e.target.files?.[0])} />
    <div className="flex flex-wrap gap-3">
      {uploading ? <Button type="button" variant="outline" className="min-h-11" onClick={() => job.current?.cancel()}><X />Cancel upload</Button>
        : <Button type="button" variant="outline" className="min-h-11 h-11" aria-describedby={`${inputId}-help`} disabled={disabled} onClick={() => input.current?.click()}>{uploading ? <Loader2 className="animate-spin" /> : <ImageUp />}{shown ? 'Replace cover image' : 'Upload cover image'}</Button>}
    </div>
    <p id={`${inputId}-help`} className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 5 MB, at least 600×300 pixels. A wide picture (about 2.5 : 1) looks best.</p>
  </div>;
}
