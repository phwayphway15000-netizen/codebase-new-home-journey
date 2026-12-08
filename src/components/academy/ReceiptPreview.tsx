import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { FileText, LoaderCircle, RefreshCw, ZoomIn, ZoomOut, ExternalLink } from 'lucide-react';
import { getReceipt } from '@/lib/lms.functions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export function ReceiptPreview({ orderId, receiptPath, course, amount, className = 'mt-3 h-11' }: {
  orderId: string; receiptPath: string; course: string; amount: number; className?: string;
}) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" className={className}><FileText aria-hidden="true" />View receipt</Button>
    </DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-lg p-4 sm:p-6 [&>button:last-child]:size-11 [&>button:last-child]:flex [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:right-2 [&>button:last-child]:top-2">
      <DialogHeader className="pr-10 text-left">
        <DialogTitle>Receipt preview</DialogTitle>
        <DialogDescription className="break-words">{course} · {amount.toLocaleString()} MMK</DialogDescription>
      </DialogHeader>
      {open && <ReceiptImage key={orderId} orderId={orderId} receiptPath={receiptPath} />}
    </DialogContent>
  </Dialog>;
}

// Mounted only inside the open dialog: closing discards all links and ignores late responses.
function ReceiptImage({ orderId, receiptPath }: { orderId: string; receiptPath: string }) {
  const receipt = useServerFn(getReceipt);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const pdf = /\.pdf$/i.test(receiptPath);
  useEffect(() => {
    let active = true;
    setLoading(true); setFailed(false); setUrl(null); setImageLoaded(false); setZoom(false);
    receipt({ data: { orderId } }).then(result => {
      if (active) { if (result.url) setUrl(result.url); else setFailed(true); }
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderId, attempt, receipt]);

  const waiting = loading || (!failed && !!url && !pdf && !imageLoaded);
  return <>
      <div className="relative flex min-h-64 max-h-[60dvh] items-center justify-center overflow-auto rounded-md border bg-surface" aria-busy={waiting}>
        {waiting && <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />Loading receipt…</div>}
        {!loading && (failed || !url) ?
          <div role="alert" className="p-6 text-center"><p className="text-sm text-muted-foreground">Your receipt could not be loaded. Check your connection and try again.</p><Button variant="outline" className="mt-4 h-11" onClick={() => setAttempt(value => value + 1)}><RefreshCw />Retry</Button></div> : !loading && url && (pdf ?
          <object data={url} type="application/pdf" aria-label="Payment receipt PDF" className="h-[60dvh] w-full"><div className="p-6 text-center"><FileText className="mx-auto mb-3 size-8 text-muted-foreground" /><Button asChild variant="outline"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />Open PDF</a></Button></div></object> :
          <img src={url} alt="Payment receipt" className={zoom ? 'w-[200%] max-w-none shrink-0 self-start' : 'max-h-[60dvh] w-full object-contain'} onLoad={() => setImageLoaded(true)} onError={() => { setFailed(true); setUrl(null); }} />)}
      </div>
      {!waiting && !failed && url && <div className="flex items-center justify-end gap-2">
        {!pdf && <Button type="button" variant="outline" size="icon" className="size-11" aria-label={zoom ? 'Zoom out receipt' : 'Zoom in receipt'} title={zoom ? 'Zoom out' : 'Zoom in'} onClick={() => setZoom(value => !value)}>{zoom ? <ZoomOut /> : <ZoomIn />}</Button>}
      </div>}
  </>;
}