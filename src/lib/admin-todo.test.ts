import { describe, it, expect } from 'vitest';
import { todayTasks, friendlyAdminError } from './admin-todo';
const now=Date.parse('2026-11-19T12:00:00Z');const base={orders:[],codes:[],enrollments:[],lessons:[],courses:[]};
describe('admin to do today',()=>{
  it('empty when nothing needs action',()=>expect(todayTasks(base,now)).toEqual([]));
  it('pending payments come first with wait days',()=>{const t=todayTasks({...base,orders:[{status:'pending',created_at:'2026-11-17T12:00:00Z'}],lessons:[{status:'draft',video_status:'ready'}]},now,true);expect(t[0]!.id).toBe('payments');expect(t[0]!.detail).toMatch(/2 days/);});
  it('counts only unused codes expiring within 3 days',()=>{const t=todayTasks({...base,codes:[{expires_at:'2026-11-21T00:00:00Z',redeemed_at:null,revoked_at:null},{expires_at:'2026-11-21T00:00:00Z',redeemed_at:'x',revoked_at:null},{expires_at:'2026-12-30T00:00:00Z',redeemed_at:null,revoked_at:null}]},now,true);expect(t[0]!.title).toBe('1 unused code expire within 3 days');});
  it('MVP: receipt and code tasks are never listed even when such records exist; access and lesson tasks remain',()=>{
    const d={...base,orders:[{status:'pending',created_at:'2026-11-17T12:00:00Z'}],codes:[{expires_at:'2026-11-21T00:00:00Z',redeemed_at:null,revoked_at:null}],enrollments:[{expires_at:'2026-11-22T00:00:00Z',revoked_at:null}],lessons:[{status:'draft',video_status:'ready'}]};
    const t=todayTasks(d,now);expect(t.map(x=>x.id)).toEqual(['access','lessons']);expect(t.map(x=>x.to)).toEqual(['/admin/students','/admin/courses']);
    expect(JSON.stringify(t)).not.toMatch(/receipt|code|payment/i);
    expect(todayTasks({...base,orders:d.orders,codes:d.codes},now)).toEqual([]);
    expect(todayTasks(d,now,true).map(x=>x.id)).toEqual(['payments','codes','access','lessons']);
  });
  it('ignores revoked access ending soon',()=>expect(todayTasks({...base,enrollments:[{expires_at:'2026-11-20T00:00:00Z',revoked_at:'x'}]},now)).toEqual([]));
  it('sign-in errors become plain text',()=>expect(friendlyAdminError(new Error('invalid JWT'))).toMatch(/Sign in again/));
});
