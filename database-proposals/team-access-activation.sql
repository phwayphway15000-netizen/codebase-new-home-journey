-- STAGED DATA CUTOVER, NOT EXECUTED. Requires separate owner release + effective-role-change approval.
-- Execute through the supported change-data tool AFTER cutover DDL, in this one transaction.
BEGIN;
DO $$ BEGIN
 IF (SELECT count(*) FROM auth.users WHERE email_confirmed_at IS NOT NULL AND ((id='8dffb780-59db-4e90-b521-0412200d5b46' AND lower(email)='thawzinaung107@gmail.com') OR (id='2cf882bb-1c9c-4ea2-9e5f-36a8017380fc' AND lower(email)='collin@myanants.com')))<>2 THEN RAISE EXCEPTION 'Exact confirmed owners required'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_super_admins) OR EXISTS(SELECT 1 FROM public.team_staff) OR EXISTS(SELECT 1 FROM public.team_staff_permissions) OR EXISTS(SELECT 1 FROM public.team_access_config WHERE enabled) THEN RAISE EXCEPTION 'Cutover already initialized: stop for review'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id='1c38c344-01c3-41fd-9a6b-ec936f631cb5' AND email_confirmed_at IS NOT NULL) OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id='e672b652-4b55-4e64-9385-b1e673b18cc1' AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Exact existing staff accounts required'; END IF;
END $$;
INSERT INTO public.team_super_admins(user_id) VALUES('8dffb780-59db-4e90-b521-0412200d5b46'),('2cf882bb-1c9c-4ea2-9e5f-36a8017380fc');
INSERT INTO public.team_staff(user_id,active) VALUES('1c38c344-01c3-41fd-9a6b-ec936f631cb5',true),('e672b652-4b55-4e64-9385-b1e673b18cc1',true);
-- DEFAULT ZERO grants. Legacy user_roles data is preserved; has_role(admin) becomes ineffective when enabled.
INSERT INTO public.team_access_audit(actor_id,grantee_id,action,old_grants,new_grants,old_active,new_active) VALUES
 (NULL,'8dffb780-59db-4e90-b521-0412200d5b46','cutover.super_admin','{}','{staff.manage,security.manage,roles.super_admin}',NULL,true),
 (NULL,'2cf882bb-1c9c-4ea2-9e5f-36a8017380fc','cutover.super_admin','{}','{staff.manage,security.manage,roles.super_admin}',NULL,true),
 (NULL,'1c38c344-01c3-41fd-9a6b-ec936f631cb5','cutover.legacy_admin_to_staff','{legacy.admin}','{}',true,true),
 (NULL,'e672b652-4b55-4e64-9385-b1e673b18cc1','cutover.legacy_admin_to_staff','{legacy.admin}','{}',true,true);
INSERT INTO public.team_access_config(id,enabled) VALUES(true,true);
COMMIT;
