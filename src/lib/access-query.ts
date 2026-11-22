import { queryOptions } from '@tanstack/react-query';
export const accessQuery = queryOptions({ queryKey: ['access'], queryFn: async () => (await import('./team-access.functions')).getAccess(), staleTime: 0, refetchInterval: 15000, refetchOnWindowFocus: 'always' });
