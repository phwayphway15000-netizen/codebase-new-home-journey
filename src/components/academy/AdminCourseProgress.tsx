import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getCourseProgress, getStudentLessonProgress, PROGRESS_PAGE_SIZE } from '@/lib/admin-progress.functions';

const when = (v: string | null) => v ? new Date(v).toLocaleString() : 'No activity yet';
const pct = (d: number, t: number) => t ? Math.floor((d * 100) / t) : 0;

export function AdminCourseProgress({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const [page, setPage] = useState(0); const [draft, setDraft] = useState(''); const [search, setSearch] = useState('');
  const [student, setStudent] = useState<{ id: string; name: string } | null>(null);
  const load = useServerFn(getCourseProgress); const loadLessons = useServerFn(getStudentLessonProgress);
  const q = useQuery({ queryKey: ['admin', 'course-progress', courseId, page, search], queryFn: () => load({ data: { courseId, page, search } }), placeholderData: keepPreviousData });
  const drill = useQuery({ queryKey: ['admin', 'student-lessons', courseId, student?.id], enabled: !!student, queryFn: () => loadLessons({ data: { courseId, studentId: student!.id } }) });
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / PROGRESS_PAGE_SIZE));
  return <section aria-labelledby="progress-heading" className="mt-10 border-t pt-8">
    <h2 id="progress-heading" className="text-xl font-semibold">Student progress</h2>
    <p className="mt-1 text-sm text-muted-foreground">A lesson counts as completed after the student watches at least 90% of it and reaches the end. This is based on what the video player reports, not proof of attention.</p>
    <form className="mt-4 flex max-w-md gap-2" onSubmit={e => { e.preventDefault(); setPage(0); setSearch(draft.trim()); }}>
      <label htmlFor="progress-search" className="sr-only">Search students</label>
      <Input id="progress-search" className="min-h-11" placeholder="Search name or email" value={draft} onChange={e => setDraft(e.target.value)} maxLength={100} />
      <Button type="submit" variant="outline" className="min-h-11"><Search aria-hidden="true" />Search</Button>
    </form>
    {q.isError ? <div className="mt-4"><p className="text-sm">Student progress could not be loaded.</p><Button variant="outline" className="mt-2 min-h-11" onClick={() => void q.refetch()}><RefreshCw aria-hidden="true" />Try again</Button></div>
      : q.isPending ? <p className="mt-4 text-sm text-muted-foreground">Loading student progress…</p>
      : !q.data.rows.length ? <p className="mt-4 text-sm text-muted-foreground">{search ? 'No students match this search.' : 'No students are enrolled in this course yet.'}</p>
      : <ul className="mt-4 divide-y rounded-md border">{q.data.rows.map(r => <li key={r.student_id}>
          <button type="button" className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 p-4 text-left hover:bg-surface" onClick={() => setStudent({ id: r.student_id, name: r.display_name || r.email })}>
            <span className="min-w-0 break-words"><span className="block font-medium">{r.display_name || r.email}</span><span className="block text-xs text-muted-foreground break-all">{r.email}</span></span>
            <span className="text-sm">{r.completed} of {r.total} completed · {pct(r.completed, r.total)}%<span className="block text-xs text-muted-foreground">Last activity: {when(r.last_activity)}</span></span>
          </button></li>)}</ul>}
    {q.data && q.data.total > PROGRESS_PAGE_SIZE && <div className="mt-4 flex items-center gap-3">
      <Button variant="outline" className="min-h-11" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
      <span className="text-sm text-muted-foreground">Page {page + 1} of {pages}</span>
      <Button variant="outline" className="min-h-11" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</Button>
    </div>}
    <Dialog open={!!student} onOpenChange={o => { if (!o) setStudent(null); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="break-words">{student?.name}</DialogTitle><DialogDescription>{courseTitle} · lesson progress</DialogDescription></DialogHeader>
        {drill.isError ? <Button variant="outline" className="min-h-11" onClick={() => void drill.refetch()}><RefreshCw aria-hidden="true" />Try again</Button>
          : drill.isPending ? <p className="text-sm text-muted-foreground">Loading…</p>
          : <ol className="divide-y">{drill.data.map(l => <li key={l.lesson_id} className="py-3">
              <p className="font-medium break-words">{l.title}</p>
              <p className="text-sm text-muted-foreground">{l.completed_at ? 'Completed' : l.watched_seconds > 0 || l.position_seconds > 0 ? 'In progress' : 'Not started'} · {pct(l.watched_seconds, l.duration_seconds)}% watched</p>
              <p className="text-xs text-muted-foreground">Last activity: {when(l.last_activity)}</p>
            </li>)}</ol>}
      </DialogContent>
    </Dialog>
  </section>;
}
