-- Grant Access by Email (phase 1). Additive only: one new table and five functions.
-- Does not alter enrollments, redeem codes, roles, team access, policies or any existing row.
CREATE TABLE public.access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
  course_id uuid NOT NULL REFERENCES public.courses(id),
  grant_type text NOT NULL CHECK (grant_type IN ('paid','free')),
  payment_note text NOT NULL DEFAULT '' CHECK (length(payment_note) <= 500),
  phone text CHECK (phone IS NULL OR phone ~ '^[0-9+() -]{5,30}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','activated','cancelled','conflict')),
  granted_by uuid NOT NULL,
  user_id uuid,
  enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  resolved_at timestamptz,
  resolved_by uuid,
  CONSTRAINT access_grants_paid_note CHECK (grant_type <> 'paid' OR btrim(payment_note) <> '')
);
CREATE UNIQUE INDEX access_grants_one_pending ON public.access_grants(email, course_id) WHERE status = 'pending';
CREATE INDEX access_grants_status_created ON public.access_grants(status, created_at DESC);
CREATE INDEX access_grants_course ON public.access_grants(course_id);
CREATE INDEX access_grants_enrollment ON public.access_grants(enrollment_id);

-- Read-only for permitted staff; every write goes through the functions below.
GRANT SELECT ON public.access_grants TO authenticated;
GRANT ALL ON public.access_grants TO service_role;
ALTER TABLE public.access_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY access_grants_manage_read ON public.access_grants FOR SELECT TO authenticated
  USING (public.lms_has_permission('enrollments.manage'));

CREATE FUNCTION public.lms_grant_check_input(p_email text, p_type text, p_note text, p_phone text)
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
  IF p_email IS NULL OR length(p_email) > 254 OR p_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Invalid email' USING ERRCODE = '22023'; END IF;
  IF p_type IS NULL OR p_type NOT IN ('paid','free') THEN
    RAISE EXCEPTION 'Invalid grant type' USING ERRCODE = '22023'; END IF;
  IF length(p_note) > 500 THEN RAISE EXCEPTION 'Payment note too long' USING ERRCODE = '22023'; END IF;
  IF p_type = 'paid' AND p_note = '' THEN RAISE EXCEPTION 'Payment note required' USING ERRCODE = '22023'; END IF;
  IF p_phone IS NOT NULL AND p_phone !~ '^[0-9+() -]{5,30}$' THEN
    RAISE EXCEPTION 'Invalid phone' USING ERRCODE = '22023'; END IF;
END $$;

CREATE FUNCTION public.lms_grant_access_by_email(p_email text, p_course uuid, p_type text, p_note text, p_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_note text := btrim(coalesce(p_note, ''));
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_days integer; v_users uuid[]; v_user uuid; v_enr public.enrollments; v_enr_id uuid; v_grant uuid; v_stamp timestamptz;
BEGIN
  IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Permission denied' USING ERRCODE = '42501'; END IF;
  PERFORM public.lms_grant_check_input(v_email, p_type, v_note, v_phone);
  SELECT access_days INTO v_days FROM public.courses WHERE id = p_course AND status = 'published' FOR SHARE;
  IF v_days IS NULL OR v_days <= 0 THEN RETURN jsonb_build_object('outcome', 'course_unavailable'); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('grant:' || v_email, 0));
  IF EXISTS (SELECT 1 FROM public.access_grants WHERE email = v_email AND course_id = p_course AND status = 'pending') THEN
    RETURN jsonb_build_object('outcome', 'pending_exists', 'email', v_email); END IF;
  -- Only a verified account counts. A typed or unverified email never receives access directly.
  SELECT array_agg(id) INTO v_users FROM auth.users WHERE lower(btrim(email)) = v_email AND email_confirmed_at IS NOT NULL;
  IF cardinality(v_users) > 1 THEN RAISE EXCEPTION 'Ambiguous account' USING ERRCODE = '22023'; END IF;
  IF v_users IS NULL THEN
    INSERT INTO public.access_grants(email, course_id, grant_type, payment_note, phone, granted_by)
      VALUES (v_email, p_course, p_type, v_note, v_phone, auth.uid()) RETURNING id INTO v_grant;
    INSERT INTO public.audit_events(actor_id, action, entity_id) VALUES (auth.uid(), 'access.grant_pending', v_grant::text);
    RETURN jsonb_build_object('outcome', 'pending', 'grantId', v_grant, 'email', v_email, 'days', v_days);
  END IF;
  v_user := v_users[1];
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || p_course::text, 0));
  v_stamp := clock_timestamp();
  SELECT * INTO v_enr FROM public.enrollments WHERE user_id = v_user AND course_id = p_course;
  IF FOUND THEN
    -- Never extend or reactivate silently; the existing record stays exactly as it is.
    RETURN jsonb_build_object('outcome', 'conflict', 'email', v_email, 'userId', v_user, 'enrollmentId', v_enr.id,
      'active', v_enr.revoked_at IS NULL AND v_enr.expires_at > v_stamp, 'revoked', v_enr.revoked_at IS NOT NULL, 'expiresAt', v_enr.expires_at);
  END IF;
  INSERT INTO public.enrollments(user_id, course_id, starts_at, expires_at)
    VALUES (v_user, p_course, v_stamp, v_stamp + make_interval(days => v_days)) RETURNING id INTO v_enr_id;
  INSERT INTO public.access_grants(email, course_id, grant_type, payment_note, phone, granted_by, status, user_id, enrollment_id, resolved_at, resolved_by, updated_at)
    VALUES (v_email, p_course, p_type, v_note, v_phone, auth.uid(), 'activated', v_user, v_enr_id, v_stamp, auth.uid(), v_stamp) RETURNING id INTO v_grant;
  INSERT INTO public.audit_events(actor_id, action, entity_id) VALUES (auth.uid(), 'access.granted', v_grant::text);
  RETURN jsonb_build_object('outcome', 'granted', 'grantId', v_grant, 'email', v_email, 'userId', v_user, 'enrollmentId', v_enr_id,
    'days', v_days, 'expiresAt', v_stamp + make_interval(days => v_days));
END $$;

CREATE FUNCTION public.lms_update_pending_grant(p_id uuid, p_email text, p_type text, p_note text, p_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_note text := btrim(coalesce(p_note, ''));
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  g public.access_grants; v_users uuid[];
BEGIN
  IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Permission denied' USING ERRCODE = '42501'; END IF;
  PERFORM public.lms_grant_check_input(v_email, p_type, v_note, v_phone);
  PERFORM pg_advisory_xact_lock(hashtextextended('grant:' || v_email, 0));
  SELECT * INTO g FROM public.access_grants WHERE id = p_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('outcome', 'not_pending'); END IF;
  IF EXISTS (SELECT 1 FROM public.access_grants WHERE email = v_email AND course_id = g.course_id AND status = 'pending' AND id <> p_id) THEN
    RETURN jsonb_build_object('outcome', 'pending_exists', 'email', v_email); END IF;
  SELECT array_agg(id) INTO v_users FROM auth.users WHERE lower(btrim(email)) = v_email AND email_confirmed_at IS NOT NULL;
  IF cardinality(v_users) > 1 THEN RAISE EXCEPTION 'Ambiguous account' USING ERRCODE = '22023'; END IF;
  IF v_users IS NOT NULL AND EXISTS (SELECT 1 FROM public.enrollments WHERE user_id = v_users[1] AND course_id = g.course_id) THEN
    RETURN jsonb_build_object('outcome', 'conflict', 'email', v_email); END IF;
  UPDATE public.access_grants SET email = v_email, grant_type = p_type, payment_note = v_note, phone = v_phone,
    updated_at = clock_timestamp(), updated_by = auth.uid() WHERE id = p_id;
  INSERT INTO public.audit_events(actor_id, action, entity_id) VALUES (auth.uid(), 'access.grant_updated', p_id::text);
  -- A verified account for the corrected email is activated on that person's next LMS entry, never here.
  RETURN jsonb_build_object('outcome', 'updated', 'grantId', p_id, 'email', v_email, 'accountExists', v_users IS NOT NULL);
END $$;

CREATE FUNCTION public.lms_cancel_pending_grant(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_stamp timestamptz := clock_timestamp();
BEGIN
  IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Permission denied' USING ERRCODE = '42501'; END IF;
  UPDATE public.access_grants SET status = 'cancelled', resolved_at = v_stamp, resolved_by = auth.uid(), updated_at = v_stamp, updated_by = auth.uid()
    WHERE id = p_id AND status = 'pending';
  IF NOT FOUND THEN RETURN jsonb_build_object('outcome', 'not_pending'); END IF;
  INSERT INTO public.audit_events(actor_id, action, entity_id) VALUES (auth.uid(), 'access.grant_cancelled', p_id::text);
  RETURN jsonb_build_object('outcome', 'cancelled', 'grantId', p_id);
END $$;

-- Called on the signed-in student's own LMS entry. Uses only auth.uid() and that account's verified email.
CREATE FUNCTION public.lms_activate_pending_grants()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_email text; g record; v_days integer; v_stamp timestamptz; v_enr uuid; v_count integer := 0;
BEGIN
  IF v_uid IS NULL THEN RETURN 0; END IF;
  SELECT lower(btrim(email)) INTO v_email FROM auth.users WHERE id = v_uid AND email_confirmed_at IS NOT NULL;
  IF v_email IS NULL OR v_email = '' THEN RETURN 0; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.access_grants WHERE email = v_email AND status = 'pending') THEN RETURN 0; END IF;
  IF (SELECT count(*) FROM auth.users WHERE lower(btrim(email)) = v_email AND email_confirmed_at IS NOT NULL) <> 1 THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('grant:' || v_email, 0));
  FOR g IN SELECT id, course_id FROM public.access_grants WHERE email = v_email AND status = 'pending' ORDER BY created_at, id FOR UPDATE LOOP
    SELECT access_days INTO v_days FROM public.courses WHERE id = g.course_id AND status = 'published' FOR SHARE;
    IF v_days IS NULL OR v_days <= 0 THEN CONTINUE; END IF; -- stays pending until the course is available
    PERFORM pg_advisory_xact_lock(hashtextextended(v_uid::text || g.course_id::text, 0));
    v_stamp := clock_timestamp();
    IF EXISTS (SELECT 1 FROM public.enrollments WHERE user_id = v_uid AND course_id = g.course_id) THEN
      -- An access record already exists: leave it untouched and flag the grant for staff.
      UPDATE public.access_grants SET status = 'conflict', user_id = v_uid, resolved_at = v_stamp, updated_at = v_stamp WHERE id = g.id;
      INSERT INTO public.audit_events(actor_id, action, entity_id) VALUES (v_uid, 'access.grant_conflict', g.id::text);
      CONTINUE;
    END IF;
    INSERT INTO public.enrollments(user_id, course_id, starts_at, expires_at)
      VALUES (v_uid, g.course_id, v_stamp, v_stamp + make_interval(days => v_days)) RETURNING id INTO v_enr;
    UPDATE public.access_grants SET status = 'activated', user_id = v_uid, enrollment_id = v_enr, resolved_at = v_stamp, updated_at = v_stamp WHERE id = g.id;
    INSERT INTO public.audit_events(actor_id, action, entity_id) VALUES (v_uid, 'access.grant_activated', g.id::text);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END $$;

REVOKE ALL ON FUNCTION public.lms_grant_check_input(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lms_grant_access_by_email(text, uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lms_update_pending_grant(uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lms_cancel_pending_grant(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lms_activate_pending_grants() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_grant_access_by_email(text, uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.lms_update_pending_grant(uuid, text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.lms_cancel_pending_grant(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.lms_activate_pending_grants() TO authenticated, service_role;
