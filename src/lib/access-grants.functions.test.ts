import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:(fn:unknown)=>fn};return b;}}));
vi.mock('@tanstack/react-start/server',()=>({setResponseHeader:vi.fn(),setResponseStatus:vi.fn()}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
import { cancelPendingGrant, grantAccessByEmail, listAccessGrants, updatePendingGrant } from './access-grants.functions';
const rpc=vi.fn(),from=vi.fn();const actor='1c38c344-01c3-41fd-9a6b-ec936f631cb5',course='11111111-1111-4111-8111-111111111111';
const call=(fn:unknown,data:unknown)=>(fn as (x:unknown)=>Promise<unknown>)({data,context:{supabase:{rpc,from},userId:actor}});
const input={email:'student@example.test',courseId:course,type:'paid',note:'KPay 30000',phone:''};
beforeEach(()=>{rpc.mockReset();from.mockReset();});
it.each([listAccessGrants,grantAccessByEmail,updatePendingGrant,cancelPendingGrant])('denies callers without enrollments.manage before any grant read or write',async fn=>{
 rpc.mockResolvedValue({data:false,error:null});
 await expect(call(fn,{...input,id:course})).rejects.toThrow('Permission denied');
 expect(rpc).toHaveBeenCalledTimes(1);expect(rpc).toHaveBeenCalledWith('lms_has_permission',{p_permission:'enrollments.manage'});expect(from).not.toHaveBeenCalled();
});
it('grant uses the caller-authenticated database function and never sends a granted-by value',async()=>{
 rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:{outcome:'granted',grantId:course,email:'student@example.test',userId:actor,enrollmentId:course,days:30,expiresAt:'2027-01-01T00:00:00+00:00'},error:null});
 const r=await call(grantAccessByEmail,input);
 expect(rpc).toHaveBeenLastCalledWith('lms_grant_access_by_email',{p_email:'student@example.test',p_course:course,p_type:'paid',p_note:'KPay 30000',p_phone:''});
 expect(r).toEqual({outcome:'granted',grantId:course,email:'student@example.test',days:30,expiresAt:'2027-01-01T00:00:00+00:00'});
});
it('duplicate access is returned as a conflict, not an error or a write',async()=>{
 rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:{outcome:'conflict',email:'student@example.test',active:true,revoked:false,expiresAt:'2027-01-01T00:00:00+00:00'},error:null});
 expect(await call(grantAccessByEmail,input)).toMatchObject({outcome:'conflict',active:true});expect(rpc).toHaveBeenCalledTimes(2);
});
it('database permission denial and unknown failures never leak details',async()=>{
 rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:null,error:{code:'42501',message:'Permission denied'}});
 await expect(call(cancelPendingGrant,{id:course})).rejects.toThrow('Permission denied');
 rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:null,error:{code:'XX000',message:'relation auth.users secret detail'}});
 await expect(call(updatePendingGrant,{...input,id:course})).rejects.toThrow('Nothing was changed');
 expect(rpc).toHaveBeenLastCalledWith('lms_update_pending_grant',{p_id:course,p_email:'student@example.test',p_type:'paid',p_note:'KPay 30000',p_phone:''});
});
