// Per-student progress across every course they are enrolled in, for the admin All Students list.
// Same rule as the student profile: completed published-ready lessons / all published-ready lessons, rounded down.
export const SUMMARY_PAGE = 100;
export const SUMMARY_MAX_COURSES = 50;
export const SUMMARY_MAX_PAGES = 20;
export type ProgressRow = { student_id: string; completed: number; total: number };
export type StudentSummary = { completed: number; total: number; courses: number };
export type ProgressSummary = { students: Record<string, StudentSummary>; complete: boolean };
type FetchPage = (courseId: string, offset: number) => Promise<{ rows: ProgressRow[]; total: number }>;

/** One report call per course page (never per student). Stops at fixed caps and says so through `complete`. */
export async function collectProgress(courseIds: string[], fetchPage: FetchPage): Promise<ProgressSummary> {
  const unique = [...new Set(courseIds)]; const ids = unique.slice(0, SUMMARY_MAX_COURSES);
  const students: Record<string, StudentSummary> = {}; let complete = ids.length === unique.length;
  await Promise.all(ids.map(async id => {
    const seen = new Set<string>();
    for (let page = 0; ; page++) {
      if (page >= SUMMARY_MAX_PAGES) { complete = false; break; }
      const r = await fetchPage(id, page * SUMMARY_PAGE);
      for (const row of r.rows) {
        if (seen.has(row.student_id)) continue; seen.add(row.student_id);
        const s = students[row.student_id] ?? { completed: 0, total: 0, courses: 0 };
        students[row.student_id] = { completed: s.completed + Math.max(0, row.completed), total: s.total + Math.max(0, row.total), courses: s.courses + 1 };
      }
      if (!r.rows.length || (page + 1) * SUMMARY_PAGE >= r.total) break;
    }
  }));
  return { students, complete };
}
export const progressPercent = (completed: number, total: number) => total > 0 ? Math.floor((completed * 100) / total) : 0;
export type ProgressCell = { kind: 'none' | 'loading' | 'error' | 'no-lessons' | 'value'; text: string; percent?: number };
/** What one student row shows. Never turns a missing or partial answer into 0%. */
export function progressCell(state: 'loading' | 'error' | 'ready', enrolledCourses: number, summary: StudentSummary | undefined): ProgressCell {
  if (enrolledCourses <= 0) return { kind: 'none', text: 'No course yet' };
  if (state === 'loading') return { kind: 'loading', text: 'Loading progress…' };
  if (state === 'error' || !summary || summary.courses < enrolledCourses) return { kind: 'error', text: 'Progress unavailable' };
  if (summary.total <= 0) return { kind: 'no-lessons', text: 'No lessons yet' };
  const percent = progressPercent(summary.completed, summary.total);
  return { kind: 'value', percent, text: `${percent}% · ${summary.completed} of ${summary.total} lessons` };
}
