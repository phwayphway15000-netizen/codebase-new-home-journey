type Lesson = { id: string; title: string; description: string; status: string; position: number };
export type LessonVisibility = 'all' | 'published' | 'draft';

// Filtering keeps canonical indexes; hidden rows must never become reorder targets.
export function adminLessonRows<T extends Lesson>(lessons: T[], search: string, visibility: LessonVisibility) {
  const term = search.trim().toLocaleLowerCase();
  return [...lessons].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
    .map((lesson, index) => ({ lesson, index }))
    .filter(({ lesson }) => (visibility === 'all' || lesson.status === visibility)
      && (!term || `${lesson.title} ${lesson.description}`.toLocaleLowerCase().includes(term)));
}