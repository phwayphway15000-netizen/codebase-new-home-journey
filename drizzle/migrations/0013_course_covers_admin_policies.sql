CREATE POLICY course_covers_admin_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY course_covers_admin_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin')
  AND (storage.foldername(name))[1] = 'courses' AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));
CREATE POLICY course_covers_admin_update ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin')
  AND (storage.foldername(name))[1] = 'courses' AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));
CREATE POLICY course_covers_admin_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin'));