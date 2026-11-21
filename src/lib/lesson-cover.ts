import { COVER_TYPES } from './course-cover';
export const LESSON_COVER_BUCKET = 'lesson-covers';
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export const lessonCoverPattern = new RegExp(`^lessons/(${uuid})/(${uuid})/${uuid}\\.(jpg|png|webp)$`);
export function validLessonCover(path: string, lessonId: string, userId?: string): boolean {
  const match = lessonCoverPattern.exec(path);
  return !!match && match[0] === path && match[1] === lessonId && (!userId || match[2] === userId);
}
export function lessonCoverPath(lessonId: string, userId: string, type: string, id = crypto.randomUUID()): string {
  const ext = COVER_TYPES[type];
  const path = `lessons/${lessonId}/${userId}/${id}.${ext}`;
  if (!ext || !validLessonCover(path, lessonId, userId)) throw new Error('Invalid lesson picture path');
  return path;
}