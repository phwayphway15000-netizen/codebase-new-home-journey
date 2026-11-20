// Only the exact provider-owned still image may be fetched; never a player/media URL.
export function posterUrl(raw: unknown, guid: string): string | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (typeof row['thumbnailUrl'] !== 'string' || typeof row['thumbnailFileName'] !== 'string') return null;
  const filename = row['thumbnailFileName'];
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) return null;
  try {
    const url = new URL(row['thumbnailUrl']);
    if (url.protocol !== 'https:' || !/^vz-[a-z0-9-]+\.b-cdn\.net$/.test(url.hostname) || url.port || url.username || url.password || url.search || url.hash || url.pathname !== `/${guid}/${filename}`) return null;
    return url.href;
  } catch { return null; }
}

export async function readPoster(url: string): Promise<string | null> {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
  const mime = response.headers.get('content-type')?.split(';')[0]?.trim();
  const max = 512 * 1024;
  if (!response.ok || !mime || !['image/jpeg', 'image/png', 'image/webp'].includes(mime) || Number(response.headers.get('content-length')) > max) { await response.body?.cancel(); return null; }
  const reader = response.body?.getReader(); if (!reader) return null;
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const next = await reader.read(); if (next.done) break;
    size += next.value.length;
    if (size > max) { await reader.cancel(); return null; }
    chunks.push(next.value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const valid = mime === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : mime === 'image/png' ? [137,80,78,71,13,10,26,10].every((n,i) => bytes[i] === n)
    : new TextDecoder().decode(bytes.slice(0,4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8,12)) === 'WEBP';
  if (!valid) return null;
  let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${mime};base64,${btoa(binary)}`;
}