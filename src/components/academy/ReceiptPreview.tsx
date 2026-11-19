import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { FileText, LoaderCircle, Maximize2, RefreshCw, ZoomIn, ZoomOut, ExternalLink } from 'lucide-react';
import { getReceipt } from '@/lib/lms.functions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export function ReceiptPreview({ orderId, receiptPath, course, amount, className = 'mt-4 size-24' }: {
  orderId: string; receiptPath: string; course: string; amount: number; className?: string;
}) {
  const receipt = useServerFn(getReceipt);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pdf = /\.pdf$/i.test(receiptPath);
  const tile = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  const fetchedAt = useRef(0);

  // Load only when the tile is near the screen; signed links last 60s, so refresh when reopened after ~50s.
  useEffect(() => {
    const el = tile.current; if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: '200px' });
    io.observe(el); return () => io.disconnect();
  }, []);
  const stale = open && Date.now() - fetchedAt.current > 50000;
  useEffect(() => {
    if (!visible && !open) return;
    if (url && !failed && !stale && attempt === 0) return;
    let active = true;
    setLoading(true); setFailed(false);
    receipt({ data: { orderId } }).then(result => {
      if (active) { fetchedAt.current = Date.now(); setUrl(result.url); }
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, visible, stale, attempt, receipt]);

  return <Dialog open={open} onOpenChange={value => { setOpen(value); setZoom(false); }}>
    <DialogTrigger asChild>
      <Button ref={tile} type="button" variant="outline" aria-label={`Preview receipt for ${course}`} title="Preview receipt"
        className={`group relative shrink-0 overflow-hidden rounded-md bg-surface p-0 ${className}`}>
        {loading ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none text-muted-foreground" /> : url && !pdf && !failed ?
          <img src={url} alt="Receipt thumbnail" loading="lazy" decoding="async" className="size-full object-contain p-1" onError={() => setFailed(true)} /> :
          <div className="flex flex-col items-center gap-1 text-muted-foreground"><FileText className="size-6" /><span className="text-xs">{pdf ? 'PDF' : 'Receipt'}</span></div>}
        <span aria-hidden className="absolute bottom-1 right-1 rounded-sm border bg-background/95 p-0.5"><Maximize2 className="size-3" /></span>
      </Button>
    </DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-lg p-4 sm:p-6">
      <DialogHeader className="pr-7 text-left">
        <DialogTitle>Receipt preview</DialogTitle>
        <DialogDescription className="break-words">{course} · {amount.toLocaleString()} MMK</DialogDescription>
      </DialogHeader>
      <div className="flex min-h-64 max-h-[60dvh] items-center justify-center overflow-auto rounded-md border bg-surface" aria-busy={loading}>
        {loading ? <div role="status" className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />Loading receipt…</div> : failed || !url ?
          <div role="alert" className="p-6 text-center"><p className="text-sm text-muted-foreground">Receipt preview unavailable.</p><Button variant="outline" className="mt-4" onClick={() => setAttempt(value => value + 1)}><RefreshCw />Retry</Button></div> : pdf ?
          <object data={url} type="application/pdf" aria-label="Payment receipt PDF" className="h-[60dvh] w-full"><div className="p-6 text-center"><FileText className="mx-auto mb-3 size-8 text-muted-foreground" /><Button asChild variant="outline"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />Open PDF</a></Button></div></object> :
          <img src={url} alt="Payment receipt" className={zoom ? 'w-[200%] max-w-none shrink-0 self-start' : 'max-h-[60dvh] w-full object-contain'} onError={() => setFailed(true)} />}
      </div>
      {!loading && url && <div className="flex items-center justify-end gap-2">
        {!pdf && !failed && <Button ref={tile} type="button" variant="outline" size="icon" aria-label={zoom ? 'Zoom out receipt' : 'Zoom in receipt'} title={zoom ? 'Zoom out' : 'Zoom in'} onClick={() => setZoom(value => !value)}>{zoom ? <ZoomOut /> : <ZoomIn />}</Button>}
        <Button asChild variant="outline" size="icon" title="Open receipt file" aria-label="Open receipt file"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink /></a></Button>
      </div>}
    </DialogContent>
  </Dialog>;
}