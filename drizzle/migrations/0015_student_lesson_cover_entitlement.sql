CREATE FUNCTION public.lms_student_cover_lessons(p_course uuid) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id FROM public.lessons l
  JOIN public.modules m ON m.id = l.module_id
  JOIN public.courses c ON c.id = m.course_id
  JOIN public.lesson_cover_paths p ON p.lesson_id = l.id AND p.cover_path IS NOT NULL
  WHERE auth.uid() IS NOT NULL AND c.id = p_course AND c.status = 'published' AND l.status = 'published'
    AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e.course_id = c.id AND e.user_id = auth.uid()
      AND e.starts_at <= now() AND e.expires_at > now() AND e.revoked_at IS NULL)
$$;
REVOKE ALL ON FUNCTION public.lms_student_cover_lessons(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_student_cover_lessons(uuid) TO authenticated;