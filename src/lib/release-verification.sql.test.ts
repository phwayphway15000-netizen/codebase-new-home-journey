// @vitest-environment node
// TEST ONLY: in-memory PostgreSQL built from the applied migrations. No real users, grants, emails or Cloud writes. Not browser E2E.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collectProgress, progressCell } from './student-progress-summary';
const db = new PGlite();
const super1='8dffb780-59db-4e90-b521-0412200d5b46',super2='2cf882bb-1c9c-4ea2-9e5f-36a8017380fc',staff='1c38c344-01c3-41fd-9a6b-ec936f631cb5';
const fresh='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',badPhone='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',s1='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',s2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',s3='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3';
const courseA='11111111-1111-4111-8111-111111111111',courseB='22222222-2222-4222-8222-222222222222',modA='33333333-3333-4333-8333-33333333333a',modB='33333333-3333-4333-8333-33333333333b';
const lesson=(c:'a'|'b',n:number)=>`44444444-4444-4444-8444-44444444440${c}`.slice(0,-2)+c+n;
const mig=(f:string)=>readFileSync('drizzle/migrations/'+f,'utf8');
const as=async(id:string)=>db.exec(`RESET ROLE;SELECT set_config('test.uid','${id}',false);SET ROLE authenticated;`);
const root=()=>db.exec('RESET ROLE');
const activate=async()=>(await db.query<{n:number}>('SELECT lms_activate_pending_grants() n')).rows[0]!.n;
const enr=async(u:string)=>{await root();return (await db.query<{id:string;course_id:string;days:number;age:number;expires_at:string}>("SELECT id,course_id,round(extract(epoch from expires_at-starts_at)/86400)::int days,round(extract(epoch from now()-starts_at))::int age,expires_at::text FROM enrollments WHERE user_id=$1",[u])).rows;};
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE SCHEMA storage;CREATE SCHEMA realtime;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb DEFAULT '{}');CREATE TABLE auth.sessions(id uuid,user_id uuid);CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean,file_size_limit bigint);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array($1,'/')$$;CREATE FUNCTION storage.extension(text) RETURNS text LANGUAGE sql AS $$SELECT split_part($1,'.',2)$$;GRANT USAGE ON SCHEMA public,auth,storage TO authenticated,anon;GRANT ALL ON storage.objects TO authenticated;CREATE PUBLICATION supabase_realtime;`);
 const files=readdirSync('drizzle/migrations').filter(f=>f.endsWith('.sql')).sort();
 for(const f of files.filter(f=>f<'0021')) await db.exec(mig(f));
 await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('${super1}','thawzinaung107@gmail.com',now()),('${super2}','collin@myanants.com',now()),('${staff}','staff@example.test',now()),('${s1}','s1@example.test',now()),('${s2}','s2@example.test',now()),('${s3}','s3@example.test',now()); INSERT INTO team_super_admins VALUES('${super1}'),('${super2}'); INSERT INTO team_access_config VALUES(true,false);`);
 await db.exec('GRANT SELECT ON public.redeem_codes TO anon, authenticated');
 for(const f of files.filter(f=>f>='0021'&&f<'0023')) await db.exec(mig(f));
 await db.exec('UPDATE team_access_config SET enabled=true;');
 await db.exec(mig(files.find(f=>f.startsWith('0023'))!));
 await db.exec('GRANT ALL ON public.access_grants TO anon, authenticated'); // platform default found live, then the applied follow-up
 for(const f of files.filter(f=>f>='0024')) await db.exec(mig(f));
 await db.exec(`INSERT INTO courses(id,slug,title,status,access_days) VALUES('${courseA}','ta','TEST A','published',30),('${courseB}','tb','TEST B','published',60);
  INSERT INTO modules(id,course_id,title) VALUES('${modA}','${courseA}','TEST'),('${modB}','${courseB}','TEST');`);
 for(const [c,m,n] of [['a',modA,6],['b',modB,3]] as const) for(let i=1;i<=n;i++) await db.exec(`INSERT INTO lessons(id,module_id,title,duration_seconds,position) VALUES('${lesson(c,i)}','${m}','TEST ${c}${i}',60,${i})`);
 // Fixture only: mark lessons ready without a provider. Lesson a6 stays a draft.
 await db.exec(`ALTER TABLE lessons DISABLE TRIGGER USER;UPDATE lessons SET status='published',video_status='ready' WHERE id<>'${lesson('a',6)}';ALTER TABLE lessons ENABLE TRIGGER USER;`);
},60000);
afterAll(()=>db.close());

describe('pre-release rules on the applied migrations: isolated PostgreSQL TEST, not real E2E',()=>{
 it('sign-up phone is saved by the account trigger, cleaned, and never grants a role',async()=>{
  await root();
  await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES('${fresh}','New.Student@Example.test',NULL,'{"phone":"09 123-456 789","role":"admin","is_super_admin":true}'),('${badPhone}','bad@example.test',NULL,'{"phone":"call me"}')`);
  expect((await db.query('SELECT id,phone FROM profiles WHERE id IN ($1,$2) ORDER BY id',[fresh,badPhone])).rows).toEqual([{id:fresh,phone:'09123456789'},{id:badPhone,phone:null}]);
  expect((await db.query('SELECT role FROM user_roles WHERE user_id=$1',[fresh])).rows).toEqual([{role:'student'}]);
  expect((await db.query('SELECT 1 FROM team_staff WHERE user_id=$1 UNION ALL SELECT 1 FROM team_super_admins WHERE user_id=$1',[fresh])).rows).toEqual([]);
  await as(fresh);
  expect((await db.query<{any:boolean}>("SELECT bool_or(lms_has_permission(k)) AS any FROM unnest(ARRAY['dashboard.view','students.view','enrollments.manage','courses.manage','lessons.manage','progress.view','reports.view','cms.manage','security.manage','staff.manage']) k")).rows[0]!.any).toBe(false);
  // the student cannot rewrite the saved number afterwards
  let changed=true; try{ const r=await db.query("UPDATE profiles SET phone='0999999999' WHERE id=$1",[fresh]); changed=(r.affectedRows??0)>0; }catch{ changed=false; }
  await root();
  if(changed) expect.fail('student changed the saved phone');
  expect((await db.query('SELECT phone FROM profiles WHERE id=$1',[fresh])).rows).toEqual([{phone:'09123456789'}]);
 });
 it('pending grant waits for a verified sign-up, starts the clock at first entry and is idempotent',async()=>{
  await as(super1);
  const out=(await db.query<{r:{outcome:string}}>("SELECT lms_grant_access_by_email(' New.Student@example.TEST ',$1,'paid','TEST Viber note',NULL) r",[courseA])).rows[0]!.r;
  expect(out.outcome).toBe('pending');
  await as(fresh); expect(await activate()).toBe(0); expect(await enr(fresh)).toEqual([]);
  await root(); await db.exec(`UPDATE access_grants SET created_at=now()-interval '10 days';UPDATE auth.users SET email_confirmed_at=now() WHERE id='${fresh}'`);
  await as(fresh); expect(await activate()).toBe(1);
  const first=await enr(fresh); expect(first).toHaveLength(1);
  expect(first[0]).toMatchObject({course_id:courseA,days:30}); expect(first[0]!.age).toBeLessThanOrEqual(2);
  await as(fresh); expect(await activate()).toBe(0); expect(await activate()).toBe(0);
  expect(await enr(fresh)).toEqual(first);
  expect((await db.query("SELECT status,user_id,email FROM access_grants")).rows).toEqual([{status:'activated',user_id:fresh,email:'new.student@example.test'}]);
 });
 it('the new student sees only their own records and cannot use any admin function',async()=>{
  await as(fresh);
  expect((await db.query('SELECT * FROM access_grants')).rows).toEqual([]);
  expect((await db.query('SELECT * FROM audit_events')).rows).toEqual([]);
  expect((await db.query<{id:string}>('SELECT id FROM profiles')).rows).toEqual([{id:fresh}]);
  expect((await db.query<{user_id:string}>('SELECT DISTINCT user_id FROM enrollments')).rows).toEqual([{user_id:fresh}]);
  await expect(db.query("SELECT lms_grant_access_by_email('x@example.test',$1,'free','',NULL)",[courseB])).rejects.toThrow();
  await expect(db.query("SELECT * FROM lms_admin_course_progress($1,100,0,'')",[courseA])).rejects.toThrow(/Admin access/);
  await expect(db.query('SELECT * FROM lms_admin_student_lesson_progress($1,$2)',[courseA,s1])).rejects.toThrow(/Admin access/);
  await expect(db.query("SELECT lms_manage_access($1,now()+interval '900 days',false)",[(await enr(fresh))[0]!.id])).rejects.toThrow();
  await root();
 });
 it('All Students progress: real report function + list calculation match hand-counted lessons',async()=>{
  await root();
  await db.exec(`INSERT INTO enrollments(user_id,course_id,expires_at) VALUES('${s1}','${courseA}',now()+interval '30 days'),('${s1}','${courseB}',now()+interval '60 days'),('${s2}','${courseA}',now()+interval '30 days');
   INSERT INTO enrollments(user_id,course_id,expires_at,revoked_at) VALUES('${s3}','${courseA}',now()+interval '30 days',now());
   INSERT INTO lesson_watch_stats(user_id,lesson_id,completed_at) VALUES('${s1}','${lesson('a',1)}',now()),('${s1}','${lesson('a',6)}',now()),('${s1}','${lesson('b',1)}',now()),('${s1}','${lesson('b',2)}',now()),('${s1}','${lesson('b',3)}',now()),('${s3}','${lesson('a',1)}',now()),('${s3}','${lesson('a',2)}',now());
   INSERT INTO lesson_watch_stats(user_id,lesson_id,watched_seconds) VALUES('${s2}','${lesson('a',1)}',12);
   INSERT INTO lesson_progress(user_id,lesson_id,position_seconds,completed) VALUES('${s2}','${lesson('a',2)}',60,true);`);
  await as(super1); await db.query('SELECT lms_team_save($1,$2,true,0)',[staff,['progress.view','students.view']]);
  await as(staff);
  let calls=0;
  const summary=await collectProgress([courseA,courseB],async(courseId,offset)=>{ calls++;
   const rows=(await db.query<{student_id:string;completed:number;total:number;total_count:string}>("SELECT * FROM lms_admin_course_progress($1,100,$2,'')",[courseId,offset])).rows;
   return {rows:rows.map(r=>({student_id:r.student_id,completed:r.completed,total:r.total})),total:Number(rows[0]?.total_count??0)}; });
  expect(calls).toBe(2); // one call per course, never per student
  expect(summary.complete).toBe(true);
  expect(summary.students[s1]).toEqual({completed:4,total:8,courses:2}); // draft lesson a6 ignored
  expect(summary.students[s2]).toEqual({completed:0,total:5,courses:1}); // partial watch + legacy flag do not count
  expect(summary.students[s3]).toEqual({completed:2,total:5,courses:1}); // revoked access still reports history
  expect(summary.students[fresh]).toEqual({completed:0,total:5,courses:1});
  expect(progressCell('ready',2,summary.students[s1]).text).toBe('50% · 4 of 8 lessons');
  expect(progressCell('ready',1,summary.students[s2]).text).toBe('0% · 0 of 5 lessons');
  expect(progressCell('ready',1,summary.students[s3]).text).toBe('40% · 2 of 5 lessons');
  // the per-student profile report agrees lesson by lesson
  const detail=(await db.query<{completed_at:string|null}>('SELECT completed_at FROM lms_admin_student_lesson_progress($1,$2)',[courseA,s1])).rows;
  expect([detail.length,detail.filter(r=>r.completed_at).length]).toEqual([5,1]);
  await root();
 });
 it('receipt uploads follow the published payment-instructions switch; own-folder, file-type, read and cleanup rules are unchanged',async()=>{
  const up=async(u:string,name:string,bucket='payment-receipts')=>{await as(u);try{await db.query('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3)',[bucket,name,'{}']);return true;}catch{return false;}finally{await root();}};
  const setting=async(published:boolean,value:string)=>{await root();await db.query("INSERT INTO academy_settings(key,value,published) VALUES('payment_instructions',$1,$2) ON CONFLICT(key) DO UPDATE SET value=$1,published=$2",[value,published]);};
  const mine=async(u:string)=>{await as(u);const n=(await db.query<{n:number}>("SELECT count(*)::int n FROM storage.objects WHERE bucket_id='payment-receipts'")).rows[0]!.n;await root();return n;};
  await root();await db.query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('payment-receipts',$1,'{}')",[`${s2}/old.png`]); // a file stored before the switch was turned off
  await setting(false,'TEST receiving details');
  expect(await up(s2,`${s2}/a.png`)).toBe(false);
  expect(await mine(s2)).toBe(1); // existing file still readable
  await setting(true,'   ');
  expect(await up(s2,`${s2}/a.png`)).toBe(false); // published but blank
  await setting(true,'TEST receiving details');
  expect(await up(s2,`${s2}/a.png`)).toBe(true);
  expect(await up(s2,`${s2}/b.pdf`)).toBe(true);
  expect(await up(s2,`${s3}/a.png`)).toBe(false); // another account's folder
  expect(await up(s2,`${s2}/a.exe`)).toBe(false); // file type
  expect(await up(s2,'courses/a.png','course-covers')).toBe(false); // other storage areas unaffected
  expect(await mine(s3)).toBe(0);
  await setting(false,'TEST receiving details');
  expect(await up(s2,`${s2}/c.png`)).toBe(false);
  await as(s2);await db.query('DELETE FROM storage.objects WHERE name=$1',[`${s2}/b.pdf`]);await root(); // cleanup of an unsubmitted file still works while closed
  expect(await mine(s2)).toBe(2);
 });
});
