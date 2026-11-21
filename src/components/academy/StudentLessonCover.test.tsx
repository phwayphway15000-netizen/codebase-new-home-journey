import { describe, expect, it } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { StudentLessonCover } from './StudentLessonCover';

describe('StudentLessonCover', () => {
  it('shows the signed picture as decorative and falls back when it expires or fails', () => {
    const { container } = render(<StudentLessonCover url="https://x/object/sign/a?token=t" />);
    const img = container.querySelector('img')!; expect(img.getAttribute('alt')).toBe('');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull(); expect(container.querySelector('svg')).not.toBeNull();
  });
  it('shows the placeholder without a picture', () => {
    const { container } = render(<StudentLessonCover url={undefined} />);
    expect(container.querySelector('img')).toBeNull(); expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
