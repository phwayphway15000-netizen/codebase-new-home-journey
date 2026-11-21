// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const user = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const course = '33333333-3333-4333-8333-333333333333';
const moduleId = '44444444-4444-4444-8444-444444444444';
const lesson = '55555555-5555-4555-8555-555555555555';
const db = new PGlite();
type Progress = { user_id: string; lesson_id: string; position_seconds: number; completed: boolean; manual_completed: boolean | null; updated_at: string };
async function choose(value: boolean | null, id: string | null = lesson) {
  return (await db.query<Progress>('SELECT * FROM public.lms_set_lesson_completion($1,$2)', [id, value])).rows[0];
}
async function rows() { return (await db.query<Progress>('SELECT * FROM public.lesson_progress')).rows; }

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE public.courses(id uuid PRIMARY KEY,status text);
    CREATE TABLE public.modules(id uuid PRIMARY KEY,course_id uuid REFERENCES courses);
    CREATE TABLE public.lessons(id uuid PRIMARY KEY,module_id uuid REFERENCES modules,status text,video_status text,duration_seconds integer);
    CREATE TABLE public.enrollments(user_id uuid,course_id uuid REFERENCES courses,revoked_at timestamptz,starts_at timestamptz,expires_at timestamptz,UNIQUE(user_id,course_id));
    CREATE TABLE public.lesson_progress(user_id uuid,lesson_id uuid REFERENCES lessons,position_seconds integer NOT NULL DEFAULT 0 CHECK(position_seconds>=0),completed boolean NOT NULL DEFAULT false,updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,lesson_id));
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;
    GRANT ALL ON public.lesson_progress TO anon,authenticated;
    ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
    CREATE POLICY progress_read ON public.lesson_progress FOR SELECT TO authenticated USING(user_id=auth.uid());`);
  const files = readdirSync('drizzle/migrations');
  const manual = files.find(f => f.endsWith('_manual_lesson_completion.sql'));
  const legacy = files.find(f => f.endsWith('_device_free_playback_v2.sql'));
  if (!manual || !legacy) throw new Error('Expected applied completion and existing position-save migrations');
  await db.exec(readFileSync(`drizzle/migrations/${manual}`, 'utf8'));
  const legacySql = readFileSync(`drizzle/migrations/${legacy}`, 'utf8');
  await db.exec(legacySql.slice(legacySql.indexOf('CREATE OR REPLACE FUNCTION public.lms_save_progress_v2'), legacySql.indexOf('COMMENT ON FUNCTION')));
}, 30_000);
beforeEach(async () => {
  await db.exec(`RESET ROLE; TRUNCATE lesson_progress,enrollments,lessons,modules,courses CASCADE;
    INSERT INTO courses VALUES('${course}','published');
    INSERT INTO modules VALUES('${moduleId}','${course}');
    INSERT INTO lessons VALUES('${lesson}','${moduleId}','published','ready',100);
    INSERT INTO enrollments VALUES('${user}','${course}',NULL,now()-interval '1 day',now()+interval '1 day');
    SELECT set_config('test.uid','${user}',false);`);
});
afterAll(async () => { await db.close(); });

describe('actual completion SQL in isolated PostgreSQL (no Cloud writes)', () => {
  it('marks complete at position zero, independent of 90% watched', async () => {
    expect(await choose(true)).toMatchObject({ lesson_id: lesson, completed: true, position_seconds: 0 });
    expect(await rows()).toHaveLength(1);
  });
  it('marks incomplete and preserves saved position', async () => {
    await db.query('INSERT INTO lesson_progress(user_id,lesson_id,position_seconds,completed) VALUES($1,$2,76,true)', [user, lesson]);
    expect(await choose(false)).toMatchObject({ completed: false, position_seconds: 76 });
    expect((await rows())[0]?.manual_completed).toBe(false);
  });
  it('repeated identical requests do not change timestamp or create rows', async () => {
    const first = await choose(true);
    const again = await choose(true);
    expect(again?.updated_at).toEqual(first?.updated_at);
    expect(await rows()).toHaveLength(1);
  });
  it('existing position RPC cannot override manual incomplete', async () => {
    await choose(false);
    await db.query('SELECT lms_save_progress_v2($1,100,true)', [lesson]);
    expect((await rows())[0]).toMatchObject({ completed: false, manual_completed: false, position_seconds: 100 });
  });
  it('existing position RPC retains automatic completion for untouched NULL rows', async () => {
    await db.query('SELECT lms_save_progress_v2($1,90,true)', [lesson]);
    expect((await rows())[0]).toMatchObject({ completed: true, manual_completed: null, position_seconds: 90 });
  });
  it('manual complete is preserved when an older position save reports incomplete', async () => {
    await choose(true);
    await db.query('SELECT lms_save_progress_v2($1,20,false)', [lesson]);
    expect((await rows())[0]).toMatchObject({ completed: true, position_seconds: 20 });
  });
  it('Phase 2 positions never auto-complete an untouched lesson, even at the end', async () => {
    await db.query('SELECT lms_save_progress_v2($1,100,false)', [lesson]);
    expect((await rows())[0]).toMatchObject({ completed: false, manual_completed: null, position_seconds: 100 });
  });
  it.each([true, false])('Phase 2 position saves preserve manual %s through multiple events', async value => {
    await choose(value);
    for (const position of [10, 90, 100]) await db.query('SELECT lms_save_progress_v2($1,$2,false)', [lesson, position]);
    expect((await rows())[0]).toMatchObject({ completed: value, manual_completed: value, position_seconds: 100 });
  });
  it.each([
    ['revoked', 'revoked_at=now()'],
    ['expired', "expires_at=now()-interval '1 second'"],
    ['future enrollment', "starts_at=now()+interval '1 day'"],
  ])('Phase 2 position RPC refuses %s without changing existing progress', async (_label, update) => {
    await choose(false);
    await db.exec(`UPDATE enrollments SET ${update}`);
    await expect(db.query('SELECT lms_save_progress_v2($1,20,false)', [lesson])).rejects.toThrow('Active course access required');
    expect((await rows())[0]).toMatchObject({ position_seconds: 0, completed: false, manual_completed: false });
  });
  it('Phase 2 position RPC refuses unrelated callers and signed-out identity', async () => {
    await choose(true);
    await db.query("SELECT set_config('test.uid',$1,false)", [other]);
    await expect(db.query('SELECT lms_save_progress_v2($1,20,false)', [lesson])).rejects.toThrow('Active course access required');
    await db.query("SELECT set_config('test.uid','',false)");
    await expect(db.query('SELECT lms_save_progress_v2($1,20,false)', [lesson])).rejects.toThrow('Sign in again');
    expect((await rows())[0]).toMatchObject({ user_id: user, position_seconds: 0, completed: true });
  });
  it('denies signed-out identity without inserting progress', async () => {
    await db.query("SELECT set_config('test.uid','',false)");
    await expect(choose(true)).rejects.toThrow('Sign in again');
    expect(await rows()).toEqual([]);
  });
  it('denies unrelated users and preserves another student’s completion', async () => {
    await choose(true);
    await db.query("SELECT set_config('test.uid',$1,false)", [other]);
    await expect(choose(false)).rejects.toThrow('Active course access required');
    expect((await rows())[0]).toMatchObject({ user_id: user, completed: true });
  });
  it.each([
    ['revoked', 'revoked_at=now()'],
    ['expired', "expires_at=now()-interval '1 second'"],
    ['not started', "starts_at=now()+interval '1 day'"],
  ])('denies %s access without changing prior completion', async (_label, update) => {
    await choose(true);
    await db.exec(`UPDATE enrollments SET ${update}`);
    await expect(choose(false)).rejects.toThrow('Active course access required');
    expect((await rows())[0]?.completed).toBe(true);
  });
  it.each([
    ['draft course', "UPDATE courses SET status='draft'"],
    ['draft lesson', "UPDATE lessons SET status='draft'"],
    ['processing lesson', "UPDATE lessons SET video_status='processing'"],
  ])('denies %s', async (_label, update) => {
    await db.exec(update);
    await expect(choose(true)).rejects.toThrow('Active course access required');
    expect(await rows()).toEqual([]);
  });
  it('rejects NULL requests rather than clearing a choice', async () => {
    await expect(choose(null)).rejects.toThrow('Invalid completion request');
    await expect(choose(true, null)).rejects.toThrow('Invalid completion request');
    expect(await rows()).toEqual([]);
  });
  it('allows authenticated RPC execution but denies direct table writes and unrelated reads', async () => {
    await db.exec('SET ROLE authenticated');
    await choose(true);
    await db.query('UPDATE lesson_progress SET completed=false');
    expect((await rows())[0]?.completed).toBe(true);
    await expect(db.query('INSERT INTO lesson_progress(user_id,lesson_id) VALUES($1,$2)', [other, lesson])).rejects.toThrow('row-level security');
    await db.query("SELECT set_config('test.uid',$1,false)", [other]);
    expect(await rows()).toEqual([]);
  });
  it('denies anonymous RPC execution', async () => {
    await db.exec('SET ROLE anon');
    await expect(choose(true)).rejects.toThrow('permission denied');
  });
});