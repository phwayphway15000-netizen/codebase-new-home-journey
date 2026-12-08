export function courseEditorError(error: unknown): string {
  const text = error instanceof Error ? error.message : '';
  if (/duplicate|unique/i.test(text)) return 'This course link is already in use. Choose a different course link name.';
  if (/approved price/i.test(text)) return 'Enter the approved course price, or clear price approval to keep pricing unapproved.';
  if (/auth|jwt|permission|row-level|admin access/i.test(text)) return 'Your changes were not saved. Sign in again with an admin account and try again.';
  if (/fetch|network|connection/i.test(text)) return 'Your changes were not saved. Check your connection and try again.';
  return 'Your changes could not be saved. Check the course details and try again. If this continues, contact support.';
}

export function suggestedCourseSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120).replace(/-$/g, '');
}