-- REVIEWED PROPOSAL ONLY. NOT APPLIED. No managed migration journal entry.
-- Shared live backend requires separate explicit activation approval.
-- First create lesson-covers via Storage API: private, 5 MB,
-- allowed_mime_types = image/jpeg, image/png, image/webp. No bucket SQL writes.
-- Private equivalent of lessons.cover_path: existing public lesson SELECT *
-- must never expose private cover paths or uploader identities.
CREATE TABLE public.lesson_cover_paths (
  lesson_id uuid PRIMARY KEY REFERENCES public.lessons(id) ON DELETE CASCADE,
  cover_path text
);
GRANT SELECT ON public.lesson_cover_paths TO authenticated;
GRANT ALL ON public.lesson_cover_paths TO service_role;
ALTER TABLE public.lesson_cover_paths ENABLE ROW LEVEL SECURITY;
CREATE POLICY lesson_cover_paths_admin ON public.lesson_cover_paths FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin'));

-- Private storage.buckets has RLS with no caller SELECT policy in the current
-- backend. Read configuration through a bounded admin-checked definer, never
-- through a caller-scoped bucket subquery or new managed-schema grants/policies.
CREATE FUNCTION public.lms_lesson_covers_configured() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(),'admin') AND EXISTS (
    SELECT 1 FROM storage.buckets WHERE id='lesson-covers' AND NOT public
      AND file_size_limit=5242880 AND cardinality(allowed_mime_types)=3
      AND allowed_mime_types @> ARRAY['image/jpeg','image/png','image/webp']::text[]
  )
$$;
REVOKE ALL ON FUNCTION public.lms_lesson_covers_configured() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_lesson_covers_configured() TO authenticated;

CREATE FUNCTION public.lms_validate_lesson_cover() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.lesson_id IS DISTINCT FROM OLD.lesson_id THEN
    RAISE EXCEPTION 'Lesson cover references cannot move between lessons';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.cover_path IS NOT DISTINCT FROM OLD.cover_path THEN RETURN NEW; END IF;
  IF NEW.cover_path IS NULL THEN RETURN NEW; END IF;
  IF NOT public.has_role(auth.uid(), 'admin') OR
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
REVOKE ALL ON FUNCTION public.lms_validate_lesson_cover() FROM PUBLIC;
CREATE TRIGGER lesson_cover_guard BEFORE INSERT OR UPDATE ON public.lesson_cover_paths
FOR EACH ROW EXECUTE FUNCTION public.lms_validate_lesson_cover();

CREATE POLICY lesson_covers_admin_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='lesson-covers' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY lesson_covers_admin_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='lesson-covers' AND public.has_role(auth.uid(),'admin')
  AND name ~ ('^lessons/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$')
  AND EXISTS (SELECT 1 FROM public.lessons l WHERE l.id::text=(storage.foldername(name))[2])
  AND public.lms_lesson_covers_configured());
-- Storage performs an INSERT permission probe before completed size metadata exists.
-- Enforce size/type at the bucket API; validate completed metadata again on save.
-- Immutable unique objects: intentionally NO UPDATE or DELETE policy.
-- Do not clean abandoned/saved covers until transactional reference coordination exists.

CREATE FUNCTION public.lms_admin_lesson_cover_info(p_lesson uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p text; configured boolean;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.lessons WHERE id=p_lesson) THEN RAISE EXCEPTION 'Lesson not found'; END IF;
  SELECT cover_path INTO p FROM public.lesson_cover_paths WHERE lesson_id=p_lesson;
  SELECT public.lms_lesson_covers_configured() INTO configured;
  RETURN jsonb_build_object('configured', configured, 'path', p);
END $$;
REVOKE ALL ON FUNCTION public.lms_admin_lesson_cover_info(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_admin_lesson_cover_info(uuid) TO authenticated;

CREATE FUNCTION public.lms_admin_save_lesson_cover(p_lesson uuid, p_title text, p_description text,
  p_auto_publish boolean, p_cover text, p_expected text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE current_path text;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF p_title IS NULL OR p_description IS NULL OR p_auto_publish IS NULL OR
     length(trim(p_title)) NOT BETWEEN 1 AND 160 OR length(p_title)>160 OR
     length(p_description)>2000 OR p_cover IS NULL THEN
    RAISE EXCEPTION 'Invalid lesson details'; END IF;
  IF NOT public.lms_lesson_covers_configured() THEN
    RAISE EXCEPTION 'Private lesson covers are not configured'; END IF;
  PERFORM 1 FROM public.lessons WHERE id=p_lesson FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lesson not found'; END IF;
  SELECT cover_path INTO current_path FROM public.lesson_cover_paths WHERE lesson_id=p_lesson;
  -- Exact committed retry is a no-op, not an accidental overwrite.
  IF current_path IS NOT DISTINCT FROM p_cover AND EXISTS (SELECT 1 FROM public.lessons
    WHERE id=p_lesson AND title=p_title AND description=p_description AND auto_publish=p_auto_publish) THEN RETURN; END IF;
  IF current_path IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Cover changed in another editor'; END IF;
  INSERT INTO public.lesson_cover_paths(lesson_id,cover_path) VALUES(p_lesson,p_cover)
    ON CONFLICT(lesson_id) DO UPDATE SET cover_path=EXCLUDED.cover_path;
  UPDATE public.lessons SET title=p_title,description=p_description,auto_publish=p_auto_publish WHERE id=p_lesson;
END $$;
-- Only this admin-checked definer may write mappings; direct authenticated table
-- writes are not granted, so callers cannot bypass the lesson lock/conflict check.
REVOKE ALL ON FUNCTION public.lms_admin_save_lesson_cover(uuid,text,text,boolean,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_admin_save_lesson_cover(uuid,text,text,boolean,text,text) TO authenticated;