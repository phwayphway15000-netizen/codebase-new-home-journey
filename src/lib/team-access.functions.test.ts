import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:(fn:unknown)=>fn};return b;}}));
vi.mock('@tanstack/react-start/server',()=>({setResponseHeader:vi.fn(),setResponseStatus:vi.fn()}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
import { getTeam, findTeamAccount, saveTeamAccess } from './team-access.functions';
const rpc=vi.fn();const call=(fn:unknown,data:unknown)=>(fn as (x:unknown)=>Promise<unknown>)({data,context:{supabase:{rpc},userId:'1c38c344-01c3-41fd-9a6b-ec936f631cb5'}});
beforeEach(()=>rpc.mockReset());
it.each([getTeam,findTeamAccount,saveTeamAccess])('denies non-super caller before any team data/function access',async fn=>{rpc.mockResolvedValue({data:false,error:null});await expect(call(fn,{})).rejects.toThrow('Permission denied');expect(rpc).toHaveBeenCalledTimes(1);expect(rpc).toHaveBeenCalledWith('lms_has_permission',{p_permission:'staff.manage'});});
it('team save uses caller-authenticated RPC and expected version, not privileged Auth or role writes',async()=>{rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:null,error:null});await call(saveTeamAccess,{userId:'e672b652-4b55-4e64-9385-b1e673b18cc1',permissions:['courses.view','courses.view'],status:'inactive',expectedVersion:4});expect(rpc).toHaveBeenLastCalledWith('lms_team_save',{p_user:'e672b652-4b55-4e64-9385-b1e673b18cc1',p_permissions:['courses.view'],p_active:false,p_expected_version:4});});
