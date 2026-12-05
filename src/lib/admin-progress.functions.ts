import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const PROGRESS_PAGE_SIZE = 25;
// Preview permission checks plus database guards; staged cutover replaces legacy RPC admin checks.
export const getCourseProgress = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ courseId: z.string().uuid(), page: z.number().int().min(0).max(10000), search: z.string().trim().max(100) }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'progress.view');
    const r = await context.supabase.rpc('lms_admin_course_progress', { p_course: data.courseId, p_limit: PROGRESS_PAGE_SIZE, p_offset: data.page * PROGRESS_PAGE_SIZE, p_search: data.search });
    if (r.error) throw new Error('Student progress could not be loaded.');
    const rows = r.data ?? [];
    return { rows: rows.map(({ total_count: _t, ...row }) => row), total: Number(rows[0]?.total_count ?? 0) };
  });
export const getStudentLessonProgress = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ courseId: z.string().uuid(), studentId: z.string().uuid() }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'progress.view');
    const r = await context.supabase.rpc('lms_admin_student_lesson_progress', { p_course: data.courseId, p_student: data.studentId });
    if (r.error) throw new Error('Lesson progress could not be loaded.');
    return r.data ?? [];
  });

// All Students list: one bounded report call per course page, never per student. Needs progress.view AND a permission that already opens student records.
export const getStudentsProgress = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ courseIds: z.array(z.string().uuid()).max(50) }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const { requirePermission, readAccess, forbidden } = await import('./permissions.server');
    await requirePermission(context.supabase, context.userId, 'progress.view');
    const access = await readAccess(context.supabase, context.userId);
    const { can } = await import('./permissions');
    if (!can(access, 'students.view') && !can(access, 'enrollments.manage')) forbidden();
    const { collectProgress, SUMMARY_PAGE } = await import('./student-progress-summary');
    return collectProgress(data.courseIds, async (courseId, offset) => {
      const r = await context.supabase.rpc('lms_admin_course_progress', { p_course: courseId, p_limit: SUMMARY_PAGE, p_offset: offset, p_search: '' });
      if (r.error) throw new Error('Student progress could not be loaded.');
      const rows = r.data ?? [];
      return { rows: rows.map(x => ({ student_id: x.student_id, completed: x.completed, total: x.total })), total: Number(rows[0]?.total_count ?? 0) };
    });
  });
