import { useRef } from 'react';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, Circle, LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { setLessonCompletion } from '@/lib/lesson-completion.functions';
import { studentQuery } from '@/lib/lms-query';

type Props = { lessonId: string; userId: string; completed: boolean; active: boolean };

export function LessonCompletion({ lessonId, userId, completed, active }: Props) {
  const save = useServerFn(setLessonCompletion);
  const cache = useQueryClient();
  const submitting = useRef(false);
  const requested = useRef(!completed);
  const mutationKey = ['lesson-completion', userId, lessonId];
  const pendingCount = useIsMutating({ mutationKey });
  const mutation = useMutation({
    mutationKey,
    mutationFn: (next: boolean) => save({ data: { lessonId, completed: next } }),
    onSuccess: result => {
      // A response from a departed account or a stale request must not replace current progress.
      cache.setQueryData(studentQuery.queryKey, previous => {
        if (previous?.profile?.id !== userId || result.user_id !== userId || result.lesson_id !== lessonId) return previous;
        const existing = previous.progress.find(p => p.lesson_id === lessonId);
        if (existing && Date.parse(existing.updated_at) > Date.parse(result.updated_at)) return previous;
        return { ...previous, progress: [...previous.progress.filter(p => p.lesson_id !== lessonId), result] };
      });
    },
    onSettled: () => {
      submitting.current = false;
      if (cache.getQueryData(studentQuery.queryKey)?.profile?.id === userId) {
        void cache.invalidateQueries({ queryKey: studentQuery.queryKey, exact: true }).catch(() => undefined);
      }
    },
    retry: false,
  });
  const busy = mutation.isPending || pendingCount > 0;
  function submit(next: boolean) {
    if (!active || submitting.current || busy) return;
    submitting.current = true;
    requested.current = next;
    mutation.mutate(next);
  }
  return <div className="mt-5 border-t pt-4">
    <div className="flex flex-wrap items-center gap-3">
      <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm font-medium">
        {completed ? <CheckCircle2 aria-hidden="true" className="size-4" /> : <Circle aria-hidden="true" className="size-4" />}
        {completed ? 'Completed' : 'Not completed'}
      </p>
      <Button type="button" variant={completed ? 'outline' : 'default'} className="min-h-11 whitespace-normal" disabled={!active || busy} aria-busy={busy} onClick={() => submit(mutation.isError ? requested.current : !completed)}>
        {busy ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : completed ? <Circle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
        {busy ? 'Saving…' : completed ? 'Mark as Incomplete' : 'Mark as Complete'}
      </Button>
    </div>
    {!active && <p className="mt-2 text-sm text-muted-foreground">Course access is not active. Your saved progress is unchanged.</p>}
    {mutation.isError && <div className="mt-3">
      <p role="alert" className="text-sm text-destructive">{mutation.error instanceof Error ? mutation.error.message : 'Your completion could not be saved. Please try again.'}</p>
      <Button type="button" variant="outline" className="mt-2 min-h-11" disabled={!active || busy} onClick={() => submit(requested.current)}><RefreshCw aria-hidden="true" />Retry saving</Button>
    </div>}
  </div>;
}