// @vitest-environment node
// TEST ONLY: in-memory PostgreSQL. No real users, grants, playback or Cloud writes.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const db = new PGlite();
const super1='8dffb780-59db-4e90-b521-0412200d5b46',super2='2cf882bb-1c9c-4ea2-9e5f-36a8017380fc',staff='1c38c344-01c3-41fd-9a6b-ec936f631cb5',other='e672b652-4b55-4e64-9385-b1e673b18cc1';
const course='11111111-1111-4111-8111-111111111111', otherCourse='22222222-2222-4222-8222-222222222222', lesson='44444444-4444-4444-8444-444444444444';
const as=async(id:string)=>db.exec(`RESET ROLE;SELECT set_config('test.uid','${id}',false);SET ROLE authenticated;`);
const forward=readFileSync('database-proposals/team-progress-scope-hardening.sql','utf8');
const rollback=readFileSync('database-proposals/team-progress-scope-hardening-rollback.sql','utf8');
const policies=()=>db.query('SELECT schemaname,tablename,policyname,cmd,roles,qual,with_check FROM pg_policies ORDER BY schemaname,tablename,policyname');
const funcs=()=>db.query("SELECT oid::regprocedure::text AS signature,pg_get_functiondef(oid) AS definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('lms_has_permission','lms_is_super_admin','lms_admin_course_progress','lms_admin_student_lesson_progress') ORDER BY 1");
let originalPolicies: unknown[]=[];
let originalFunctions: unknown[]=[];
async function grant(permission:string) {
 await as(super1);
 const version=(await db.query<{version:number}>('SELECT version FROM team_staff WHERE user_id=$1',[staff])).rows[0]?.version??0;
 await db.query('SELECT lms_team_save($1,$2,true,$3)',[staff,[permission],version]);
 await as(staff);
}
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
describe('prospective progress scope hardening: isolated PostgreSQL TEST, not real E2E',()=>{
 it('reproduces original leakage then applies only the prospective proposal in isolated PostgreSQL',async()=>{
  await db.exec(`RESET ROLE;
   INSERT INTO courses(id,slug,title,status) VALUES('${course}','scope-test','TEST course','draft'),('${otherCourse}','scope-other','TEST other course','draft');
   INSERT INTO modules(id,course_id,title) VALUES('33333333-3333-4333-8333-333333333333','${course}','TEST module');
   INSERT INTO lessons(id,module_id,title,duration_seconds) VALUES('${lesson}','33333333-3333-4333-8333-333333333333','TEST lesson',30);
   -- Test fixture only: no provider requests or real media; do not alter production readiness guards.
   ALTER TABLE lessons DISABLE TRIGGER USER;
   UPDATE lessons SET status='published',video_status='ready' WHERE id='${lesson}';
   ALTER TABLE lessons ENABLE TRIGGER USER;
   INSERT INTO enrollments(user_id,course_id,expires_at) VALUES('${other}','${course}',now()+interval '1 day'),('${super2}','${otherCourse}',now()+interval '1 day');
   UPDATE profiles SET display_name='TEST enrolled learner' WHERE id='${other}';`);
  await grant('progress.view');
  expect((await db.query('SELECT email FROM profiles WHERE id=$1',[other])).rows).toHaveLength(1);
  expect((await db.query('SELECT * FROM enrollments WHERE user_id=$1',[other])).rows).toHaveLength(1);
  await db.exec('RESET ROLE');originalPolicies=(await policies()).rows;originalFunctions=(await funcs()).rows;
  await db.exec(forward);
  await as(staff);
  expect((await db.query('SELECT * FROM profiles WHERE id=$1',[other])).rows).toEqual([]);
  expect((await db.query('SELECT * FROM enrollments WHERE user_id=$1',[other])).rows).toEqual([]);
 });
 it('progress-only direct profile/enrollment reads are self-only, not a directory grant',async()=>{
  await grant('progress.view');
  expect((await db.query<{id:string}>('SELECT id FROM profiles')).rows.map(r=>r.id)).toEqual([staff]);
  expect((await db.query('SELECT * FROM enrollments')).rows).toEqual([]);
 });
 it('unchanged authorized course-progress RPC returns only enrolled learner name/email and pagination',async()=>{
  await grant('progress.view');
  const rows=(await db.query<{student_id:string;display_name:string;email:string;total:number;total_count:number}>("SELECT * FROM lms_admin_course_progress($1,25,0,'')",[course])).rows;
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({student_id:other,display_name:'TEST enrolled learner',email:'other@example.test',total:1});
  expect(Number(rows[0]?.total_count)).toBe(1);
  expect((await db.query("SELECT * FROM lms_admin_course_progress($1,25,1,'')",[course])).rows).toEqual([]);
  expect((await db.query("SELECT * FROM lms_admin_course_progress($1,25,0,'absent')",[course])).rows).toEqual([]);
  const lessons=(await db.query<{lesson_id:string}>('SELECT * FROM lms_admin_student_lesson_progress($1,$2)',[course,other])).rows;
  expect(lessons.map(r=>r.lesson_id)).toEqual([lesson]);
 });
 it.each(['students.view','enrollments.manage','orders.view'])('%s retains broad profile/enrollment reads but cannot call progress RPC without its grant',async permission=>{
  await grant(permission);
  expect((await db.query('SELECT * FROM profiles WHERE id=$1',[other])).rows).toHaveLength(1);
  expect((await db.query('SELECT * FROM enrollments WHERE user_id=$1',[other])).rows).toHaveLength(1);
  await expect(db.query("SELECT * FROM lms_admin_course_progress($1,25,0,'')",[course])).rejects.toThrow(/Admin access/);
 });
 it.each([super1,super2])('pinned Super Admin %s retains the existing permission-based access',async id=>{
  await as(id);
  const allowed=(await db.query<{students:boolean;enrollments:boolean;orders:boolean}>("SELECT lms_has_permission('students.view') students,lms_has_permission('enrollments.manage') enrollments,lms_has_permission('orders.view') orders")).rows[0];
  expect(allowed).toEqual({students:true,enrollments:true,orders:true});
  expect((await db.query('SELECT * FROM profiles')).rows).toHaveLength(4);
  expect((await db.query('SELECT * FROM enrollments')).rows).toHaveLength(2);
  expect((await db.query("SELECT * FROM lms_admin_course_progress($1,25,0,'')",[course])).rows).toHaveLength(1);
 });
 it('student own profile/enrollment and WITH CHECK display-name update remain available',async()=>{
  await as(other);
  expect((await db.query<{id:string}>('SELECT id FROM profiles')).rows.map(r=>r.id)).toEqual([other]);
  expect((await db.query<{user_id:string}>('SELECT user_id FROM enrollments')).rows.map(r=>r.user_id)).toEqual([other]);
  await db.query('UPDATE profiles SET display_name=$1 WHERE id=$2',['TEST changed name',other]);
  expect((await db.query<{display_name:string}>('SELECT display_name FROM profiles WHERE id=$1',[other])).rows[0]?.display_name).toBe('TEST changed name');
  await expect(db.query('UPDATE profiles SET email=$1 WHERE id=$2',['forbidden@example.test',other])).rejects.toThrow(/permission denied/);
  await expect(db.query("SELECT * FROM lms_admin_course_progress($1,25,0,'')",[course])).rejects.toThrow(/Admin access/);
 });
 it('only two SELECT predicates change; all other policies, checks and function definitions are byte-equivalent',async()=>{
  await db.exec('RESET ROLE');
  const changed=(await policies()).rows;
  const untouched=(rows:unknown[])=>rows.filter(r=>{const p=r as {policyname:string};return !['profiles_admin_read','enrollments_read'].includes(p.policyname);});
  expect(untouched(changed)).toEqual(untouched(originalPolicies));
  expect((await funcs()).rows).toEqual(originalFunctions);
  const targets=changed.filter(r=>['profiles_admin_read','enrollments_read'].includes((r as {policyname:string}).policyname)) as {cmd:string;qual:string;with_check:null}[];
  expect(targets).toHaveLength(2);
  for(const target of targets){expect(target.cmd).toBe('SELECT');expect(target.qual).not.toContain('progress.view');expect(target.with_check).toBeNull();}
 });
 it('separately staged rollback restores exactly original policies, then forward reapplies safely in TEST only',async()=>{
  await db.exec('RESET ROLE');
  await db.exec(rollback);
  expect((await policies()).rows).toEqual(originalPolicies);
  await grant('progress.view');
  expect((await db.query('SELECT * FROM profiles WHERE id=$1',[other])).rows).toHaveLength(1);
  await db.exec('RESET ROLE');await db.exec(forward);await as(staff);
  expect((await db.query('SELECT * FROM profiles WHERE id=$1',[other])).rows).toEqual([]);
 });
});
