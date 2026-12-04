import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:(fn:unknown)=>fn};return b;}}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
import { courseAction, courseAccessQuery, resolveCourseAccess } from './course-access';
import { getMyCourseAccess } from './course-access.functions';

const now=Date.parse('2026-12-04T05:00:00Z');
const future='2027-01-03T04:49:06Z',past='2026-11-01T00:00:00Z';
describe('course access state',()=>{
  it('active only while not revoked and not yet expired',()=>{
    expect(resolveCourseAccess({expires_at:future,revoked_at:null},now)).toEqual({state:'active',expiresAt:future});
    expect(resolveCourseAccess({expires_at:past,revoked_at:null},now)).toEqual({state:'expired',expiresAt:past});
    expect(resolveCourseAccess({expires_at:'2026-12-04T05:00:00Z',revoked_at:null},now).state).toBe('expired');
    expect(resolveCourseAccess({expires_at:future,revoked_at:'2026-12-01T00:00:00Z'},now)).toEqual({state:'revoked',expiresAt:null});
    expect(resolveCourseAccess(null,now)).toEqual({state:'none',expiresAt:null});
  });
});
describe('course page action',()=>{
  const base={signedIn:true,ready:true,failed:false};
  it('active student continues learning instead of paying',()=>{
    expect(courseAction({...base,access:{state:'active',expiresAt:future}})).toEqual({kind:'learn',expiresAt:future});
    expect(courseAction({...base,ready:false,access:{state:'active',expiresAt:future}}).kind).toBe('learn');
  });
  it('signed-in student without access keeps the normal purchase path',()=>{
    expect(courseAction({...base,access:{state:'none',expiresAt:null}})).toEqual({kind:'purchase',signedIn:true,ready:true,note:'none',endedAt:null});
  });
  it('expired and revoked students keep the purchase path with a plain notice',()=>{
    expect(courseAction({...base,access:{state:'expired',expiresAt:past}})).toEqual({kind:'purchase',signedIn:true,ready:true,note:'ended',endedAt:past});
    expect(courseAction({...base,access:{state:'revoked',expiresAt:null}})).toEqual({kind:'purchase',signedIn:true,ready:true,note:'inactive',endedAt:null});
  });
  it('never offers payment or learning before the server has answered',()=>{
    expect(courseAction({...base,access:undefined})).toEqual({kind:'checking'});
  });
  it('a failed check falls back to purchase and never to learning',()=>{
    expect(courseAction({...base,failed:true,access:{state:'active',expiresAt:future}})).toMatchObject({kind:'purchase',note:'unconfirmed'});
  });
  it('signed-out visitors, including people with a pending grant who have not verified, see the public sign-in path',()=>{
    expect(courseAction({signedIn:false,ready:true,failed:false,access:{state:'active',expiresAt:future}})).toEqual({kind:'purchase',signedIn:false,ready:true,note:'none',endedAt:null});
    expect(courseAction({signedIn:false,ready:false,failed:false,access:undefined})).toMatchObject({kind:'purchase',ready:false});
  });
  it('payment readiness is passed through unchanged',()=>{
    expect(courseAction({...base,ready:false,access:{state:'none',expiresAt:null}})).toMatchObject({kind:'purchase',ready:false});
  });
  it('cache is keyed per account and course and never served stale',()=>{
    const a=courseAccessQuery('user-a','course-1'),b=courseAccessQuery('user-b','course-1');
    expect(a.queryKey).toEqual(['course-access','user-a','course-1']);expect(a.queryKey).not.toEqual(b.queryKey);
    expect(a.staleTime).toBe(0);expect(a.gcTime).toBe(0);
  });
});
describe('getMyCourseAccess',()=>{
  const rpc=vi.fn(),from=vi.fn();const me='c24dc9d4-50e2-4295-8d32-a92331677619',course='11111111-1111-4111-8111-111111111111';
  const calls:unknown[][]=[];let result:{data:unknown;error:unknown};
  const call=()=>(getMyCourseAccess as unknown as (x:unknown)=>Promise<unknown>)({data:{courseId:course},context:{supabase:{rpc,from},userId:me}});
  beforeEach(()=>{rpc.mockReset();from.mockReset();calls.length=0;rpc.mockResolvedValue({data:0,error:null});
    from.mockImplementation((t:string)=>{const b:Record<string,unknown>={};for(const k of ['select','eq'])b[k]=(...a:unknown[])=>{calls.push([t,k,...a]);return b;};b['maybeSingle']=()=>Promise.resolve(result);return b;});});
  it('reads only the caller\'s own record for that course and returns state without identifiers',async()=>{
    result={data:{expires_at:'2999-01-01T00:00:00Z',revoked_at:null},error:null};
    expect(await call()).toEqual({state:'active',expiresAt:'2999-01-01T00:00:00Z'});
    expect(calls).toEqual([['enrollments','select','expires_at,revoked_at'],['enrollments','eq','user_id',me],['enrollments','eq','course_id',course]]);
    expect(rpc).toHaveBeenCalledTimes(1);expect(rpc).toHaveBeenCalledWith('lms_activate_pending_grants');
  });
  it('pending grant activation runs before the read and its failure never blocks or grants',async()=>{
    rpc.mockRejectedValue(new Error('down'));result={data:null,error:null};
    expect(await call()).toEqual({state:'none',expiresAt:null});
  });
  it('revoked and expired records are not active',async()=>{
    result={data:{expires_at:'2999-01-01T00:00:00Z',revoked_at:'2026-12-01T00:00:00Z'},error:null};expect(await call()).toEqual({state:'revoked',expiresAt:null});
    result={data:{expires_at:'2000-01-01T00:00:00Z',revoked_at:null},error:null};expect(await call()).toMatchObject({state:'expired'});
  });
  it('database errors are reported without details',async()=>{
    result={data:null,error:{message:'relation secret detail'}};await expect(call()).rejects.toThrow('Course access could not be checked');
  });
});
