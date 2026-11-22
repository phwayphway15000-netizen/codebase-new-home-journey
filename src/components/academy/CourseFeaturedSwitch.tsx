import { useId } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { setCourseFeatured } from '@/lib/course-featured.functions';

export function CourseFeaturedSwitch({ courseId, title, featured }: { courseId: string; title: string; featured: boolean }) {
  const id = useId();
  const cache = useQueryClient();
  const save = useServerFn(setCourseFeatured);
  const mutation = useMutation({
    mutationFn: (next: boolean) => save({ data: { courseId, featured: next } }),
    onSuccess: async () => {
      toast.success('Homepage selection saved');
      await Promise.all([cache.invalidateQueries({ queryKey: ['admin'] }), cache.invalidateQueries({ queryKey: ['academy'] })]);
    },
    onError: () => toast.error('Featured selection could not be saved. Try again.'),
  });
  return <div className="flex min-h-11 items-center justify-between gap-3 border-t pt-2">
    <label htmlFor={id} className="text-xs text-muted-foreground">Featured on homepage</label>
    <Switch id={id} aria-label={`Featured on homepage: ${title}`} checked={featured}
      disabled={mutation.isPending} aria-busy={mutation.isPending} onCheckedChange={next => mutation.mutate(next)} />
  </div>;
}