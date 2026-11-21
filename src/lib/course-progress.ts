type Lesson = { id: string };
type Progress = { lesson_id: string; completed: boolean };

export function courseProgress(lessons: Lesson[], progress: Progress[]) {
  const completedIds = new Set(progress.filter(p => p.completed).map(p => p.lesson_id));
  const total = new Set(lessons.map(l => l.id)).size;
  const completed = [...new Set(lessons.map(l => l.id))].filter(id => completedIds.has(id)).length;
  return { completed, total, percent: total ? Math.round(completed / total * 100) : 0 };
}