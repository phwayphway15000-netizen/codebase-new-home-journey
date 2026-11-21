// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
const db = new PGlite();
const student='11111111-1111-4111-8111-111111111111', other='22222222-2222-4222-8222-222222222222', admin='33333333-3333-4333-8333-333333333333';
const id='44444444-4444-4444-8444-444444444444';
async function as(user:string, role='authenticated') { await db.exec(`RESET ROLE; SELECT set_config('test.uid','${user}',false); SET ROLE ${role};`); }
async function feed(page=0) { return (await db.query<{ value:{rows:Array<{id:string}>; total:number;unread:number} }>('SELECT lms_announcement_feed($1) AS value',[page])).rows[0]?.value; }
beforeAll(async()=>{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth; CREATE SCHEMA realtime;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TYPE app_role AS ENUM('student','admin'); CREATE TABLE user_roles(user_id uuid,role app_role);
    INSERT INTO user_roles VALUES('${admin}','admin');
    CREATE FUNCTION has_role(_user_id uuid,_role app_role) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT _user_id=auth.uid() AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
    CREATE TABLE realtime.messages(topic text); ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql AS $$ SELECT current_setting('test.topic',true) $$;
    CREATE FUNCTION realtime.send(jsonb,text,text,boolean) RETURNS void LANGUAGE sql AS $$ SELECT $$;
    CREATE PUBLICATION supabase_realtime;
    GRANT USAGE ON SCHEMA public,auth,realtime TO anon,authenticated; GRANT SELECT ON realtime.messages TO anon,authenticated;`);
  await db.exec(readFileSync('database-proposals/announcements.sql','utf8'));
  // Mirror managed default table grants; RLS must still hide populated data.
  await db.exec('GRANT SELECT ON announcements,announcement_receipts TO anon');
},30000);
beforeEach(async()=>{
  await db.exec(`RESET ROLE; TRUNCATE announcement_receipts,announcements;`);
  await as(admin);
  await db.exec(`INSERT INTO announcements(id,title,content,status) VALUES('${id}','Academy update','Plain text message','published');`);
  await as(student);
});
afterAll(()=>db.close());
describe('isolated announcement SQL and RLS',()=>{
  it('old and new authenticated unenrolled accounts receive the same broadcast',async()=>{
    expect((await feed())?.rows.map(a=>a.id)).toEqual([id]); await as(other);
    expect((await feed())?.rows.map(a=>a.id)).toEqual([id]);
  });
  it('students cannot insert/publish broadcasts',async()=>{await expect(db.exec("INSERT INTO announcements(title,content,status) VALUES('Fake','Fake','published')")).rejects.toThrow(/row-level security/);});
  it('students cannot edit broadcasts',async()=>{await db.exec("UPDATE announcements SET title='Fake'"); await as(admin);expect((await db.query<{title:string}>('SELECT title FROM announcements')).rows[0]?.title).toBe('Academy update');});
  it('anonymous callers see no broadcasts or receipts and cannot call feed',async()=>{await as('','anon'); expect((await db.query('SELECT * FROM announcements')).rows).toHaveLength(0);expect((await db.query('SELECT * FROM announcement_receipts')).rows).toHaveLength(0); await expect(feed()).rejects.toThrow(/permission denied/);});
  it('draft, archive and expired rows are hidden from students',async()=>{await as(admin);await db.exec("INSERT INTO announcements(title,content,status) VALUES('Draft','Text','draft'),('Archive','Text','archived')");await db.exec(`RESET ROLE; UPDATE announcements SET expires_at=now()-interval '1 hour',status='archived' WHERE id='${id}';`);await as(student);expect((await feed())?.total).toBe(0);});
  it('published expired content disappears from both feed and direct RLS reads',async()=>{await db.exec(`RESET ROLE; ALTER TABLE announcements DISABLE TRIGGER announcement_timestamps; UPDATE announcements SET expires_at=now()-interval '1 minute' WHERE id='${id}'; ALTER TABLE announcements ENABLE TRIGGER announcement_timestamps;`);await as(student);expect((await feed())?.rows).toHaveLength(0);expect((await db.query('SELECT * FROM announcements')).rows).toHaveLength(0);});
  it('read state survives sessions, without deleting the broadcast',async()=>{await db.exec(`INSERT INTO announcement_receipts(user_id,announcement_id) VALUES('${student}','${id}')`);expect((await feed())?.unread).toBe(0);await as(other);expect((await feed())?.unread).toBe(1);await as(student);expect((await feed())?.unread).toBe(0);expect((await feed())?.total).toBe(1);});
  it('cannot create a receipt for another user',async()=>{await expect(db.exec(`INSERT INTO announcement_receipts(user_id,announcement_id) VALUES('${other}','${id}')`)).rejects.toThrow(/row-level security/);});
  it('cannot read or change another user receipt',async()=>{await as(other);await db.exec(`INSERT INTO announcement_receipts(user_id,announcement_id) VALUES('${other}','${id}')`);await as(student);expect((await db.query('SELECT * FROM announcement_receipts')).rows).toHaveLength(0);await db.exec("UPDATE announcement_receipts SET read_at=now()");expect((await feed())?.unread).toBe(1);});
  it('limits pages to 20 with stable sorting and exact counts',async()=>{await as(admin);await db.exec("INSERT INTO announcements(title,content,status) SELECT 'Notice '||n,'Text','published' FROM generate_series(1,24) n");await as(student);const a=await feed(),b=await feed(1);expect(a?.rows).toHaveLength(20);expect(b?.rows).toHaveLength(5);expect(a?.total).toBe(25);expect(new Set([...(a?.rows??[]),...(b?.rows??[])].map(r=>r.id)).size).toBe(25);await expect(feed(-1)).rejects.toThrow(/Invalid page/);});
  it('enforces title 160 and content 5000 limits at the database boundary',async()=>{await as(admin);await expect(db.query('INSERT INTO announcements(title,content) VALUES($1,$2)',['a'.repeat(161),'text'])).rejects.toThrow();await expect(db.query('INSERT INTO announcements(title,content) VALUES($1,$2)',['Title','a'.repeat(5001)])).rejects.toThrow();});
  it('rejects publishing an expired broadcast',async()=>{await as(admin);await expect(db.exec("INSERT INTO announcements(title,content,status,expires_at) VALUES('Expired','Text','published',now()-interval '1 minute')")).rejects.toThrow(/Expiry/);});
  it('admins can safely unpublish and archive; receipts never grant visibility',async()=>{await db.exec(`INSERT INTO announcement_receipts(user_id,announcement_id) VALUES('${student}','${id}')`);await as(admin);await db.exec(`UPDATE announcements SET status='draft' WHERE id='${id}'`);await as(student);expect((await feed())?.rows).toHaveLength(0);await as(admin);await db.exec(`UPDATE announcements SET status='archived' WHERE id='${id}'`);expect((await db.query('SELECT * FROM announcements')).rows).toHaveLength(1);});
  it('publishes only the central announcement table, never private receipts',async()=>{await db.exec('RESET ROLE');const r=await db.query<{tablename:string}>("SELECT tablename FROM pg_publication_tables WHERE pubname='supabase_realtime'");expect(r.rows.map(x=>x.tablename)).toEqual(['announcements']);});
});