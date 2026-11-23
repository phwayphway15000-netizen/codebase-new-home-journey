import { ClientOnly } from '@tanstack/react-router';
import type { ReactNode } from 'react';

// A client-only route can redirect before React hydrates. Keep the original
// document boundary until hydration, even if the current match is now public.
export function InitialDocumentBoundary({ clientOnly, children }: { clientOnly: boolean; children: ReactNode }) {
  return clientOnly ? <ClientOnly fallback={null}>{children}</ClientOnly> : children;
}