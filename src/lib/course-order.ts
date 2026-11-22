/** created_at ties are common for imported courses; UUID is an immutable tie-breaker. */
export function stableCourseOrder<T extends { id: string; created_at?: string }>(courses: readonly T[]): T[] {
  return [...courses].sort((a,b) => {
    if (!a.created_at || !b.created_at) return 0;
    return a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);
  });
}