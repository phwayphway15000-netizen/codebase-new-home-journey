import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getStudentLessonProgress } from '@/lib/admin-progress.functions';

/** One student's progress in one course, shown inside the student profile. Uses the existing permission-checked report. */
export function StudentCourseProgress({ courseId, studentId }: { courseId: string; studentId: string }) {
  const load = useServerFn(getStudentLessonProgress);
  const q = useQuery({ queryKey: ['admin', 'student-lessons', courseId, studentId], queryFn: () => load({ data: { courseId, studentId } }) });
  if (q.isPending) return <p className="mt-2 text-xs text-muted-foreground">Loading progress…</p>;
  if (q.isError) return <p className="mt-2 text-xs text-muted-foreground">Progress could not be loaded. <button type="button" className="underline" onClick={() => void q.refetch()}>Try again</button></p>;
  const total = q.data.length; const done = q.data.filter(l => l.completed_at).length; const percent = total ? Math.floor((done * 100) / total) : 0;
  return <div className="mt-3"><div className="flex items-center justify-between text-sm"><span>Progress</span><span className="font-medium">{percent}% · {done} of {total} lessons</span></div>
    <progress aria-label="Course progress" value={percent} max={100} className="mt-2 h-2 w-full appearance-none overflow-hidden rounded-sm bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary" /></div>;
}
