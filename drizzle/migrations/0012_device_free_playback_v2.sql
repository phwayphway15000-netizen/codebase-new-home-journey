CREATE OR REPLACE FUNCTION public.lms_lesson_playback_mapping_v2(p_lesson uuid)
RETURNS TABLE(encrypted_video text, library_id text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in again'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.bunny_security_checks WHERE id=true AND method='automated' AND embed_tokens AND preview_referrer AND unsigned_denied AND direct_media_denied AND signed_allowed AND verified_at>now()-interval '6 hours') THEN RAISE EXCEPTION 'Bunny security configuration unverified'; END IF;
RETURN QUERY SELECT v.encrypted_video,v.library_id FROM public.lesson_bunny_videos v JOIN public.bunny_security_checks s ON s.id=true AND s.library_id=v.library_id JOIN public.lessons l ON l.id=v.lesson_id JOIN public.modules m ON m.id=l.module_id JOIN public.courses c ON c.id=m.course_id JOIN public.enrollments e ON e.course_id=c.id WHERE l.id=p_lesson AND l.status='published' AND l.video_status='ready' AND c.status='published' AND e.user_id=auth.uid() AND e.starts_at<=now() AND e.expires_at>now() AND e.revoked_at IS NULL;
END $function$;
REVOKE ALL ON FUNCTION public.lms_lesson_playback_mapping_v2(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_lesson_playback_mapping_v2(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.lms_save_progress_v2(p_lesson uuid, p_position integer, p_completed boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE l public.lessons; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in again'; END IF;
SELECT * INTO l FROM public.lessons WHERE id=p_lesson AND status='published';
IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.modules m JOIN public.courses c ON c.id=m.course_id AND c.status='published' JOIN public.enrollments e ON e.course_id=m.course_id WHERE m.id=l.module_id AND e.user_id=auth.uid() AND e.starts_at<=now() AND e.revoked_at IS NULL AND e.expires_at>now()) THEN RAISE EXCEPTION 'Active course access required'; END IF;
IF p_position IS NULL OR p_position<0 OR p_position>l.duration_seconds THEN RAISE EXCEPTION 'Invalid playback position'; END IF;
INSERT INTO public.lesson_progress(user_id,lesson_id,position_seconds,completed) VALUES(auth.uid(),p_lesson,p_position,COALESCE(p_completed,false) AND p_position>=l.duration_seconds*0.9 AND l.duration_seconds>0) ON CONFLICT(user_id,lesson_id) DO UPDATE SET position_seconds=p_position,completed=lesson_progress.completed OR EXCLUDED.completed,updated_at=now();
END $function$;
REVOKE ALL ON FUNCTION public.lms_save_progress_v2(uuid,integer,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_save_progress_v2(uuid,integer,boolean) TO authenticated;

COMMENT ON FUNCTION public.lms_bunny_playback_mapping(uuid,text) IS 'DEPRECATED: replaced by lms_lesson_playback_mapping_v2 (device-free). Kept for rollback.';
COMMENT ON FUNCTION public.lms_save_progress(uuid,integer,boolean,text,text) IS 'DEPRECATED: replaced by lms_save_progress_v2 (device-free). Kept for rollback.';