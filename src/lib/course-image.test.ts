import { describe, expect, it } from 'vitest';
import { courseImageSrc, isUsableImageLink } from './course-image';

describe('course cover image links', () => {
  it('ignores placeholder text such as "Jsjsjjs" and uses the bundled fallback', () => {
    expect(courseImageSrc('Jsjsjjs', '/a.jpg')).toBe('/a.jpg');
    expect(courseImageSrc('Jsjsjjs')).toBeUndefined();
  });
  it('keeps real web and site links', () => {
    expect(courseImageSrc(' https://cdn.example.com/c.png ', '/a.jpg')).toBe('https://cdn.example.com/c.png');
    expect(courseImageSrc('/assets/c.webp')).toBe('/assets/c.webp');
  });
  it('rejects unsafe or non-image schemes', () => {
    for (const v of ['javascript:alert(1)', '//evil.example/x.png', 'data:text/html;base64,AA', 'ftp://x/y.png', '']) expect(isUsableImageLink(v)).toBe(false);
  });
});
