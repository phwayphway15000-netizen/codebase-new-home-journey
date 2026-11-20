export const COVER_BUCKET = 'course-covers';
export const COVER_MAX_BYTES = 5 * 1024 * 1024;
export const COVER_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const COVER_MIN = { width: 600, height: 300 };
export const COVER_MAX_SIDE = 6000;

/** Returns a plain-language problem with the file, or null when it can be uploaded. */
export function coverFileProblem(file: { type: string; size: number }): string | null {
  if (!COVER_TYPES[file.type]) return 'Choose a JPG, PNG or WebP picture.';
  if (file.size <= 0) return 'This picture file is empty. Choose another one.';
  if (file.size > COVER_MAX_BYTES) return 'This picture is larger than 5 MB. Choose a smaller one.';
  return null;
}

export function coverSizeProblem(width: number, height: number): string | null {
  if (width < COVER_MIN.width || height < COVER_MIN.height) return `This picture is too small (${width}×${height}). Use at least ${COVER_MIN.width}×${COVER_MIN.height} pixels.`;
  if (width > COVER_MAX_SIDE || height > COVER_MAX_SIDE) return `This picture is too large (${width}×${height}). Keep each side under ${COVER_MAX_SIDE} pixels.`;
  return null;
}

/** Random, admin-scoped object path; never derived from the user's file name. */
export function coverObjectPath(type: string, id: string = crypto.randomUUID()): string {
  const ext = COVER_TYPES[type];
  if (!ext) throw new Error('Unsupported picture type');
  return `courses/${id}.${ext}`;
}

/** Object path inside our bucket for a public cover URL, or null for any other link. */
export function coverPathFromUrl(url: string, base: string): string | null {
  const prefix = `${base.replace(/\/$/, '')}/storage/v1/object/public/${COVER_BUCKET}/`;
  if (!url.startsWith(prefix)) return null;
  const path = decodeURIComponent(url.slice(prefix.length).split("?")[0] ?? "");
  return /^courses\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path) ? path : null;
}
