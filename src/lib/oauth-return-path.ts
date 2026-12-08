export function oauthReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return '/';
  const origin = 'https://app.invalid';
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin || target.pathname.startsWith('//')) return '/';
    return target.pathname + target.search + target.hash;
  } catch { return '/'; }
}

/** Only the learning path and a UUID lesson survive the signed-out route guard. */
export function learningReturnPath(value: unknown): string | undefined {
  const safe = oauthReturnPath(value);
  const target = new URL(safe, 'https://app.invalid');
  if (!/^\/learn\/[a-zA-Z0-9_-]+$/.test(target.pathname)) return undefined;
  const lesson = target.searchParams.get('lesson');
  return target.pathname + (lesson && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lesson) ? `?lesson=${lesson}` : '');
}