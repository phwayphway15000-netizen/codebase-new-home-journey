import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = 'drizzle/migrations';
const sql = readFileSync(`${dir}/${readdirSync(dir).find(f => f.includes('device_free_playback_v2'))}`, 'utf8');
const playback = sql.slice(0, sql.indexOf('lms_save_progress_v2'));

describe('device-free playback rules', () => {
  it('requires sign-in, active unrevoked unexpired enrollment, published course and ready published lesson', () => {
    for (const rule of ['auth.uid() IS NULL', "l.status='published'", "l.video_status='ready'", "c.status='published'", 'e.expires_at>now()', 'e.revoked_at IS NULL', 'e.starts_at<=now()']) expect(playback).toContain(rule);
  });
  it('still requires a fresh automated video security check', () => {
    expect(playback).toContain("method='automated'");
    expect(playback).toContain("interval '6 hours'");
  });
  it('no longer checks registered devices', () => {
    expect(sql).not.toContain('registered_devices');
  });
  it('is not callable signed-out', () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.lms_lesson_playback_mapping_v2\(uuid\) FROM PUBLIC, anon/);
  });
  it('only marks a lesson complete after 90% watched', () => {
    expect(sql).toContain('p_position>=l.duration_seconds*0.9');
  });
});
