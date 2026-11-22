import { describe,expect,it,vi } from 'vitest';
import { announcementSchema,isUnread,latestAnnouncement,type Announcement } from './announcements';
import { claimAnnouncementLogin,loginEventCandidate } from './announcement-login';
const a:Announcement={id:'11111111-1111-4111-8111-111111111111',title:'Title',content:'Text',severity:'info',status:'published',expires_at:null,published_at:'2026-11-21T10:00:00Z',created_at:'2026-11-21T10:00:00Z',updated_at:'2026-11-21T10:00:00Z'};
describe('announcement rules',()=>{
  it.each(['2026-11-25T23:29:00Z','2026-11-25T23:29:00+00:00','2026-11-26T05:59:00+06:30','2026-11-25T18:29:00-05:00'])('accepts standards-valid expiry %s', expires_at => {
    expect(announcementSchema.parse({...a,expires_at}).expires_at).toBe(expires_at);
  });
  it.each(['2026-02-30T23:29:00+00:00','2026-11-25T25:29:00Z','2026-11-25T23:29:00','11/25/2026','2026-11-25T23:29:00+99:99'])('rejects invalid or timezone-ambiguous expiry %s', expires_at => {
    expect(announcementSchema.safeParse({...a,expires_at}).success).toBe(false);
  });
  it('chooses latest active published announcement and ignores expired/draft/archive',()=>{
    const now=Date.parse('2026-11-21T10:18:00Z');
    expect(latestAnnouncement([a,{...a,id:'new',published_at:'2026-11-21T10:17:00Z'},{...a,id:'draft',status:'draft',published_at:'2026-11-21T10:18:00Z'},{...a,id:'expired',expires_at:'2026-11-21T10:18:00Z'},{...a,id:'archived',status:'archived'}],now)?.id).toBe('new');
  });
  it('read state is not a popup gate and newer revisions are unread',()=>{expect(isUnread({...a,read_at:'2026-11-21T10:01:00Z'})).toBe(false);expect(isUnread({...a,read_at:'2026-11-21T09:59:00Z'})).toBe(true);});
  it('enforces 160 character titles and 5000 character plain-text content',()=>{expect(announcementSchema.safeParse({...a,title:'x'.repeat(161)}).success).toBe(false);expect(announcementSchema.safeParse({...a,content:'x'.repeat(5001)}).success).toBe(false);});
});
describe('explicit login popup rules',()=>{
  const identity={userId:'student',sessionId:'one'};
  it('does not consume a cancelled claim; commits a live popup atomically under the lock',async()=>{
    localStorage.clear();
    Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(_name:string,fn:()=>boolean)=>fn()}});
    const show=vi.fn();
    expect(await claimAnnouncementLogin(identity,show,()=>false)).toBe(false);
    expect(show).not.toHaveBeenCalled();
    expect(await claimAnnouncementLogin(identity,show,()=>true)).toBe(true);
    expect(show).toHaveBeenCalledTimes(1);
    expect(await claimAnnouncementLogin(identity,show,()=>true)).toBe(false);
    expect(show).toHaveBeenCalledTimes(1);
  });
  it.each(['INITIAL_SESSION','TOKEN_REFRESHED','PASSWORD_RECOVERY','SIGNED_OUT','USER_UPDATED'])('does not trigger on %s',event=>{expect(loginEventCandidate(event,identity,true)).toBeNull();});
  it('ignores bootstrap/focus SIGNED_IN without an explicit sign-in attempt',()=>{expect(loginEventCandidate('SIGNED_IN',identity,false)).toBeNull();});
  it('accepts explicit SIGNED_IN including verified registration',()=>{expect(loginEventCandidate('SIGNED_IN',identity,true)).toEqual(identity);});
  it('claims only once across refresh, unchanged session and tabs; a separate session appears again regardless of read state',async()=>{
    localStorage.clear();
    Object.defineProperty(navigator,'locks',{configurable:true,value:{request:vi.fn(async(_name:string,fn:()=>boolean)=>fn())}});
    expect(await claimAnnouncementLogin(identity)).toBe(true);
    expect(await claimAnnouncementLogin(identity)).toBe(false);
    expect(await claimAnnouncementLogin({...identity,sessionId:'two'})).toBe(true);
    expect(await claimAnnouncementLogin({...identity,userId:'another'})).toBe(true);
  });
});