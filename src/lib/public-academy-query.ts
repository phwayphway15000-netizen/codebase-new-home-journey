import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { getPublicAcademy } from './public-academy.functions';

export const academyQuery = queryOptions({
  queryKey: ['academy'],
  queryFn: () => getPublicAcademy(),
  staleTime: 60_000,
  gcTime: 10 * 60_000,
  retry: 1,
});

// Never delay a public route or SSR's shell. Query deduplicates homepage,
// catalog, detail and navigation-prefetch reads and revalidates stale data.
export function prefetchAcademy(cache: QueryClient) {
  if (typeof window !== 'undefined') void cache.prefetchQuery(academyQuery);
}

export function isProgressivePublicPath(path: string) {
  return path === '/' || path === '/courses' || path === '/about' || path === '/how-it-works' || path.startsWith('/courses/');
}