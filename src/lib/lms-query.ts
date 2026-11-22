import { queryOptions } from '@tanstack/react-query';
export { academyQuery } from './public-academy-query';
export const studentQuery = queryOptions({queryKey:['student'],queryFn:async()=> (await import('./lms.functions')).getStudent()});
export const adminQuery = queryOptions({queryKey:['admin'],queryFn:async()=> (await import('./lms.functions')).getAdmin()});