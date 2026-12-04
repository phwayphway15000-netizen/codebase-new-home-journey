-- Platform default privileges granted more than intended on the new table; RLS already blocked use, this removes the grants too.
REVOKE ALL ON public.access_grants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.access_grants TO authenticated;