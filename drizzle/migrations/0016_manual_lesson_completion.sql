ALTER TABLE public.lesson_progress ADD COLUMN manual_completed boolean;
COMMENT ON COLUMN public.lesson_progress.manual_completed IS 'NULL preserves legacy automatic completion; explicit student choice overrides automatic position saves.';

CREATE FUNCTION public.lms_preserve_manual_completion() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.manual_completed IS NOT NULL THEN NEW.completed := NEW.manual_completed; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER lesson_progress_manual_completion BEFORE INSERT OR UPDATE ON public.lesson_progress
FOR EACH ROW EXECUTE FUNCTION public.lms_preserve_manual_completion();
REVOKE ALL ON FUNCTION public.lms_preserve_manual_completion() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.lms_set_lesson_completion(p_lesson uuid, p_completed boolean)
RETURNS TABLE(lesson_id uuid, position_seconds integer, completed boolean, updated_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE caller uuid := auth.uid(); access_row public.enrollments%ROWTYPE;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in again'; END IF;
  IF p_lesson IS NULL OR p_completed IS NULL THEN RAISE EXCEPTION 'Invalid completion request'; END IF;
  SELECT e.* INTO access_row FROM public.enrollments e
    JOIN public.courses c ON c.id = e.course_id
    JOIN public.modules m ON m.course_id = c.id
    JOIN public.lessons l ON l.module_id = m.id
    WHERE e.user_id = caller AND l.id = p_lesson
      AND c.status = 'published' AND l.status = 'published' AND l.video_status = 'ready'
    FOR SHARE OF e, c, l;
  IF NOT FOUND OR access_row.revoked_at IS NOT NULL OR access_row.starts_at > clock_timestamp()
    OR access_row.expires_at <= clock_timestamp() THEN RAISE EXCEPTION 'Active course access required'; END IF;
  INSERT INTO public.lesson_progress AS progress (user_id, lesson_id, position_seconds, completed, manual_completed)
    VALUES (caller, p_lesson, 0, p_completed, p_completed)
    ON CONFLICT ON CONSTRAINT lesson_progress_pkey DO UPDATE
      SET completed = EXCLUDED.completed, manual_completed = EXCLUDED.manual_completed, updated_at = clock_timestamp()
      WHERE progress.manual_completed IS DISTINCT FROM EXCLUDED.manual_completed
        OR progress.completed IS DISTINCT FROM EXCLUDED.completed;
  RETURN QUERY SELECT progress.lesson_id, progress.position_seconds, progress.completed, progress.updated_at
    FROM public.lesson_progress progress WHERE progress.user_id = caller AND progress.lesson_id = p_lesson;
END $$;
REVOKE ALL ON FUNCTION public.lms_set_lesson_completion(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_set_lesson_completion(uuid, boolean) TO authenticated;
COMMENT ON FUNCTION public.lms_set_lesson_completion(uuid, boolean) IS 'Explicit caller-owned lesson checklist; no playback position or video authorization changes.';