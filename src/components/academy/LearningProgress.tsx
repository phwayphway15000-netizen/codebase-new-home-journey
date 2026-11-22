import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { formatPosition } from '@/lib/course-progress';
import { continueLearning } from '@/lib/student-learning';
import { Play } from 'lucide-react';

export function CompletionProgress({percent}:{percent:number}) {
 const safe=Math.max(0,Math.min(100,percent));
 return <div className="my-4"><div className="mb-2 flex items-center justify-between text-sm"><span>{safe}% completed</span></div><progress aria-label="Course completion" value={safe} max={100} className="h-2 w-full appearance-none overflow-hidden rounded-sm bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"/></div>;
}
export function ContinueLearningCard({selection}:{selection:ReturnType<typeof continueLearning>}) {
 if(!selection)return null;
 return <article className="mb-8 rounded-lg border bg-surface p-5 md:p-6"><p className="text-xs font-medium text-muted-foreground">CONTINUE LEARNING</p><h2 className="mt-2 text-xl font-semibold">{selection.course.title}</h2><p className="mt-2 text-sm">{selection.lesson.title}</p><p className="mt-1 text-xs text-muted-foreground">Saved position {formatPosition(selection.position)}</p><CompletionProgress percent={selection.percent}/><Button asChild className="min-h-12 w-full sm:w-auto"><Link to="/learn/$slug" params={{slug:selection.course.slug}} search={{lesson:selection.lesson.id}}><Play/>Continue learning</Link></Button></article>;
}