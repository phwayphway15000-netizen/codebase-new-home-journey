import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { InitialDocumentBoundary } from './InitialDocumentBoundary';
beforeAll(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterAll(() => vi.unstubAllGlobals());

describe('initial document SSR/hydration regression (TEST, no authentication)', () => {
  it('hydrates a protected document after the client already redirected to sign-in without mismatch', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<InitialDocumentBoundary clientOnly><section>Protected pending</section></InitialDocumentBoundary>);
    document.body.append(container);
    const errors: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, <InitialDocumentBoundary clientOnly><main>Sign in</main></InitialDocumentBoundary>, { onRecoverableError: error => errors.push(error) });
      });
      expect(errors).toEqual([]);
      expect(container.textContent).toBe('Sign in');
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
  it('retains public content in server HTML and hydrates without suppression', async () => {
    const content = <InitialDocumentBoundary clientOnly={false}><main>Public course catalog</main></InitialDocumentBoundary>;
    const container = document.createElement('div');
    container.innerHTML = renderToString(content);
    expect(container.textContent).toBe('Public course catalog');
    document.body.append(container);
    const errors: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => { root = hydrateRoot(container, content, { onRecoverableError: error => errors.push(error) }); });
      expect(errors).toEqual([]);
      expect(container.textContent).toBe('Public course catalog');
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});