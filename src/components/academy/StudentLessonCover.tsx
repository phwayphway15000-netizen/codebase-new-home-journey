import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BookOpen } from 'lucide-react';
import { getStudentLessonCovers, type StudentCover } from '@/lib/student-lesson-cover.functions';

export function useStudentLessonCovers(courseId: string | undefined, enabled: boolean) {
  const fetchCovers = useServerFn(getStudentLessonCovers);
  const q = useQuery({ queryKey: ['student', 'lesson-covers', courseId], enabled: !!courseId && enabled, staleTime: 60_000, refetchInterval: 90_000, retry: 1,
    queryFn: async () => (await fetchCovers({ data: { courseId: courseId! } })).covers });
  const map = new Map<string, string>(); (enabled ? q.data ?? [] : []).forEach((c: StudentCover) => map.set(c.lessonId, c.url));
  return map;
}

/** Decorative picture with icon fallback when missing, expired or broken. */
export function StudentLessonCover({ url, className = '' }: { url: string | undefined; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const show = url && failed !== url;
  return <div className={`relative overflow-hidden bg-muted ${className}`} aria-hidden="true">
    {show ? <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(url)} className="size-full object-cover" />
      : <div className="flex size-full items-center justify-center text-muted-foreground"><BookOpen className="size-5" /></div>}
  </div>;
}
