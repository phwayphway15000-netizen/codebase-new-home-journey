import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ list: vi.fn(), drill: vi.fn() }));
vi.mock('@/lib/admin-progress.functions', () => ({ getCourseProgress: m.list, getStudentLessonProgress: m.drill, PROGRESS_PAGE_SIZE: 25 }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
import { AdminCourseProgress } from './AdminCourseProgress';
const course = '33333333-3333-4333-8333-333333333333';
afterEach(cleanup);
function show() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminCourseProgress courseId={course} courseTitle="AI Basics" /></QueryClientProvider>); }
it('lists students with completion percent, pages and opens a lesson drilldown', async () => {
  m.list.mockImplementation(async ({ data }: { data: { page: number } }) => ({ total: 30, rows: [{ student_id: `s${data.page}`, display_name: `Student ${data.page}`, email: 'x@y.test', completed: 1, total: 3, last_activity: null }] }));
  m.drill.mockResolvedValue([{ lesson_id: 'l1', title: 'Intro', duration_seconds: 100, watched_seconds: 95, position_seconds: 100, completed_at: '2026-11-21T00:00:00Z', last_activity: null }]);
  show();
  expect(await screen.findByText('1 of 3 completed · 33%', { exact: false })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('Student 1'); expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Student 1'));
  expect(await screen.findByText(/Completed · 95% watched/)).toBeInTheDocument();
  expect(m.drill).toHaveBeenCalledWith({ data: { courseId: course, studentId: 's1' } });
});
it('shows a retry when the report is denied', async () => {
  m.list.mockRejectedValueOnce(new Error('Admin access required')).mockResolvedValue({ total: 0, rows: [] });
  show(); fireEvent.click(await screen.findByRole('button', { name: /Try again/ }));
  await waitFor(() => expect(screen.getByText(/No students are enrolled/)).toBeInTheDocument());
});
