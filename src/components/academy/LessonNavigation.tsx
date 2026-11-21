import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StudentLessonCover } from './StudentLessonCover';
import { courseProgress } from '@/lib/course-progress';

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

export function LearningOutline({ lessons, selected, onSelect, modules, progress, covers }: Props & { modules: Module[]; progress: Progress[]; covers?: Map<string, string> }) {
  const completed = new Set(progress.filter(p => p.completed).map(p => p.lesson_id));
  const { completed: count, total, percent } = courseProgress(lessons, progress);
  return <aside aria-label="Course lessons">
    <h2 className="mb-3 font-semibold">Course lessons</h2>
    {lessons.length > 0 && <div className="mb-6">
      <p className="text-sm text-muted-foreground">{count} of {total} lessons completed · {percent}%</p>
      <progress aria-label="Saved course completion" value={count} max={total} className="mt-3 h-2 w-full accent-primary" />
    </div>}
    {[...modules].sort((a, b) => a.position - b.position).map(m => {
      const rows = lessons.filter(l => l.module_id === m.id);
      return rows.length > 0 ? <section key={m.id} className="mb-6">
        <h3 className="mb-3 break-words text-xs uppercase text-muted-foreground">{m.title}</h3>
        <ol className="space-y-1">{rows.map(l => <li key={l.id}>
          <Button aria-current={selected === l.id ? 'true' : undefined} variant={selected === l.id ? 'secondary' : 'ghost'} className="h-auto min-h-11 w-full justify-start whitespace-normal py-3 text-left" onClick={() => onSelect(l.id)}>
            {covers?.has(l.id) ? <StudentLessonCover url={covers.get(l.id)} className="aspect-video w-14 shrink-0 rounded-sm" /> : completed.has(l.id) ? <CheckCircle2 aria-hidden="true" /> : <BookOpen aria-hidden="true" />}
            <span className="min-w-0 break-words">{l.title}{completed.has(l.id) ? <span className="mt-1 block text-xs font-normal text-muted-foreground">Completed</span> : <span className="mt-1 block text-xs font-normal text-muted-foreground">{progress.some(p => p.lesson_id === l.id && (p.position_seconds ?? 0) > 0) ? 'In progress' : 'Not completed'}</span>}</span>
          </Button>
        </li>)}</ol>
      </section> : null;
    })}
    {!lessons.length && <p className="text-sm text-muted-foreground">No lessons are ready yet.</p>}
  </aside>;
}