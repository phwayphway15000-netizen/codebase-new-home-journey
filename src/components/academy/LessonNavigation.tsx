import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StudentLessonCover } from './StudentLessonCover';
import { formatPosition } from '@/lib/course-progress';
import { courseCompletion, lessonStatus, type WatchStat } from '@/lib/watch-segments';

type Lesson = { id: string; module_id: string; title: string };
type Module = { id: string; title: string; position: number };
type Progress = { lesson_id: string; completed: boolean; position_seconds?: number };
type Props = { lessons: Lesson[]; selected: string; onSelect: (id: string) => void };

export function LessonNavigation({ lessons, selected, onSelect }: Props) {
  const index = lessons.findIndex(l => l.id === selected);
  if (index < 0) return null;
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  return <nav aria-label="Lesson navigation" className="mt-6 border-y py-4">
    <p className="mb-3 text-sm text-muted-foreground">Lesson {index + 1} of {lessons.length}</p>
    <div className="grid grid-cols-2 gap-3">
      <Button variant="outline" className="h-auto min-h-11 whitespace-normal py-3" disabled={!previous} onClick={() => { if (previous) onSelect(previous.id); }}><ArrowLeft />Previous lesson</Button>
      <Button className="h-auto min-h-11 whitespace-normal py-3" disabled={!next} onClick={() => { if (next) onSelect(next.id); }}>Next lesson<ArrowRight /></Button>
    </div>
  </nav>;
}

export function LearningOutline({ lessons, selected, onSelect, modules, progress, covers, watchStats = [] }: Props & { modules: Module[]; progress: Progress[]; covers?: Map<string, string>; watchStats?: WatchStat[] }) {
  const { done, total, percent } = courseCompletion(lessons.map(l => l.id), watchStats);
  return <aside aria-label="Course lessons">
    <h2 className="mb-3 font-semibold">Course lessons</h2>
    {lessons.length > 0 && <div className="mb-6">
      <p className="text-sm text-muted-foreground">{done} of {total} lessons completed · {percent}%</p>
    </div>}
    {[...modules].sort((a, b) => a.position - b.position).map(m => {
      const rows = lessons.filter(l => l.module_id === m.id);
      return rows.length > 0 ? <section key={m.id} className="mb-6">
        <h3 className="mb-3 break-words text-xs uppercase text-muted-foreground">{m.title}</h3>
        <ol className="space-y-1">{rows.map(l => <li key={l.id}>
          <Button aria-current={selected === l.id ? 'true' : undefined} variant={selected === l.id ? 'secondary' : 'ghost'} className="h-auto min-h-11 w-full justify-start whitespace-normal py-3 text-left" onClick={() => onSelect(l.id)}>
            {covers?.has(l.id) ? <StudentLessonCover url={covers.get(l.id)} className="aspect-video w-14 shrink-0 rounded-sm" /> : <BookOpen aria-hidden="true" />}
            <span className="min-w-0 break-words">{l.title}<span className="mt-1 block text-xs font-normal text-muted-foreground">{(()=>{const position=progress.find(p=>p.lesson_id===l.id)?.position_seconds??0;const st=lessonStatus(watchStats.find(w=>w.lesson_id===l.id),position);return st==='completed'?'Completed':st==='in_progress'?`In progress${position>0?` · Saved position ${formatPosition(position)}`:''}`:'Not started';})()}</span></span>
          </Button>
        </li>)}</ol>
      </section> : null;
    })}
    {!lessons.length && <p className="text-sm text-muted-foreground">No lessons are ready yet.</p>}
  </aside>;
}