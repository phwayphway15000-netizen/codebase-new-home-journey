// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STAFF_PERMISSIONS } from './permissions';
const db = new PGlite();
const super1='8dffb780-59db-4e90-b521-0412200d5b46',super2='2cf882bb-1c9c-4ea2-9e5f-36a8017380fc',staff='1c38c344-01c3-41fd-9a6b-ec936f631cb5',other='e672b652-4b55-4e64-9385-b1e673b18cc1';
const as=async(id:string)=>db.exec(`RESET ROLE;SELECT set_config('test.uid','${id}',false);SET ROLE authenticated;`);
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE SCHEMA storage;CREATE SCHEMA realtime;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb DEFAULT '{}');CREATE TABLE auth.sessions(id uuid,user_id uuid);CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean,file_size_limit bigint);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array($1,'/')$$;CREATE FUNCTION storage.extension(text) RETURNS text LANGUAGE sql AS $$SELECT split_part($1,'.',2)$$;GRANT USAGE ON SCHEMA public,auth,storage TO authenticated,anon;GRANT ALL ON storage.objects TO authenticated;CREATE PUBLICATION supabase_realtime;`);
 for(const f of readdirSync('drizzle/migrations').filter(f=>f.endsWith('.sql')&&f<'0020').sort()) await db.exec(readFileSync('drizzle/migrations/'+f,'utf8'));
 await db.exec(readFileSync('drizzle/migrations/0020_team_access_disabled_preparation.sql','utf8'));
 await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('${super1}','thawzinaung107@gmail.com',now()),('${super2}','collin@myanants.com',now()),('${staff}','staff@example.test',now()),('${other}','other@example.test',now()); INSERT INTO user_roles(user_id,role) VALUES('${staff}','admin'),('${other}','admin');INSERT INTO team_super_admins VALUES('${super1}'),('${super2}'); INSERT INTO team_access_config VALUES(true,false);`);
 await db.exec('GRANT SELECT ON public.redeem_codes TO anon, authenticated'); // mirror live preflight table-level grant
 await db.exec(readFileSync('drizzle/migrations/0021_team_access_cutover_disabled.sql','utf8'));
 await db.exec('UPDATE team_access_config SET enabled=true;');await as(super1);
},30000);
afterAll(()=>db.close());
describe('TEST: actual applied migration path, isolated PostgreSQL, NOT genuine E2E',()=>{
 it('no legacy admin policy or privileged RPC survives cutover',async()=>{
  await db.exec('RESET ROLE');const policies=await db.query<{tablename:string;policyname:string}>('SELECT tablename,policyname FROM pg_policies WHERE schemaname IN (\'public\',\'storage\') AND (qual LIKE \'%has_role%\' OR with_check LIKE \'%has_role%\')');expect(policies.rows).toEqual([]);
  await as(staff);expect((await db.query<{allowed:boolean}>("SELECT has_role(auth.uid(),'admin') allowed")).rows[0]?.allowed).toBe(false);
  await expect(db.query('SELECT * FROM lms_admin_course_progress($1,25,0,\'\')',['11111111-1111-4111-8111-111111111111'])).rejects.toThrow(/Admin access/);
 });
 it('zero-grant old admin cannot modify draft courses or read other users',async()=>{
  await as(super1);await db.exec("INSERT INTO courses(slug,title,status) VALUES('private','Private','draft')");await as(staff);expect((await db.query("SELECT * FROM courses WHERE slug='private'")).rows).toHaveLength(0);await expect(db.exec("INSERT INTO courses(slug,title) VALUES('unauthorized','Unauthorized')")).rejects.toThrow(/row-level security/);expect((await db.query('SELECT * FROM profiles')).rows).toHaveLength(1);
 });
 it('courses.view sees drafts but cannot edit; courses.manage then grants writes',async()=>{
  await as(super1);await db.query('SELECT lms_team_save($1,$2,true,0)',[staff,['courses.view']]);await as(staff);expect((await db.query("SELECT * FROM courses WHERE slug='private'")).rows).toHaveLength(1);await db.exec("UPDATE courses SET title='Wrong' WHERE slug='private'");await as(super1);expect((await db.query<{title:string}>("SELECT title FROM courses WHERE slug='private'")).rows[0]?.title).toBe('Private');await db.query('SELECT lms_team_save($1,$2,true,1)',[staff,['courses.view','courses.manage']]);await as(staff);await db.exec("UPDATE courses SET title='Allowed' WHERE slug='private'");await as(super1);expect((await db.query<{title:string}>("SELECT title FROM courses WHERE slug='private'")).rows[0]?.title).toBe('Allowed');
 });
 it('legacy payment/access/cover/security RPCs deny zero-grant admin',async()=>{
  await as(other);const id='11111111-1111-4111-8111-111111111111';
  for(const query of ["SELECT lms_manage_access($1,now()+interval '1 day',false)","SELECT lms_review_order($1,true,'',repeat('a',64),now()+interval '1 day')","SELECT lms_admin_lesson_cover_info($1)","SELECT lms_admin_delete_lesson($1)","SELECT * FROM lms_admin_student_lesson_progress($1,$1)"]){await expect(db.query(query,[id])).rejects.toThrow(/Admin access/);}
 });
 it('new signup remains student and cannot inherit allowlist legacy admin after cutover',async()=>{
  await db.exec(`RESET ROLE;INSERT INTO admin_emails VALUES('signup@example.test');INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('11111111-1111-4111-8111-111111111111','signup@example.test',now());`);expect((await db.query<{role:string}>("SELECT role FROM user_roles WHERE user_id='11111111-1111-4111-8111-111111111111'")).rows.map(x=>x.role)).toEqual(['student']);
 });
 it('exactly two super admins keep all privileged access independent of old admin enum',async()=>{await as(super2);expect((await db.query<{allowed:boolean}>("SELECT lms_has_permission('security.manage') allowed")).rows[0]?.allowed).toBe(true);});
 it('direct API RLS is isolated for every individual module grant',async()=>{
  await db.exec(`RESET ROLE; SELECT set_config('test.uid','${super1}',false);
   INSERT INTO cms_sections(key,title,published) VALUES('permission-fixture','Private CMS',false);
   INSERT INTO academy_settings(key,value,published) VALUES('permission-fixture','Private setting',false);
   INSERT INTO announcements(title,content,status) VALUES('Private announcement','Text','draft');
   INSERT INTO modules(id,course_id,title) SELECT '33333333-3333-4333-8333-333333333333',id,'Module' FROM courses WHERE slug='private';
   INSERT INTO lessons(id,module_id,title) VALUES('44444444-4444-4444-8444-444444444444','33333333-3333-4333-8333-333333333333','Draft');
   INSERT INTO lesson_progress(user_id,lesson_id) VALUES('${other}','44444444-4444-4444-8444-444444444444');
   INSERT INTO lesson_watch_stats(user_id,lesson_id) VALUES('${other}','44444444-4444-4444-8444-444444444444');`);
  const tables=[['courses',"slug='private'",['courses.view']],['cms_sections',"key='permission-fixture'",['cms.manage']],['academy_settings',"key='permission-fixture'",['security.manage']],['announcements',"status='draft'",['announcements.manage']],['lesson_progress',`user_id='${other}'`,['progress.view']],['lesson_watch_stats',`user_id='${other}'`,['progress.view']],['profiles',`id='${other}'`,['students.view','enrollments.manage','orders.view','progress.view']]] as const;
  for(const permission of STAFF_PERMISSIONS){
   await as(super1);const current=(await db.query<{version:number}>('SELECT version FROM team_staff WHERE user_id=$1',[staff])).rows[0]?.version;
   await db.query('SELECT lms_team_save($1,$2,true,$3)',[staff,[permission],current??0]);await as(staff);
   for(const [table,where,allowed] of tables){const rows=(await db.query(`SELECT * FROM ${table} WHERE ${where}`)).rows;expect(rows.length>0,`${permission} -> ${table}`).toBe((allowed as readonly string[]).includes(permission));}
  }
 });
 it('code metadata grant never permits reading hashes or direct writes',async()=>{
  await as(super1);const current=(await db.query<{version:number}>('SELECT version FROM team_staff WHERE user_id=$1',[staff])).rows[0]?.version;
  await db.query('SELECT lms_team_save($1,$2,true,$3)',[staff,['enrollments.manage'],current??0]);await as(staff);
  await expect(db.query('SELECT code_hash FROM redeem_codes')).rejects.toThrow(/permission denied/);
  await expect(db.query('UPDATE redeem_codes SET revoked_at=now()')).rejects.toThrow(/permission denied/);
 });

 it('diagnostic: progress-only currently exposes unrelated enrollment metadata through direct RLS',async()=>{
  await db.exec(`RESET ROLE; INSERT INTO enrollments(user_id,course_id,expires_at) SELECT '${other}',id,now()+interval '1 day' FROM courses WHERE slug='private';`);
  await as(super1);
  const current=(await db.query<{version:number}>('SELECT version FROM team_staff WHERE user_id=$1',[staff])).rows[0]?.version;
  await db.query('SELECT lms_team_save($1,$2,true,$3)',[staff,['progress.view'],current??0]);
  await as(staff);
  expect((await db.query<{allowed:boolean}>("SELECT lms_has_permission('students.view') OR lms_has_permission('enrollments.manage') AS allowed")).rows[0]?.allowed).toBe(false);
  // Evidence of the active scope concern, not an endorsement or a fix.
  expect((await db.query('SELECT user_id,source_code,starts_at,expires_at,revoked_at FROM enrollments WHERE user_id=$1',[other])).rows).toHaveLength(1);
  expect((await db.query('SELECT email FROM profiles WHERE id=$1',[other])).rows).toHaveLength(1);
 });

});
