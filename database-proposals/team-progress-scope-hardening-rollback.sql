-- PROPOSAL ONLY: separately approved rollback, never automatic.
-- Restores the reviewed pre-hardening SELECT predicates, including broad progress access.
ALTER POLICY profiles_admin_read ON public.profiles
  USING (
    public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
    OR public.lms_has_permission('progress.view')
  );

ALTER POLICY enrollments_read ON public.enrollments
  USING (
    user_id = auth.uid()
    OR (public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
    OR public.lms_has_permission('progress.view'))
  );