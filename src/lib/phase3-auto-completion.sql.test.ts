// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const user = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const admin = '66666666-6666-4666-8666-666666666666';
const course = '33333333-3333-4333-8333-333333333333';
const mod = '44444444-4444-4444-8444-444444444444';
const lesson = '55555555-5555-4555-8555-555555555555';
const lesson2 = '77777777-7777-4777-8777-777777777777';
const db = new PGlite();
type Res = { watched_seconds: number; duration_seconds: number; completed: boolean; accepted: boolean };
const as = (id: string | null) => db.exec(`RESET ROLE; SELECT set_config('test.uid','${id ?? ''}',false); SET ROLE authenticated;`);
async function age(seconds: number, id = lesson) { await db.exec(`RESET ROLE; UPDATE lesson_watch_stats SET last_report_at = last_report_at - interval '${seconds} seconds' WHERE lesson_id='${id}'; SET ROLE authenticated;`); }
async function seg(from: number, to: number, ended = false, id = lesson) {
  return (await db.query<Res>('SELECT * FROM lms_record_watch_segment($1,$2,$3,$4)', [id, from, to, ended])).rows[0]!;
}
// Real-time forward playback in 10s steps; elapsed time is simulated server-side.
async function watch(from: number, to: number, ended = false) {
  await seg(from, from); let r: Res | undefined;
  for (let t = from; t < to; t += 10) { const end = Math.min(t + 10, to); await age(end - t); r = await seg(t, end, ended && end === to); }
  return r!;
}

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TYPE app_role AS ENUM ('student','admin');
    CREATE TABLE profiles(id uuid PRIMARY KEY, email text NOT NULL, display_name text NOT NULL DEFAULT '');
    CREATE TABLE user_roles(user_id uuid, role app_role);
    CREATE FUNCTION has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
    CREATE TABLE courses(id uuid PRIMARY KEY,status text);
    CREATE TABLE modules(id uuid PRIMARY KEY,course_id uuid REFERENCES courses,position int DEFAULT 0);
    CREATE TABLE lessons(id uuid PRIMARY KEY,module_id uuid REFERENCES modules,title text DEFAULT 'L',position int DEFAULT 0,status text,video_status text,duration_seconds integer);
    CREATE TABLE enrollments(user_id uuid,course_id uuid REFERENCES courses,revoked_at timestamptz,starts_at timestamptz,expires_at timestamptz);
    CREATE TABLE lesson_progress(user_id uuid,lesson_id uuid,position_seconds int DEFAULT 0,completed boolean DEFAULT false,manual_completed boolean,updated_at timestamptz DEFAULT now());
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;`);
  await db.exec(readFileSync('database-proposals/phase3-auto-completion.sql', 'utf8'));
}, 30_000);
beforeEach(async () => {
  await db.exec(`RESET ROLE; TRUNCATE lesson_watch_stats,lesson_progress,enrollments,lessons,modules,courses,profiles,user_roles CASCADE;
    INSERT INTO profiles VALUES('${user}','a@x.test','A'),('${other}','b@x.test','B'),('${admin}','admin@x.test','Admin');
    INSERT INTO user_roles VALUES('${admin}','admin');
    INSERT INTO courses VALUES('${course}','published'); INSERT INTO modules VALUES('${mod}','${course}',0);
    INSERT INTO lessons VALUES('${lesson}','${mod}','One',0,'published','ready',100),('${lesson2}','${mod}','Two',1,'published','ready',100);
    INSERT INTO lesson_progress(user_id,lesson_id,position_seconds,completed,manual_completed) VALUES('${other}','${lesson}',50,true,true);
    INSERT INTO enrollments VALUES('${user}','${course}',NULL,now()-interval '1 day',now()+interval '1 day'),('${other}','${course}',NULL,now()-interval '1 day',now()+interval '1 day');`);
  await as(user);
});
afterAll(async () => { await db.close(); });

describe('Phase 3 staged auto-completion SQL (isolated PostgreSQL, no Cloud writes)', () => {
  it('completes at 90% unique watched with ended at the end', async () => {
    await watch(0, 80); await seg(90, 90); await age(10);
    expect(await seg(90, 100, true)).toMatchObject({ watched_seconds: 90, completed: true });
  });
  it('89 of 100 seconds watched plus ended is not completed', async () => {
    await watch(0, 79); await seg(89, 89); await age(11);
    expect(await seg(89, 99, true)).toMatchObject({ watched_seconds: 89, completed: false });
  });
  it('90% watched without ended is not completed', async () => {
    expect(await watch(0, 95)).toMatchObject({ watched_seconds: 95, completed: false });
  });
  it('seek to the end and ended alone never completes', async () => {
    await seg(0, 0); await age(1); await seg(98, 98);
    expect(await seg(98, 100, true)).toMatchObject({ accepted: false, completed: false, watched_seconds: 0 });
  });
  it('rapid bursts without real elapsed time are rejected', async () => {
    await seg(0, 0);
    expect(await seg(0, 10)).toMatchObject({ accepted: false, watched_seconds: 0 });
  });
  it('replaying the same segment does not double count', async () => {
    await watch(0, 30); await watch(0, 30);
    expect((await watch(0, 30)).watched_seconds).toBe(30);
  });
  it('rejects oversized or backward segments', async () => {
    await expect(seg(0, 30)).rejects.toThrow(/Invalid/);
    await expect(seg(20, 10)).rejects.toThrow(/Invalid/);
  });
  it('completion is sticky and per lesson', async () => {
    await watch(0, 100, true); await watch(0, 10);
    const rows = (await db.query<{ lesson_id: string; completed_at: string | null }>('SELECT lesson_id,completed_at FROM lesson_watch_stats')).rows;
    expect(rows).toHaveLength(1); expect(rows[0]?.completed_at).not.toBeNull();
    expect((await seg(0, 0, false, lesson2)).completed).toBe(false);
  });
  it('requires sign-in and active enrollment; revocation blocks further reports', async () => {
    await as(null); await expect(seg(0, 0)).rejects.toThrow(/Sign in/);
    await as(user); await seg(0, 0);
    await db.exec(`RESET ROLE; UPDATE enrollments SET revoked_at=now() WHERE user_id='${user}'; SET ROLE authenticated;`);
    await expect(seg(0, 10)).rejects.toThrow(/Active course access/);
  });
  it('unpublished or not-ready lessons are refused', async () => {
    await db.exec(`RESET ROLE; UPDATE lessons SET video_status='processing' WHERE id='${lesson}'; SET ROLE authenticated;`);
    await expect(seg(0, 0)).rejects.toThrow(/Active course access/);
  });
  it('students read only their own stats and cannot write directly', async () => {
    await watch(0, 10); await as(other); await watch(0, 10);
    expect((await db.query('SELECT * FROM lesson_watch_stats')).rows).toHaveLength(1);
    await expect(db.query(`UPDATE lesson_watch_stats SET completed_at=now()`)).rejects.toThrow();
  });
  it('legacy manual completion is preserved but not counted as auto-completed', async () => {
    await as(admin);
    const r = (await db.query<{ email: string; completed: number; total: number }>('SELECT * FROM lms_admin_course_progress($1,25,0,NULL)', [course])).rows;
    expect(r.find(x => x.email === 'b@x.test')).toMatchObject({ completed: 0, total: 2 });
    await db.exec('RESET ROLE');
    expect((await db.query('SELECT manual_completed FROM lesson_progress')).rows[0]).toMatchObject({ manual_completed: true });
  });
  it('admin report: counts, pagination, search and drilldown', async () => {
    await watch(0, 100, true); await as(admin);
    const page = (await db.query<{ email: string; completed: number; total_count: number }>('SELECT * FROM lms_admin_course_progress($1,1,0,NULL)', [course])).rows;
    expect(page).toHaveLength(1); expect(Number(page[0]?.total_count)).toBe(2); expect(page[0]).toMatchObject({ email: 'a@x.test', completed: 1 });
    expect((await db.query('SELECT * FROM lms_admin_course_progress($1,25,1,NULL)', [course])).rows).toHaveLength(1);
    expect((await db.query('SELECT * FROM lms_admin_course_progress($1,25,0,$2)', [course, 'b@x'])).rows).toHaveLength(1);
    const drill = (await db.query<{ title: string; watched_seconds: number; completed_at: string | null }>('SELECT * FROM lms_admin_student_lesson_progress($1,$2)', [course, user])).rows;
    expect(drill.map(d => d.title)).toEqual(['One', 'Two']); expect(drill[0]?.completed_at).not.toBeNull();
    await expect(db.query('SELECT * FROM lms_admin_course_progress($1,500,0,NULL)', [course])).rejects.toThrow(/Invalid page/);
  });
  it('non-admins cannot read admin reports', async () => {
    await expect(db.query('SELECT * FROM lms_admin_course_progress($1,25,0,NULL)', [course])).rejects.toThrow(/Admin access/);
    await expect(db.query('SELECT * FROM lms_admin_student_lesson_progress($1,$2)', [course, other])).rejects.toThrow(/Admin access/);
  });
});
