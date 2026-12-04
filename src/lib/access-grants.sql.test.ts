// @vitest-environment node
// TEST ONLY: in-memory PostgreSQL. No real users, grants, payments or Cloud writes.
import { PGlite } from '@electric-sql/pglite';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const db = new PGlite();
const super1='8dffb780-59db-4e90-b521-0412200d5b46',super2='2cf882bb-1c9c-4ea2-9e5f-36a8017380fc',staff='1c38c344-01c3-41fd-9a6b-ec936f631cb5',other='e672b652-4b55-4e64-9385-b1e673b18cc1';
const verified='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',late='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',stranger='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const course='11111111-1111-4111-8111-111111111111',course60='22222222-2222-4222-8222-222222222222',draft='33333333-3333-4333-8333-333333333333',nodays='55555555-5555-4555-8555-555555555555';
const applied=readdirSync('drizzle/migrations').find(f=>/grant_access_by_email\.sql$/.test(f));
// The applied migration must stay byte-identical to the reviewed proposal.
const sql=readFileSync('database-proposals/grant-access-by-email.sql','utf8');
const as=async(id:string)=>db.exec(`RESET ROLE;SELECT set_config('test.uid','${id}',false);SET ROLE authenticated;`);
const root=()=>db.exec('RESET ROLE');
type Out={outcome:string;grantId?:string;email?:string;active?:boolean;accountExists?:boolean;days?:number};
const grant=async(email:string,c=course,type='paid',note='Viber KPay 30000',phone:string|null=null)=>(await db.query<{r:Out}>('SELECT lms_grant_access_by_email($1,$2,$3,$4,$5) r',[email,c,type,note,phone])).rows[0]!.r;
const activate=async()=>(await db.query<{n:number}>('SELECT lms_activate_pending_grants() n')).rows[0]!.n;
const enr=async(u:string,c=course)=>{await root();return (await db.query<{id:string;days:number;expires_at:string;revoked_at:string|null;source_code:string|null}>("SELECT id,round(extract(epoch from expires_at-starts_at)/86400)::int days,expires_at::text,revoked_at::text,source_code FROM enrollments WHERE user_id=$1 AND course_id=$2",[u,c])).rows;};
async function permit(permission:string|null){await as(super1);const v=(await db.query<{version:number}>('SELECT version FROM team_staff WHERE user_id=$1',[staff])).rows[0]?.version??0;await db.query('SELECT lms_team_save($1,$2,true,$3)',[staff,permission?[permission]:[],v]);}
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE SCHEMA storage;CREATE SCHEMA realtime;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb DEFAULT '{}');CREATE TABLE auth.sessions(id uuid,user_id uuid);CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean,file_size_limit bigint);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array($1,'/')$$;CREATE FUNCTION storage.extension(text) RETURNS text LANGUAGE sql AS $$SELECT split_part($1,'.',2)$$;GRANT USAGE ON SCHEMA public,auth,storage TO authenticated,anon;GRANT ALL ON storage.objects TO authenticated;CREATE PUBLICATION supabase_realtime;`);
 for(const f of readdirSync('drizzle/migrations').filter(f=>f.endsWith('.sql')&&f<'0021').sort()) await db.exec(readFileSync('drizzle/migrations/'+f,'utf8'));
 await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('${super1}','thawzinaung107@gmail.com',now()),('${super2}','collin@myanants.com',now()),('${staff}','staff@example.test',now()),('${other}','other@example.test',now()),('${verified}','Verified@Example.test',now()),('${late}','late@example.test',NULL),('${stranger}','stranger@example.test',now()); INSERT INTO team_super_admins VALUES('${super1}'),('${super2}'); INSERT INTO team_access_config VALUES(true,false);`);
 await db.exec('GRANT SELECT ON public.redeem_codes TO anon, authenticated');
 await db.exec(readFileSync('drizzle/migrations/0021_team_access_cutover_disabled.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0022_team_progress_scope_hardening.sql','utf8'));
 await db.exec('UPDATE team_access_config SET enabled=true;');
 await db.exec(`INSERT INTO courses(id,slug,title,status,access_days) VALUES('${course}','t30','TEST 30','published',30),('${course60}','t60','TEST 60','published',60),('${draft}','tdraft','TEST draft','draft',30),('${nodays}','tnodays','TEST no days','published',NULL);`);
 await db.exec(sql);
 // mirror the platform default privileges found live, then the applied least-privilege follow-up
 await db.exec('GRANT ALL ON public.access_grants TO anon, authenticated');
 await db.exec(readFileSync('drizzle/migrations/0024_access_grants_least_privilege.sql','utf8'));
},60000);
afterAll(()=>db.close());

describe('grant access by email: isolated PostgreSQL TEST, not real E2E',()=>{
 it('applied migration, when present, is byte-identical to the reviewed proposal',()=>{
  if(applied&&existsSync('drizzle/migrations/'+applied)) expect(readFileSync('drizzle/migrations/'+applied,'utf8').trim()).toBe(sql.trim());
 });
 it('students, zero-grant staff and other permissions cannot grant, edit, cancel or read',async()=>{
  for(const [who,perm] of [[stranger,null],[staff,null],[staff,'students.view'],[staff,'payments.review']] as const){
   if(who===staff) await permit(perm);
   await as(who);
   await expect(grant('x@example.test')).rejects.toThrow(/Permission denied/);
   await expect(db.query("SELECT lms_update_pending_grant(gen_random_uuid(),'x@example.test','free','',NULL)")).rejects.toThrow(/Permission denied/);
   await expect(db.query('SELECT lms_cancel_pending_grant(gen_random_uuid())')).rejects.toThrow(/Permission denied/);
   await expect(db.query("INSERT INTO access_grants(email,course_id,grant_type,granted_by) VALUES('x@example.test',$1,'free',$2)",[course,who])).rejects.toThrow(/permission denied/);
  }
  await db.exec('RESET ROLE;SET ROLE anon;');
  await expect(db.query('SELECT * FROM access_grants')).rejects.toThrow(/permission denied/);
  await expect(db.query('SELECT lms_activate_pending_grants()')).rejects.toThrow(/permission denied/);
  await expect(db.query("SELECT lms_grant_access_by_email('x@example.test',$1,'free','',NULL)",[course])).rejects.toThrow(/permission denied/);
  await as(stranger);
  await expect(db.query("SELECT lms_grant_check_input('x@example.test','free','',NULL)")).rejects.toThrow(/permission denied/);
  await root();expect((await db.query('SELECT 1 FROM access_grants')).rows).toEqual([]);expect((await db.query('SELECT 1 FROM enrollments')).rows).toEqual([]);
 });
 it('validates email, type, paid note and phone before writing anything',async()=>{
  await permit('enrollments.manage');await as(staff);
  await expect(grant('not-an-email')).rejects.toThrow(/Invalid email/);
  await expect(grant('a@example.test',course,'gift','x')).rejects.toThrow(/Invalid grant type/);
  await expect(grant('a@example.test',course,'paid','   ')).rejects.toThrow(/Payment note required/);
  await expect(grant('a@example.test',course,'free','',"0912'; --")).rejects.toThrow(/Invalid phone/);
  expect((await grant('a@example.test',draft,'free','')).outcome).toBe('course_unavailable');
  expect((await grant('a@example.test',nodays,'free','')).outcome).toBe('course_unavailable');
  await root();expect((await db.query('SELECT 1 FROM access_grants')).rows).toEqual([]);
 });
 it('verified account is granted immediately for the course duration, with server-recorded actor and audit',async()=>{
  await as(staff);
  const r=await grant('  VERIFIED@example.TEST ',course,'paid','  Viber KPay 30000 ','+95 9 123 456');
  expect(r).toMatchObject({outcome:'granted',email:'verified@example.test',days:30});
  const e=await enr(verified);expect(e).toHaveLength(1);expect(e[0]).toMatchObject({days:30,revoked_at:null,source_code:null});
  const g=(await db.query<Record<string,unknown>>('SELECT * FROM access_grants WHERE id=$1',[r.grantId])).rows[0]!;
  expect(g).toMatchObject({email:'verified@example.test',status:'activated',granted_by:staff,user_id:verified,enrollment_id:e[0]!.id,grant_type:'paid',payment_note:'Viber KPay 30000',phone:'+95 9 123 456'});
  expect((await db.query('SELECT 1 FROM audit_events WHERE actor_id=$1 AND action=$2 AND entity_id=$3',[staff,'access.granted',r.grantId])).rows).toHaveLength(1);
 });
 it('duplicate grant returns a conflict and leaves active, expired and revoked access untouched',async()=>{
  await as(staff);const before=await enr(verified);
  await as(staff);expect(await grant('verified@example.test')).toMatchObject({outcome:'conflict',active:true});
  expect(await enr(verified)).toEqual(before);
  await db.exec(`UPDATE enrollments SET expires_at=now()-interval '1 day' WHERE user_id='${verified}'`);const expired=await enr(verified);
  await as(staff);expect(await grant('verified@example.test',course,'free','')).toMatchObject({outcome:'conflict',active:false});
  expect(await enr(verified)).toEqual(expired);
  await as(staff);await db.query("SELECT lms_manage_access($1,now()+interval '10 days',true)",[before[0]!.id]);const revoked=await enr(verified);
  await as(staff);expect(await grant('verified@example.test')).toMatchObject({outcome:'conflict',active:false,revoked:true});
  expect(await enr(verified)).toEqual(revoked);
  // explicit extension path still works and is the only way to restore access
  await as(staff);await db.query("SELECT lms_manage_access($1,now()+interval '10 days',false)",[before[0]!.id]);
  expect((await enr(verified))[0]!.revoked_at).toBeNull();
  await root();expect((await db.query("SELECT 1 FROM access_grants WHERE email='verified@example.test'")).rows).toHaveLength(1);
 });
 it('unverified or unknown email only creates one pending grant and no access',async()=>{
  await as(staff);
  const r=await grant('Late@Example.test',course60,'free','');expect(r).toMatchObject({outcome:'pending',email:'late@example.test',days:60});
  expect((await grant('late@example.test',course60)).outcome).toBe('pending_exists');
  expect(await enr(late,course60)).toEqual([]);
  // the unverified account itself, and a different verified account, cannot claim it
  await as(late);expect(await activate()).toBe(0);
  await as(stranger);expect(await activate()).toBe(0);
  expect((await db.query('SELECT * FROM access_grants')).rows).toEqual([]);
  expect(await enr(late,course60)).toEqual([]);expect(await enr(stranger,course60)).toEqual([]);
 });
 it('activates exactly once on first verified entry, starting the duration then; retries never reset expiry',async()=>{
  await root();await db.exec(`UPDATE access_grants SET created_at=now()-interval '20 days' WHERE email='late@example.test';UPDATE auth.users SET email_confirmed_at=now() WHERE id='${late}'`);
  await as(late);expect(await activate()).toBe(1);
  const first=await enr(late,course60);expect(first).toHaveLength(1);expect(first[0]!.days).toBe(60);
  expect((await db.query("SELECT round(extract(epoch from now()-starts_at)) s FROM enrollments WHERE user_id=$1",[late])).rows[0]).toEqual({s:'0'});
  await as(late);expect(await activate()).toBe(0);expect(await activate()).toBe(0);
  expect(await enr(late,course60)).toEqual(first);
  await root();expect((await db.query("SELECT status,user_id,enrollment_id FROM access_grants WHERE email='late@example.test'")).rows).toEqual([{status:'activated',user_id:late,enrollment_id:first[0]!.id}]);
  expect((await db.query("SELECT 1 FROM audit_events WHERE actor_id=$1 AND action='access.grant_activated'",[late])).rows).toHaveLength(1);
  // revoked or expired access is not revived by a later entry
  await as(staff);await db.query("SELECT lms_manage_access($1,now()+interval '1 day',true)",[first[0]!.id]);
  await as(late);expect(await activate()).toBe(0);expect((await enr(late,course60))[0]!.revoked_at).not.toBeNull();
 });
 it('wrong email can be corrected or cancelled only while pending; the mistaken address gets nothing',async()=>{
  await as(staff);const r=await grant('strangr@example.test',course60,'paid','Page KPay 50000');expect(r.outcome).toBe('pending');
  const upd=async(email:string,type='paid',note='Page KPay 50000')=>(await db.query<{r:Out}>('SELECT lms_update_pending_grant($1,$2,$3,$4,NULL) r',[r.grantId,email,type,note])).rows[0]!.r;
  await expect(upd('stranger@example.test','paid','')).rejects.toThrow(/Payment note required/);
  expect(await upd(' Stranger@example.test ')).toMatchObject({outcome:'updated',email:'stranger@example.test',accountExists:true});
  // still pending: no access until that verified person enters the LMS
  expect(await enr(stranger,course60)).toEqual([]);
  await as(stranger);expect(await activate()).toBe(1);expect(await enr(stranger,course60)).toHaveLength(1);
  await as(staff);expect((await upd('else@example.test')).outcome).toBe('not_pending');
  expect((await db.query<{r:Out}>('SELECT lms_cancel_pending_grant($1) r',[r.grantId])).rows[0]!.r.outcome).toBe('not_pending');
  const c=await grant('typo@example.test',course,'free','');
  expect((await db.query<{r:Out}>('SELECT lms_cancel_pending_grant($1) r',[c.grantId])).rows[0]!.r.outcome).toBe('cancelled');
  await root();await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('dddddddd-dddd-4ddd-8ddd-dddddddddddd','typo@example.test',now())`);
  await as('dddddddd-dddd-4ddd-8ddd-dddddddddddd');expect(await activate()).toBe(0);
  expect(await enr('dddddddd-dddd-4ddd-8ddd-dddddddddddd')).toEqual([]);
  // a cancelled grant can be re-issued; correcting onto an account that already has the course is refused
  await as(staff);const again=await grant('nobody@example.test',course,'free','');
  expect((await db.query<{r:Out}>("SELECT lms_update_pending_grant($1,'verified@example.test','free','',NULL) r",[again.grantId])).rows[0]!.r.outcome).toBe('conflict');
  expect((await db.query<{email:string}>('SELECT email FROM access_grants WHERE id=$1',[again.grantId])).rows[0]!.email).toBe('nobody@example.test');
 });
 it('pending grant never overrides access obtained another way, and waits while the course is unavailable',async()=>{
  await as(staff);const r=await grant('future@example.test',course,'free','');const w=await grant('future@example.test',course60,'free','');
  await root();await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','future@example.test',now());INSERT INTO enrollments(user_id,course_id,expires_at) VALUES('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','${course}',now()+interval '3 days');UPDATE courses SET status='draft' WHERE id='${course60}'`);
  const before=await enr('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
  await as('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');expect(await activate()).toBe(0);
  expect(await enr('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')).toEqual(before);
  expect((await db.query<{status:string}>('SELECT status FROM access_grants WHERE id=$1',[r.grantId])).rows[0]!.status).toBe('conflict');
  expect((await db.query<{status:string}>('SELECT status FROM access_grants WHERE id=$1',[w.grantId])).rows[0]!.status).toBe('pending');
  await db.exec(`UPDATE courses SET status='published' WHERE id='${course60}'`);
  await as('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');expect(await activate()).toBe(1);expect(await activate()).toBe(0);
  expect(await enr('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',course60)).toHaveLength(1);
 });
 it('pinned Super Admin can grant; staff reads follow enrollments.manage; students see no grant rows',async()=>{
  await as(super2);expect((await grant('owner-granted@example.test',course,'free','')).outcome).toBe('pending');
  expect((await db.query('SELECT 1 FROM access_grants')).rows.length).toBeGreaterThan(3);
  await as(staff);expect((await db.query('SELECT 1 FROM access_grants')).rows.length).toBeGreaterThan(3);
  await permit('students.view');await as(staff);expect((await db.query('SELECT 1 FROM access_grants')).rows).toEqual([]);
  for(const u of [verified,late,stranger]){await as(u);expect((await db.query('SELECT 1 FROM access_grants')).rows).toEqual([]);}
  await root();
  expect((await db.query("SELECT 1 FROM enrollments e JOIN (SELECT user_id,course_id FROM enrollments GROUP BY 1,2 HAVING count(*)>1) d USING(user_id,course_id)")).rows).toEqual([]);
 });
});
