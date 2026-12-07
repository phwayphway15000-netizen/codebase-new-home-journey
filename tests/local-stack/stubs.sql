-- LOCAL TEST ONLY. Minimal stand-ins for the hosted auth/storage schemas so the applied migrations load on a throwaway PostgreSQL.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE ROLE authenticator LOGIN NOINHERIT PASSWORD 'local-only';
  GRANT anon, authenticated, service_role TO authenticator;
 END IF; END $$;
CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA realtime;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(auth.jwt()->>'sub','')::uuid$$;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb DEFAULT '{}');
CREATE TABLE auth.sessions(id uuid,user_id uuid);
CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean,file_size_limit bigint);
CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array($1,'/')$$;
CREATE FUNCTION storage.extension(text) RETURNS text LANGUAGE sql AS $$SELECT split_part($1,'.',2)$$;
GRANT USAGE ON SCHEMA public,auth,storage TO authenticated,anon,service_role;
GRANT ALL ON storage.objects TO authenticated,service_role;
GRANT SELECT ON auth.users, auth.sessions TO service_role;
-- Hosted default: new public objects are granted to the API roles; migrations and RLS narrow them.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
CREATE PUBLICATION supabase_realtime;
