type Lesson = { id: string };
type Progress = { lesson_id: string; position_seconds?: number; updated_at?: string };

export function watchProgress(lessons: Lesson[], progress: Progress[]) {
  const ids = new Set(lessons.map(l => l.id));
  const observed = progress.filter(p => ids.has(p.lesson_id) && Number.isFinite(p.position_seconds) && (p.position_seconds ?? 0) > 0);
  const latest = [...observed].sort((a,b) => (Date.parse(b.updated_at ?? '') || 0) - (Date.parse(a.updated_at ?? '') || 0))[0];
  return { started: new Set(observed.map(p => p.lesson_id)).size, total: ids.size, lastPosition: latest?.position_seconds ?? 0, lastLessonId: latest?.lesson_id };
}

export function formatPosition(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const hours = Math.floor(safe / 3600); const minutes = Math.floor(safe / 60) % 60;
  return hours ? `${hours}:${String(minutes).padStart(2,'0')}:${String(safe % 60).padStart(2,'0')}` : `${minutes}:${String(safe % 60).padStart(2,'0')}`;
}