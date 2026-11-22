-- STAGED, NOT EXECUTED. Only explicit owner emergency rollback approval permits restored legacy admin privileges.
-- Keep new tables/audit/grants, student roles, enrollments and progress. No destructive rollback.
UPDATE public.team_access_config SET enabled=false WHERE id=true;
-- The staged has_role and lms_has_permission then restore legacy admin behavior.
-- Restore previous frontend only with separate publication approval. Do not claim this retains granular enforcement.
