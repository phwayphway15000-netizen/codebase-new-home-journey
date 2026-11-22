-- STAGED CUTOVER DDL ONLY. Apply only with explicit matched-release approval.

-- Existing ownership and public-read expressions are retained; no enrollment/progress/provider changes.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _user_id IS NOT NULL AND _user_id=auth.uid() AND (_role<>'admin' OR NOT public.lms_team_enabled()) AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;

CREATE OR REPLACE FUNCTION public.lms_admin_course_progress(p_course uuid, p_limit integer, p_offset integer, p_search text)
RETURNS TABLE(student_id uuid, display_name text, email text, completed integer, total integer, last_activity timestamptz, total_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.lms_has_permission('progress.view') THEN RAISE EXCEPTION 'Admin access required'; END IF;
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

CREATE OR REPLACE FUNCTION public.lms_admin_student_lesson_progress(p_course uuid, p_student uuid)
RETURNS TABLE(lesson_id uuid, title text, module_position integer, lesson_position integer, duration_seconds integer,
  watched_seconds integer, position_seconds integer, completed_at timestamptz, last_activity timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.lms_has_permission('progress.view') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  RETURN QUERY SELECT l.id, l.title, m.position, l.position, l.duration_seconds,
    COALESCE(s.watched_seconds, 0), COALESCE(lp.position_seconds, 0), s.completed_at, GREATEST(s.updated_at, lp.updated_at)
    FROM public.lessons l JOIN public.modules m ON m.id = l.module_id
    LEFT JOIN public.lesson_watch_stats s ON s.lesson_id = l.id AND s.user_id = p_student
    LEFT JOIN public.lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = p_student
    WHERE m.course_id = p_course AND l.status = 'published' AND l.video_status = 'ready'
    ORDER BY m.position, l.position;
END $$;

CREATE OR REPLACE FUNCTION public.lms_admin_create_upload_lesson(p_course uuid, p_title text, p_description text, p_position integer, p_request uuid, p_auto_publish boolean)
RETURNS TABLE(lesson_id uuid, created boolean) LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m uuid; l uuid; pos integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.lms_has_permission('lessons.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  PERFORM 1 FROM public.courses WHERE id = p_course FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course not found'; END IF;
  SELECT id INTO l FROM public.lessons WHERE upload_request = p_request;
  IF l IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.lessons x JOIN public.modules y ON y.id = x.module_id WHERE x.id = l AND y.course_id = p_course) THEN RAISE EXCEPTION 'Upload request belongs to another course'; END IF;
    RETURN QUERY SELECT l, false; RETURN;
  END IF;
  SELECT id INTO m FROM public.modules WHERE course_id = p_course ORDER BY position, id LIMIT 1;
  IF m IS NULL THEN
    INSERT INTO public.modules(course_id, title, position) VALUES (p_course, 'Course Lessons', 0) RETURNING id INTO m;
  END IF;
  SELECT COALESCE(p_position, (SELECT COALESCE(max(x.position) + 1, 0) FROM public.lessons x JOIN public.modules y ON y.id = x.module_id WHERE y.course_id = p_course)) INTO pos;
  INSERT INTO public.lessons(module_id, title, description, position, status, video_status, upload_request, auto_publish)
  VALUES (m, p_title, COALESCE(p_description, ''), GREATEST(pos, 0), 'draft', 'unconfigured', p_request, COALESCE(p_auto_publish, false)) RETURNING id INTO l;
  RETURN QUERY SELECT l, true;
END $$;

CREATE OR REPLACE FUNCTION public.lms_admin_delete_lesson(p_lesson uuid) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.lms_has_permission('lessons.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  PERFORM 1 FROM public.lessons WHERE id = p_lesson FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lesson not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.lesson_progress WHERE lesson_id = p_lesson) THEN RAISE EXCEPTION 'Students have progress on this lesson; unpublish it instead'; END IF;
  UPDATE public.lessons SET status = 'draft' WHERE id = p_lesson AND status <> 'draft';
  DELETE FROM public.lesson_bunny_videos WHERE lesson_id = p_lesson;
  DELETE FROM public.lessons WHERE id = p_lesson;
END $$;

CREATE OR REPLACE FUNCTION public.lms_admin_map_draft_video(p_lesson uuid, p_library text, p_encrypted text, p_fingerprint text, p_duration integer)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE existing public.lesson_bunny_videos%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT public.lms_has_permission('lessons.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 PERFORM 1 FROM public.lessons WHERE id=p_lesson AND status='draft' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose an existing draft lesson'; END IF;
 SELECT * INTO existing FROM public.lesson_bunny_videos WHERE lesson_id=p_lesson;
 IF FOUND THEN
   IF existing.library_id=p_library AND existing.video_fingerprint=p_fingerprint THEN RETURN 'already_mapped'; END IF;
   RAISE EXCEPTION 'Existing video mapping is protected';
 END IF;
 IF p_library !~ '^[1-9][0-9]*$' OR p_fingerprint !~ '^[a-f0-9]{64}$' OR length(p_encrypted)<32 OR p_duration<0 THEN RAISE EXCEPTION 'Invalid video mapping'; END IF;
 INSERT INTO public.lesson_bunny_videos(lesson_id,library_id,encrypted_video,video_fingerprint) VALUES(p_lesson,p_library,p_encrypted,p_fingerprint);
 UPDATE public.lessons SET video_status='ready',duration_seconds=CASE WHEN p_duration>0 THEN p_duration ELSE duration_seconds END WHERE id=p_lesson;
 RETURN 'mapped';
END $$;

CREATE OR REPLACE FUNCTION public.bunny_mapping_draft_only() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NOT public.lms_has_permission('lessons.manage') OR NOT EXISTS(SELECT 1 FROM public.lessons l JOIN public.modules m ON m.id=l.module_id JOIN public.courses c ON c.id=m.course_id WHERE l.id=COALESCE(NEW.lesson_id,OLD.lesson_id) AND l.status='draft') THEN RAISE EXCEPTION 'Admin and draft lesson required'; END IF; IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.lms_admin_lesson_cover_info(p_lesson uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p text; configured boolean;
BEGIN
  IF NOT public.lms_has_permission('courses.view') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.lessons WHERE id=p_lesson) THEN RAISE EXCEPTION 'Lesson not found'; END IF;
  SELECT cover_path INTO p FROM public.lesson_cover_paths WHERE lesson_id=p_lesson;
  SELECT public.lms_lesson_covers_configured() INTO configured;
  RETURN jsonb_build_object('configured', configured, 'path', p);
END $$;

CREATE OR REPLACE FUNCTION public.lms_admin_save_lesson_cover(p_lesson uuid, p_title text, p_description text,
  p_auto_publish boolean, p_cover text, p_expected text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE current_path text;
BEGIN
  IF NOT public.lms_has_permission('lessons.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF p_title IS NULL OR p_description IS NULL OR p_auto_publish IS NULL OR
     length(trim(p_title)) NOT BETWEEN 1 AND 160 OR length(p_title)>160 OR
     length(p_description)>2000 OR p_cover IS NULL THEN
    RAISE EXCEPTION 'Invalid lesson details'; END IF;
  IF NOT public.lms_lesson_covers_configured() THEN
    RAISE EXCEPTION 'Private lesson covers are not configured'; END IF;
  PERFORM 1 FROM public.lessons WHERE id=p_lesson FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lesson not found'; END IF;
  SELECT cover_path INTO current_path FROM public.lesson_cover_paths WHERE lesson_id=p_lesson;
  IF current_path IS NOT DISTINCT FROM p_cover AND EXISTS (SELECT 1 FROM public.lessons
    WHERE id=p_lesson AND title=p_title AND description=p_description AND auto_publish=p_auto_publish) THEN RETURN; END IF;
  IF current_path IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Cover changed in another editor'; END IF;
  INSERT INTO public.lesson_cover_paths(lesson_id,cover_path) VALUES(p_lesson,p_cover)
    ON CONFLICT(lesson_id) DO UPDATE SET cover_path=EXCLUDED.cover_path;
  UPDATE public.lessons SET title=p_title,description=p_description,auto_publish=p_auto_publish WHERE id=p_lesson;
END $$;

CREATE OR REPLACE FUNCTION public.lms_lesson_covers_configured() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.lms_has_permission('lessons.manage') AND EXISTS (
    SELECT 1 FROM storage.buckets WHERE id='lesson-covers' AND NOT public
      AND file_size_limit=5242880
  )
$$;

CREATE OR REPLACE FUNCTION public.lms_validate_lesson_cover() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.lesson_id IS DISTINCT FROM OLD.lesson_id THEN
    RAISE EXCEPTION 'Lesson cover references cannot move between lessons';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.cover_path IS NOT DISTINCT FROM OLD.cover_path THEN RETURN NEW; END IF;
  IF NEW.cover_path IS NULL THEN RETURN NEW; END IF;
  IF NOT public.lms_has_permission('lessons.manage') OR
     NEW.cover_path !~ ('^lessons/' || NEW.lesson_id::text || '/' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$') OR
     NOT EXISTS (SELECT 1 FROM storage.objects o JOIN storage.buckets b ON b.id=o.bucket_id
       WHERE b.id='lesson-covers' AND NOT b.public AND o.name=NEW.cover_path
       AND CASE WHEN o.metadata->>'size' ~ '^[0-9]{1,7}$'
         THEN (o.metadata->>'size')::bigint BETWEEN 1 AND 5242880 ELSE false END
       AND ((NEW.cover_path LIKE '%.jpg' AND o.metadata->>'mimetype'='image/jpeg')
         OR (NEW.cover_path LIKE '%.png' AND o.metadata->>'mimetype'='image/png')
         OR (NEW.cover_path LIKE '%.webp' AND o.metadata->>'mimetype'='image/webp'))) THEN
    RAISE EXCEPTION 'Valid private lesson cover required';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.lms_issue_code(p_course uuid,p_student uuid,p_hash text,p_expires timestamptz) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result uuid;
BEGIN
 IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF p_student IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_student) THEN RAISE EXCEPTION 'Choose an existing assigned student'; END IF;
 IF p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' OR p_expires IS NULL OR p_expires<=clock_timestamp() THEN RAISE EXCEPTION 'Valid code expiry required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.courses WHERE id=p_course AND status='published' AND access_days IS NOT NULL) THEN RAISE EXCEPTION 'Published course access duration required'; END IF;
 INSERT INTO public.redeem_codes(course_id,assigned_to,code_hash,expires_at) VALUES(p_course,p_student,p_hash,p_expires) RETURNING id INTO result;
 INSERT INTO public.audit_events(actor_id,action,entity_id) VALUES(auth.uid(),'code.issued',result::text); RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.lms_manage_access(p_id uuid,p_expires timestamptz,p_revoke boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF; IF NOT p_revoke AND p_expires<=now() THEN RAISE EXCEPTION 'Future expiry required'; END IF; UPDATE public.enrollments SET expires_at=CASE WHEN p_revoke THEN expires_at ELSE p_expires END,revoked_at=CASE WHEN p_revoke THEN now() ELSE NULL END WHERE id=p_id; IF NOT FOUND THEN RAISE EXCEPTION 'Enrollment not found'; END IF; INSERT INTO public.audit_events(actor_id,action,entity_id) VALUES(auth.uid(),CASE WHEN p_revoke THEN 'access.revoked' ELSE 'access.updated' END,p_id::text); END $$;

CREATE OR REPLACE FUNCTION public.lms_reissue_code(p_id uuid,p_hash text,p_expires timestamptz) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.redeem_codes; BEGIN IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF; SELECT * INTO c FROM public.redeem_codes WHERE id=p_id FOR UPDATE; IF NOT FOUND OR c.redeemed_at IS NOT NULL THEN RAISE EXCEPTION 'Used codes cannot be reissued'; END IF; IF length(p_hash)<>64 OR p_expires<=now() THEN RAISE EXCEPTION 'A valid future expiry is required'; END IF; UPDATE public.redeem_codes SET code_hash=p_hash,expires_at=p_expires,revoked_at=NULL WHERE id=c.id; INSERT INTO public.audit_events(actor_id,action,entity_id) VALUES(auth.uid(),'code.reissued',c.id::text); END $$;

CREATE OR REPLACE FUNCTION public.lms_revoke_code(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT public.lms_has_permission('enrollments.manage') THEN RAISE EXCEPTION 'Admin access required'; END IF; UPDATE public.redeem_codes SET revoked_at=now() WHERE id=p_id AND redeemed_at IS NULL; IF NOT FOUND THEN RAISE EXCEPTION 'Code not found or already used'; END IF; INSERT INTO public.audit_events(actor_id,action,entity_id) VALUES(auth.uid(),'code.revoked',p_id::text); END $$;

CREATE OR REPLACE FUNCTION public.lms_review_order(p_order uuid,p_approve boolean,p_reason text,p_hash text,p_expires timestamptz) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE o public.orders; result uuid; BEGIN IF NOT public.lms_has_permission('payments.review') THEN RAISE EXCEPTION 'Admin access required'; END IF; SELECT * INTO o FROM public.orders WHERE id=p_order FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF; IF o.status='approved' THEN SELECT id INTO result FROM public.redeem_codes WHERE order_id=o.id; RETURN result; END IF; IF o.status<>'pending' THEN RAISE EXCEPTION 'Payment already reviewed'; END IF; IF p_approve THEN IF length(p_hash)<>64 OR p_expires<=now() THEN RAISE EXCEPTION 'Valid code expiry required'; END IF; INSERT INTO public.redeem_codes(code_hash,course_id,order_id,assigned_to,expires_at) VALUES(p_hash,o.course_id,o.id,o.user_id,p_expires) RETURNING id INTO result; ELSE IF length(trim(COALESCE(p_reason,'')))=0 OR length(p_reason)>1000 THEN RAISE EXCEPTION 'A rejection reason is required'; END IF; END IF; UPDATE public.orders SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,rejection_reason=CASE WHEN p_approve THEN NULL ELSE p_reason END,verified_by=auth.uid(),reviewed_at=now() WHERE id=o.id; INSERT INTO public.audit_events(actor_id,action,entity_id) VALUES(auth.uid(),CASE WHEN p_approve THEN 'payment.approved' ELSE 'payment.rejected' END,o.id::text); RETURN result; END $$;

CREATE OR REPLACE FUNCTION public.lms_revoke_device(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF; UPDATE public.registered_devices SET revoked_at=now() WHERE id=p_id AND (user_id=auth.uid() OR public.lms_has_permission('security.manage')); IF NOT FOUND THEN RAISE EXCEPTION 'Device not found'; END IF; INSERT INTO public.audit_events(actor_id,action,entity_id) VALUES(auth.uid(),'device.revoked',p_id::text); END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  legacy public.legacy_users%rowtype;
  em text := lower(coalesce(new.email, ''));
begin
  if new.email_confirmed_at is not null then
    select * into legacy from public.legacy_users where lower(email) = em and claimed_by is null;
  end if;
  insert into public.profiles (id, email, display_name, legacy_user_id)
  values (new.id, coalesce(new.email, ''),
    coalesce(nullif(legacy.display_name, ''), new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email,''), '@', 1)),
    legacy.legacy_id)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  if legacy.legacy_id is not null then
    update public.legacy_users set claimed_by = new.id where legacy_id = legacy.legacy_id;
    if legacy.role = 'admin' AND NOT public.lms_team_enabled() then
      insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
    end if;
  end if;
  if NOT public.lms_team_enabled() and new.email_confirmed_at is not null and exists (select 1 from public.admin_emails where lower(email) = em) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;

DROP POLICY IF EXISTS courses_admin ON public.courses;

CREATE POLICY courses_admin_read ON public.courses FOR SELECT TO authenticated USING(public.lms_has_permission('courses.view'));

CREATE POLICY courses_admin_insert ON public.courses FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('courses.manage'));

CREATE POLICY courses_admin_update ON public.courses FOR UPDATE TO authenticated USING(public.lms_has_permission('courses.manage')) WITH CHECK(public.lms_has_permission('courses.manage'));

CREATE POLICY courses_admin_delete ON public.courses FOR DELETE TO authenticated USING(public.lms_has_permission('courses.manage'));

DROP POLICY IF EXISTS modules_admin ON public.modules;

CREATE POLICY modules_admin_read ON public.modules FOR SELECT TO authenticated USING(public.lms_has_permission('courses.view'));

CREATE POLICY modules_admin_insert ON public.modules FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('lessons.manage'));

CREATE POLICY modules_admin_update ON public.modules FOR UPDATE TO authenticated USING(public.lms_has_permission('lessons.manage')) WITH CHECK(public.lms_has_permission('lessons.manage'));

CREATE POLICY modules_admin_delete ON public.modules FOR DELETE TO authenticated USING(public.lms_has_permission('lessons.manage'));

DROP POLICY IF EXISTS lessons_admin ON public.lessons;

CREATE POLICY lessons_admin_read ON public.lessons FOR SELECT TO authenticated USING(public.lms_has_permission('courses.view'));

CREATE POLICY lessons_admin_insert ON public.lessons FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('lessons.manage'));

CREATE POLICY lessons_admin_update ON public.lessons FOR UPDATE TO authenticated USING(public.lms_has_permission('lessons.manage')) WITH CHECK(public.lms_has_permission('lessons.manage'));

CREATE POLICY lessons_admin_delete ON public.lessons FOR DELETE TO authenticated USING(public.lms_has_permission('lessons.manage'));

DROP POLICY IF EXISTS orders_read ON public.orders;

CREATE POLICY orders_read ON public.orders FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.lms_has_permission('orders.view'));

DROP POLICY IF EXISTS enrollments_read ON public.enrollments;

CREATE POLICY enrollments_read ON public.enrollments FOR SELECT TO authenticated USING(user_id=auth.uid() OR (public.lms_has_permission('students.view') OR public.lms_has_permission('enrollments.manage') OR public.lms_has_permission('orders.view') OR public.lms_has_permission('progress.view')));

DROP POLICY IF EXISTS devices_read ON public.registered_devices;

CREATE POLICY devices_read ON public.registered_devices FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.lms_has_permission('security.manage'));

DROP POLICY IF EXISTS progress_read ON public.lesson_progress;

CREATE POLICY progress_read ON public.lesson_progress FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.lms_has_permission('progress.view'));

DROP POLICY IF EXISTS cms_admin ON public.cms_sections;

CREATE POLICY cms_admin_read ON public.cms_sections FOR SELECT TO authenticated USING(public.lms_has_permission('cms.manage'));

CREATE POLICY cms_admin_insert ON public.cms_sections FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('cms.manage'));

CREATE POLICY cms_admin_update ON public.cms_sections FOR UPDATE TO authenticated USING(public.lms_has_permission('cms.manage')) WITH CHECK(public.lms_has_permission('cms.manage'));

CREATE POLICY cms_admin_delete ON public.cms_sections FOR DELETE TO authenticated USING(public.lms_has_permission('cms.manage'));

DROP POLICY IF EXISTS settings_admin ON public.academy_settings;

CREATE POLICY settings_admin_read ON public.academy_settings FOR SELECT TO authenticated USING(public.lms_has_permission('security.manage'));

CREATE POLICY settings_admin_insert ON public.academy_settings FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('security.manage'));

CREATE POLICY settings_admin_update ON public.academy_settings FOR UPDATE TO authenticated USING(public.lms_has_permission('security.manage')) WITH CHECK(public.lms_has_permission('security.manage'));

CREATE POLICY settings_admin_delete ON public.academy_settings FOR DELETE TO authenticated USING(public.lms_has_permission('security.manage'));

DROP POLICY IF EXISTS audit_admin ON public.audit_events;

CREATE POLICY audit_admin ON public.audit_events FOR SELECT TO authenticated USING(public.lms_has_permission('reports.view'));

DROP POLICY IF EXISTS receipts_read ON storage.objects;

CREATE POLICY receipts_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='payment-receipts' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.lms_has_permission('orders.view')));

DROP POLICY IF EXISTS profiles_admin_read ON public.profiles;

CREATE POLICY profiles_admin_read ON public.profiles FOR SELECT TO authenticated USING((public.lms_has_permission('students.view') OR public.lms_has_permission('enrollments.manage') OR public.lms_has_permission('orders.view') OR public.lms_has_permission('progress.view')));

DROP POLICY IF EXISTS bunny_mapping_admin ON public.lesson_bunny_videos;

CREATE POLICY bunny_mapping_admin_read ON public.lesson_bunny_videos FOR SELECT TO authenticated USING(public.lms_has_permission('courses.view'));

CREATE POLICY bunny_mapping_admin_insert ON public.lesson_bunny_videos FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('lessons.manage'));

CREATE POLICY bunny_mapping_admin_update ON public.lesson_bunny_videos FOR UPDATE TO authenticated USING(public.lms_has_permission('lessons.manage')) WITH CHECK(public.lms_has_permission('lessons.manage'));

CREATE POLICY bunny_mapping_admin_delete ON public.lesson_bunny_videos FOR DELETE TO authenticated USING(public.lms_has_permission('lessons.manage'));

DROP POLICY IF EXISTS bunny_security_admin ON public.bunny_security_checks;

CREATE POLICY bunny_security_admin_read ON public.bunny_security_checks FOR SELECT TO authenticated USING(public.lms_has_permission('security.manage'));

CREATE POLICY bunny_security_admin_insert ON public.bunny_security_checks FOR INSERT TO authenticated WITH CHECK(public.lms_has_permission('security.manage'));

CREATE POLICY bunny_security_admin_update ON public.bunny_security_checks FOR UPDATE TO authenticated USING(public.lms_has_permission('security.manage')) WITH CHECK(public.lms_has_permission('security.manage'));

CREATE POLICY bunny_security_admin_delete ON public.bunny_security_checks FOR DELETE TO authenticated USING(public.lms_has_permission('security.manage'));

DROP POLICY IF EXISTS course_covers_admin_read ON storage.objects;

CREATE POLICY course_covers_admin_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'course-covers' AND public.lms_has_permission('courses.view'));

DROP POLICY IF EXISTS course_covers_admin_insert ON storage.objects;

CREATE POLICY course_covers_admin_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'course-covers' AND public.lms_has_permission('courses.manage')
  AND (storage.foldername(name))[1] = 'courses' AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));

DROP POLICY IF EXISTS course_covers_admin_update ON storage.objects;

CREATE POLICY course_covers_admin_update ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'course-covers' AND public.lms_has_permission('courses.manage'))
WITH CHECK (bucket_id = 'course-covers' AND public.lms_has_permission('courses.manage')
  AND (storage.foldername(name))[1] = 'courses' AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));

DROP POLICY IF EXISTS course_covers_admin_delete ON storage.objects;

CREATE POLICY course_covers_admin_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'course-covers' AND public.lms_has_permission('courses.manage'));

DROP POLICY IF EXISTS lesson_cover_paths_admin ON public.lesson_cover_paths;

CREATE POLICY lesson_cover_paths_admin ON public.lesson_cover_paths FOR SELECT TO authenticated
USING (public.lms_has_permission('courses.view'));

DROP POLICY IF EXISTS lesson_covers_admin_read ON storage.objects;

CREATE POLICY lesson_covers_admin_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='lesson-covers' AND public.lms_has_permission('courses.view'));

DROP POLICY IF EXISTS lesson_covers_admin_insert ON storage.objects;

CREATE POLICY lesson_covers_admin_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='lesson-covers' AND public.lms_has_permission('lessons.manage')
  AND name ~ ('^lessons/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$')
  AND EXISTS (SELECT 1 FROM public.lessons l WHERE l.id::text=(storage.foldername(name))[2])
  AND public.lms_lesson_covers_configured());

DROP POLICY IF EXISTS watch_stats_read ON public.lesson_watch_stats;

CREATE POLICY watch_stats_read ON public.lesson_watch_stats FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.lms_has_permission('progress.view'));

DROP POLICY IF EXISTS announcements_read ON public.announcements;

CREATE POLICY announcements_read ON public.announcements FOR SELECT TO authenticated USING (
  public.lms_has_permission('announcements.manage') OR (status='published' AND published_at IS NOT NULL AND (expires_at IS NULL OR expires_at>now()))
);

DROP POLICY IF EXISTS announcements_insert ON public.announcements;

CREATE POLICY announcements_insert ON public.announcements FOR INSERT TO authenticated WITH CHECK (public.lms_has_permission('announcements.manage'));

DROP POLICY IF EXISTS announcements_update ON public.announcements;

CREATE POLICY announcements_update ON public.announcements FOR UPDATE TO authenticated USING (public.lms_has_permission('announcements.manage')) WITH CHECK (public.lms_has_permission('announcements.manage'));

-- Grant only safe code metadata, never hash/plaintext; direct reads re-evaluate caller grants.
-- Live preflight 2026-11-22: anon/authenticated hold table-level SELECT (incl. code_hash); remove it before column grants.
REVOKE SELECT ON public.redeem_codes FROM anon, authenticated;
GRANT SELECT(id,course_id,order_id,assigned_to,expires_at,redeemed_by,redeemed_at,revoked_at,created_at) ON public.redeem_codes TO authenticated;
CREATE POLICY codes_metadata_read ON public.redeem_codes FOR SELECT TO authenticated USING(public.lms_has_permission('enrollments.manage'));
