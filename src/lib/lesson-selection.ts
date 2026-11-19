type Module = { id: string; position: number };
type Lesson = { id: string; module_id: string; position: number; status: string; video_status: string };
type Progress = { lesson_id: string; completed: boolean; updated_at: string };

export function readyLessons<T extends Lesson>(modules: Module[], lessons: T[]): T[] {
  return [...modules].sort((a, b) => a.position - b.position).flatMap(m =>
    lessons.filter(l => l.module_id === m.id && l.status === 'published' && l.video_status === 'ready')
      .sort((a, b) => a.position - b.position));
}

export function resumeLesson(lessons: Lesson[], progress: Progress[], requested?: string): string {
  if (requested && lessons.some(l => l.id === requested)) return requested;
  const unfinished = progress.filter(p => !p.completed && lessons.some(l => l.id === p.lesson_id))
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
  return unfinished?.lesson_id ?? lessons.find(l => !progress.some(p => p.lesson_id === l.id && p.completed))?.id ?? lessons[0]?.id ?? '';
}

export function playbackFeedback(reason: string): { text: string; retry: boolean; signIn?: boolean } {
  if (/sign in|unauthenticated|unauthorized/i.test(reason)) return { text: 'Please sign in again to watch this lesson.', retry: false, signIn: true };
  if (/current course access/i.test(reason)) return { text: 'This lesson is not available with your current course access. Contact support if you need help.', retry: false };
  if (/mapped video|configuration unavailable/i.test(reason)) return { text: 'This lesson’s video is not ready to play. Please contact support.', retry: false };
  return { text: 'We could not load this lesson. Please try again in a minute. If it continues, contact support.', retry: true };
}