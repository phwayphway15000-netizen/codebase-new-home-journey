-- Additive preparation only: disabled, no membership/role/grant seeds, no existing policies changed.
CREATE TABLE public.team_access_config (id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT false);
GRANT ALL ON public.team_access_config TO service_role;
ALTER TABLE public.team_access_config ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.team_super_admins (user_id uuid PRIMARY KEY REFERENCES public.profiles(id), CHECK(user_id IN ('8dffb780-59db-4e90-b521-0412200d5b46','2cf882bb-1c9c-4ea2-9e5f-36a8017380fc')));
GRANT ALL ON public.team_super_admins TO service_role;
ALTER TABLE public.team_super_admins ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.team_staff (user_id uuid PRIMARY KEY REFERENCES public.profiles(id), active boolean NOT NULL DEFAULT true, version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.team_staff TO authenticated;
GRANT ALL ON public.team_staff TO service_role;
ALTER TABLE public.team_staff ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.team_staff_permissions (user_id uuid NOT NULL REFERENCES public.team_staff(user_id), permission text NOT NULL CHECK(permission IN ('dashboard.view','students.view','enrollments.manage','courses.view','courses.manage','lessons.manage','orders.view','payments.review','announcements.manage','cms.manage','progress.view','reports.view')), PRIMARY KEY(user_id,permission));
GRANT SELECT ON public.team_staff_permissions TO authenticated;
GRANT ALL ON public.team_staff_permissions TO service_role;
ALTER TABLE public.team_staff_permissions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.team_access_audit (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid REFERENCES public.profiles(id), grantee_id uuid NOT NULL REFERENCES public.profiles(id), action text NOT NULL, old_grants text[] NOT NULL, new_grants text[] NOT NULL, old_active boolean, new_active boolean, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.team_access_audit TO authenticated;
GRANT ALL ON public.team_access_audit TO service_role;
ALTER TABLE public.team_access_audit ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.lms_team_enabled() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT COALESCE((SELECT enabled FROM public.team_access_config WHERE id),false) $$;
CREATE FUNCTION public.lms_is_super_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND public.lms_team_enabled() AND EXISTS(SELECT 1 FROM public.team_super_admins s JOIN auth.users u ON u.id=s.user_id WHERE s.user_id=auth.uid() AND u.email_confirmed_at IS NOT NULL AND ((u.id='8dffb780-59db-4e90-b521-0412200d5b46' AND lower(u.email)='thawzinaung107@gmail.com') OR (u.id='2cf882bb-1c9c-4ea2-9e5f-36a8017380fc' AND lower(u.email)='collin@myanants.com'))) $$;
CREATE FUNCTION public.lms_has_permission(p_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND CASE
 WHEN p_permission IN ('staff.manage','roles.super_admin') THEN public.lms_is_super_admin()
 WHEN p_permission='security.manage' THEN CASE WHEN NOT public.lms_team_enabled() THEN public.has_role(auth.uid(),'admin') ELSE public.lms_is_super_admin() END
 WHEN p_permission NOT IN ('dashboard.view','students.view','enrollments.manage','courses.view','courses.manage','lessons.manage','orders.view','payments.review','announcements.manage','cms.manage','progress.view','reports.view') THEN false
 WHEN NOT public.lms_team_enabled() THEN public.has_role(auth.uid(),'admin')
 ELSE public.lms_is_super_admin() OR EXISTS(SELECT 1 FROM public.team_staff s JOIN public.team_staff_permissions p USING(user_id) WHERE s.user_id=auth.uid() AND s.active AND p.permission=p_permission) END $$;
CREATE FUNCTION public.lms_access_snapshot() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('configured',true,'active',public.lms_team_enabled(),'superAdmin',public.lms_is_super_admin(),'legacyAdmin',NOT public.lms_team_enabled() AND public.has_role(auth.uid(),'admin'),'staff',EXISTS(SELECT 1 FROM public.team_staff WHERE user_id=auth.uid() AND active),'version',COALESCE((SELECT version FROM public.team_staff WHERE user_id=auth.uid()),0),'permissions',COALESCE((SELECT jsonb_agg(k ORDER BY k) FROM unnest(ARRAY['dashboard.view','students.view','enrollments.manage','courses.view','courses.manage','lessons.manage','orders.view','payments.review','announcements.manage','cms.manage','progress.view','reports.view']) k WHERE public.lms_has_permission(k)),'[]'::jsonb)) WHERE auth.uid() IS NOT NULL $$;
CREATE POLICY team_staff_read ON public.team_staff FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.lms_is_super_admin());
CREATE POLICY team_permissions_read ON public.team_staff_permissions FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.lms_is_super_admin());
CREATE POLICY team_audit_read ON public.team_access_audit FOR SELECT TO authenticated USING(public.lms_is_super_admin());

CREATE FUNCTION public.lms_team_find_account(p_email text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.lms_is_super_admin() THEN RAISE EXCEPTION 'Permission denied' USING ERRCODE='42501'; END IF;
 IF p_email IS NULL OR length(p_email)>254 THEN RAISE EXCEPTION 'Invalid email'; END IF;
 SELECT jsonb_build_object('userId',u.id,'email',u.email,'name',p.display_name,'alreadyStaff',EXISTS(SELECT 1 FROM public.team_staff WHERE user_id=u.id),'superAdmin',EXISTS(SELECT 1 FROM public.team_super_admins WHERE user_id=u.id)) INTO result FROM auth.users u JOIN public.profiles p ON p.id=u.id WHERE lower(u.email)=lower(trim(p_email)) AND u.email_confirmed_at IS NOT NULL;
 RETURN result;
END $$;
CREATE FUNCTION public.lms_team_directory(p_page integer, p_search text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.lms_is_super_admin() THEN RAISE EXCEPTION 'Permission denied' USING ERRCODE='42501'; END IF;
 IF p_page IS NULL OR p_page<0 OR p_page>10000 OR p_search IS NULL OR length(p_search)>100 THEN RAISE EXCEPTION 'Invalid page'; END IF;
 WITH members AS (SELECT p.id AS "userId",p.email,p.display_name AS name,CASE WHEN s.active OR a.user_id IS NOT NULL THEN 'active' ELSE 'inactive' END AS status,COALESCE((SELECT jsonb_agg(permission ORDER BY permission) FROM public.team_staff_permissions WHERE user_id=p.id),'[]'::jsonb) AS permissions,COALESCE(s.version,0) AS version,a.user_id IS NOT NULL AS "superAdmin" FROM public.profiles p LEFT JOIN public.team_staff s ON s.user_id=p.id LEFT JOIN public.team_super_admins a ON a.user_id=p.id WHERE (s.user_id IS NOT NULL OR a.user_id IS NOT NULL) AND (p_search='' OR position(lower(p_search) IN lower(p.email||' '||p.display_name))>0))
 SELECT jsonb_build_object('members',COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT * FROM members ORDER BY "superAdmin" DESC,email,"userId" LIMIT 25 OFFSET p_page*25) r),'[]'::jsonb),'total',(SELECT count(*) FROM members),'audit',COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT * FROM public.team_access_audit ORDER BY created_at DESC,id LIMIT 25 OFFSET p_page*25) r),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
CREATE FUNCTION public.lms_team_save(p_user uuid,p_permissions text[],p_active boolean,p_expected_version integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old public.team_staff%ROWTYPE; before_grants text[]; after_grants text[];
BEGIN
 IF NOT public.lms_is_super_admin() THEN RAISE EXCEPTION 'Permission denied' USING ERRCODE='42501'; END IF;
 IF p_user IS NULL OR p_active IS NULL OR p_permissions IS NULL OR p_expected_version IS NULL OR p_expected_version<0 THEN RAISE EXCEPTION 'Invalid access'; END IF;
 IF p_user=auth.uid() OR p_user IN ('8dffb780-59db-4e90-b521-0412200d5b46','2cf882bb-1c9c-4ea2-9e5f-36a8017380fc') THEN RAISE EXCEPTION 'Pinned Super Admin cannot be changed' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id=u.id WHERE u.id=p_user AND u.email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Verified existing account required'; END IF;
 IF cardinality(p_permissions)>12 OR EXISTS(SELECT 1 FROM unnest(p_permissions) k WHERE k IS NULL OR k NOT IN ('dashboard.view','students.view','enrollments.manage','courses.view','courses.manage','lessons.manage','orders.view','payments.review','announcements.manage','cms.manage','progress.view','reports.view')) THEN RAISE EXCEPTION 'Nondelegable or unknown permission' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('team:'||p_user::text,0));
 SELECT * INTO old FROM public.team_staff WHERE user_id=p_user FOR UPDATE;
 IF COALESCE(old.version,0)<>p_expected_version THEN RAISE EXCEPTION 'Access changed in another editor' USING ERRCODE='40001'; END IF;
 SELECT COALESCE(array_agg(permission ORDER BY permission),'{}'::text[]) INTO before_grants FROM public.team_staff_permissions WHERE user_id=p_user;
 SELECT COALESCE(array_agg(DISTINCT k ORDER BY k),'{}'::text[]) INTO after_grants FROM unnest(p_permissions) k;
 INSERT INTO public.team_staff(user_id,active,version) VALUES(p_user,p_active,1) ON CONFLICT(user_id) DO UPDATE SET active=p_active,version=team_staff.version+1,updated_at=clock_timestamp();
 DELETE FROM public.team_staff_permissions WHERE user_id=p_user;
 INSERT INTO public.team_staff_permissions(user_id,permission) SELECT p_user,k FROM unnest(after_grants) k;
 INSERT INTO public.team_access_audit(actor_id,grantee_id,action,old_grants,new_grants,old_active,new_active) VALUES(auth.uid(),p_user,CASE WHEN old.user_id IS NULL THEN 'staff.appointed' WHEN NOT p_active THEN 'staff.deactivated' WHEN old.active=false THEN 'staff.reactivated' WHEN cardinality(after_grants)=0 THEN 'grants.revoked' ELSE 'grants.saved' END,before_grants,after_grants,old.active,p_active);
END $$;
REVOKE ALL ON FUNCTION public.lms_team_enabled(),public.lms_is_super_admin(),public.lms_has_permission(text),public.lms_access_snapshot(),public.lms_team_find_account(text),public.lms_team_directory(integer,text),public.lms_team_save(uuid,text[],boolean,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.lms_team_enabled(),public.lms_is_super_admin(),public.lms_has_permission(text),public.lms_access_snapshot(),public.lms_team_find_account(text),public.lms_team_directory(integer,text),public.lms_team_save(uuid,text[],boolean,integer) TO authenticated,service_role;
