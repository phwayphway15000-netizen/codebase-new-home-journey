-- PROPOSAL ONLY: not applied. Future managed migration must run transactionally.
-- Alter only existing SELECT policies; self-profile policy and all writes stay unchanged.
-- SELECT policies do not support WITH CHECK (existing UPDATE checks are untouched).
ALTER POLICY profiles_admin_read ON public.profiles
  USING (
    public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
  );

ALTER POLICY enrollments_read ON public.enrollments
  USING (
    user_id = auth.uid()
    OR public.lms_has_permission('students.view')
    OR public.lms_has_permission('enrollments.manage')
    OR public.lms_has_permission('orders.view')
  );
