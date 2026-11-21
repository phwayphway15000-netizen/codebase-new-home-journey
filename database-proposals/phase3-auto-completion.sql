-- Phase 3 automatic lesson completion + admin progress — STAGED, NOT APPLIED.
-- Additive only: new table + new functions. Existing lesson_progress, manual_completed,
-- the Phase 1 trigger, lms_save_progress_v2 and playback RPCs are untouched.
-- Policy (owner-approved 2026-11-21): Completed requires >= 90% of the video timeline
-- covered by unique, server-accepted forward-playback segments AND an ended report.
-- Client telemetry is not tamper-proof attendance proof.

CREATE TABLE public.lesson_watch_stats (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  watched int4multirange NOT NULL DEFAULT '{}',
  watched_seconds integer NOT NULL DEFAULT 0,
  last_report_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
GRANT SELECT ON public.lesson_watch_stats TO authenticated;
GRANT ALL ON public.lesson_watch_stats TO service_role;
ALTER TABLE public.lesson_watch_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY watch_stats_read ON public.lesson_watch_stats FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE INDEX lesson_watch_stats_lesson_idx ON public.lesson_watch_stats(lesson_id);

-- p_from = p_to just stamps the clock (start/resume). Segments must be forward, short,
-- and backed by real elapsed server time since the previous report (1x speed, small tolerance).
CREATE FUNCTION public.lms_record_watch_segment(p_lesson uuid, p_from numeric, p_to numeric, p_ended boolean)
RETURNS TABLE(watched_seconds integer, duration_seconds integer, completed boolean, accepted boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE caller uuid := auth.uid(); e_rev timestamptz; e_start timestamptz; e_exp timestamptz; dur integer;
  st public.lesson_watch_stats%ROWTYPE; now_ts timestamptz := clock_timestamp();
  seg_len numeric; ok boolean := false; a integer; b integer; cov integer;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in again'; END IF;
  IF p_lesson IS NULL OR p_from IS NULL OR p_to IS NULL OR p_ended IS NULL THEN RAISE EXCEPTION 'Invalid watch report'; END IF;
  SELECT e.revoked_at, e.starts_at, e.expires_at, l.duration_seconds INTO e_rev, e_start, e_exp, dur FROM public.enrollments e
    JOIN public.courses c ON c.id = e.course_id JOIN public.modules m ON m.course_id = c.id
    JOIN public.lessons l ON l.module_id = m.id
    WHERE e.user_id = caller AND l.id = p_lesson AND c.status = 'published' AND l.status = 'published' AND l.video_status = 'ready'
    FOR SHARE OF e, c, l;
  IF NOT FOUND OR e_rev IS NOT NULL OR e_start > now_ts OR e_exp <= now_ts
    THEN RAISE EXCEPTION 'Active course access required'; END IF;
  IF dur IS NULL OR dur <= 0 THEN RAISE EXCEPTION 'Lesson duration unavailable'; END IF;
  IF p_from < 0 OR p_to < p_from OR p_to > dur + 1 OR p_to - p_from > 20 THEN RAISE EXCEPTION 'Invalid watch report'; END IF;
  INSERT INTO public.lesson_watch_stats(user_id, lesson_id) VALUES (caller, p_lesson) ON CONFLICT DO NOTHING;
  SELECT * INTO st FROM public.lesson_watch_stats s WHERE s.user_id = caller AND s.lesson_id = p_lesson FOR UPDATE;
  seg_len := p_to - p_from;
  IF seg_len > 0 AND st.last_report_at IS NOT NULL
     AND extract(epoch FROM now_ts - st.last_report_at) >= seg_len * 0.9 - 1 THEN
    a := floor(p_from)::integer; b := floor(LEAST(p_to, dur))::integer;
    IF b > a THEN st.watched := st.watched + int4multirange(int4range(a, b)); END IF;
    ok := true;
  END IF;
  SELECT COALESCE(sum(upper(r) - lower(r)), 0)::integer INTO cov FROM unnest(st.watched) r;
  IF st.completed_at IS NULL AND p_ended AND p_to >= dur - 2 AND cov * 10 >= dur * 9 THEN st.completed_at := now_ts; END IF;
  UPDATE public.lesson_watch_stats s SET watched = st.watched, watched_seconds = cov, last_report_at = now_ts,
    completed_at = st.completed_at, updated_at = now_ts WHERE s.user_id = caller AND s.lesson_id = p_lesson;
  RETURN QUERY SELECT cov, dur, st.completed_at IS NOT NULL, ok;
END $$;
REVOKE ALL ON FUNCTION public.lms_record_watch_segment(uuid, numeric, numeric, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_record_watch_segment(uuid, numeric, numeric, boolean) TO authenticated;

CREATE FUNCTION public.lms_admin_course_progress(p_course uuid, p_limit integer, p_offset integer, p_search text)
RETURNS TABLE(student_id uuid, display_name text, email text, completed integer, total integer, last_activity timestamptz, total_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 OR p_offset IS NULL OR p_offset < 0 THEN RAISE EXCEPTION 'Invalid page'; END IF;
  RETURN QUERY
  WITH ready AS (SELECT l.id FROM public.lessons l JOIN public.modules m ON m.id = l.module_id
      WHERE m.course_id = p_course AND l.status = 'published' AND l.video_status = 'ready'),
    students AS (SELECT DISTINCT e.user_id FROM public.enrollments e WHERE e.course_id = p_course),
    rows AS (SELECT p.id, p.display_name, p.email,
      (SELECT count(*) FROM public.lesson_watch_stats s WHERE s.user_id = p.id AND s.completed_at IS NOT NULL AND s.lesson_id IN (SELECT id FROM ready))::integer AS done,
      (SELECT count(*) FROM ready)::integer AS tot,
      GREATEST((SELECT max(s.updated_at) FROM public.lesson_watch_stats s WHERE s.user_id = p.id AND s.lesson_id IN (SELECT id FROM ready)),
               (SELECT max(lp.updated_at) FROM public.lesson_progress lp WHERE lp.user_id = p.id AND lp.lesson_id IN (SELECT id FROM ready))) AS last_at
      FROM public.profiles p JOIN students x ON x.user_id = p.id
      WHERE p_search IS NULL OR p_search = '' OR p.email ILIKE '%' || p_search || '%' OR p.display_name ILIKE '%' || p_search || '%')
  SELECT r.id, r.display_name, r.email, r.done, r.tot, r.last_at, count(*) OVER ()
    FROM rows r ORDER BY r.last_at DESC NULLS LAST, r.email LIMIT p_limit OFFSET p_offset;
END $$;
REVOKE ALL ON FUNCTION public.lms_admin_course_progress(uuid, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_admin_course_progress(uuid, integer, integer, text) TO authenticated;

CREATE FUNCTION public.lms_admin_student_lesson_progress(p_course uuid, p_student uuid)
RETURNS TABLE(lesson_id uuid, title text, module_position integer, lesson_position integer, duration_seconds integer,
  watched_seconds integer, position_seconds integer, completed_at timestamptz, last_activity timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  RETURN QUERY SELECT l.id, l.title, m.position, l.position, l.duration_seconds,
    COALESCE(s.watched_seconds, 0), COALESCE(lp.position_seconds, 0), s.completed_at, GREATEST(s.updated_at, lp.updated_at)
    FROM public.lessons l JOIN public.modules m ON m.id = l.module_id
    LEFT JOIN public.lesson_watch_stats s ON s.lesson_id = l.id AND s.user_id = p_student
    LEFT JOIN public.lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = p_student
    WHERE m.course_id = p_course AND l.status = 'published' AND l.video_status = 'ready'
    ORDER BY m.position, l.position;
END $$;
REVOKE ALL ON FUNCTION public.lms_admin_student_lesson_progress(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_admin_student_lesson_progress(uuid, uuid) TO authenticated;
