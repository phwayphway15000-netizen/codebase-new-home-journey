import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Play } from 'lucide-react';
import { getLessonPoster } from '@/lib/lesson-poster.functions';

export function LessonPoster({ lessonId, number }: { lessonId: string; number: number }) {
  const host = useRef<HTMLSpanElement>(null);
  const load = useServerFn(getLessonPoster);
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    setImage(null); let stopped = false; let requested = false;
    const request = () => {
      if (requested) return; requested = true;
      void load({ data: { lessonId } }).then(r => { if (!stopped) setImage(r.image); }).catch(() => { /* consistent placeholder */ });
    };
    const element = host.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') request();
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { observer?.disconnect(); request(); }
    }, { rootMargin: '120px' });
    observer?.observe(element);
    return () => { stopped = true; observer?.disconnect(); };
  }, [lessonId, load]);
  return <span ref={host} className="relative flex aspect-video w-full items-center justify-center overflow-hidden border-b bg-surface text-muted-foreground">
    {image ? <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain" onError={() => setImage(null)} /> : <Play aria-hidden="true" className="size-8" />}
    {!image && <span className="absolute bottom-2 left-3 text-xs font-normal">Video lesson</span>}
    <span className="absolute right-2 top-2 rounded-sm bg-background px-1.5 py-0.5 text-xs font-normal text-foreground">{number}</span>
  </span>;
}