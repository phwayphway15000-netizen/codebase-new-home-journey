import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('company information runtime safety', () => {
  it('loads without accessing a runtime clock during module evaluation', async () => {
    vi.resetModules();
    const clock = vi.fn(() => { throw new Error('Clock unavailable during Worker module evaluation'); });
    vi.stubGlobal('Date', clock);
    await import('./company-info');
    expect(clock).not.toHaveBeenCalled();
  });

  it('keeps render-visible information identical across server and browser clocks', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('1970-01-01T00:00:00Z'));
      vi.resetModules();
      const server = await import('./company-info');
      vi.setSystemTime(new Date('2026-11-21T08:48:00Z'));
      vi.resetModules();
      const browser = await import('./company-info');
      expect(server.COMPANY).toEqual(browser.COMPANY);
    } finally { vi.useRealTimers(); }
  });
});