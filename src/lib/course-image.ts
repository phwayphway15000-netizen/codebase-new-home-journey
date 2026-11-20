/** Accepts only links a browser can load as an image; anything else (e.g. typed placeholder text) is ignored. */
export function isUsableImageLink(value: string | null | undefined): boolean {
  const v = value?.trim();
  if (!v) return false;
  if (v.startsWith('/') && !v.startsWith('//')) return true;
  if (/^data:image\/(png|jpe?g|webp|avif|gif);base64,/i.test(v)) return true;
  try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

/** Course cover: a valid configured link, else the bundled artwork, else none. */
export function courseImageSrc(thumbnail: string | null | undefined, fallback?: string): string | undefined {
  return isUsableImageLink(thumbnail) ? thumbnail!.trim() : fallback;
}
