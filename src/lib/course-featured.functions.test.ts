vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn(), setResponseStatus: vi.fn() }));
import { beforeEach, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({middleware:vi.fn(),validator:vi.fn()}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:(v:unknown)=>{m.middleware(v);return b;},inputValidator:(v:unknown)=>{m.validator(v);return b;},handler:(fn:unknown)=>fn};return b;}}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:'auth'}));
import {setCourseFeatured} from './course-featured.functions';
const courseId='7830d122-3788-4497-b86a-cc5e3f32aca3';
const rpc=vi.fn(),single=vi.fn(),eq=vi.fn(),update=vi.fn(),from=vi.fn();
const run=setCourseFeatured as unknown as (args:{data:{courseId:string;featured:boolean};context:{userId:string;supabase:{rpc:typeof rpc;from:typeof from}}})=>Promise<unknown>;
beforeEach(()=>{rpc.mockReset().mockResolvedValue({data:true,error:null});single.mockReset().mockResolvedValue({data:{id:courseId,is_featured:true},error:null});eq.mockReset().mockReturnValue({select:()=>({single})});update.mockReset().mockReturnValue({eq});from.mockReset().mockReturnValue({update});});
it('requires authenticated middleware and rejects arbitrary account/course field updates',()=>{
  expect(m.middleware).toHaveBeenCalledWith(['auth']);const schema=m.validator.mock.calls[0]?.[0];expect(schema.safeParse({courseId,featured:true}).success).toBe(true);
  for(const extra of [{userId:'other'},{price_mmk:0},{title:'changed'}])expect(schema.safeParse({courseId,featured:true,...extra}).success).toBe(false);
  expect(schema.safeParse({courseId,featured:'true'}).success).toBe(false);
});
it.each([false,true])('saves only the featured flag (%s) for the exact course through caller RLS',async featured=>{
  single.mockResolvedValue({data:{id:courseId,is_featured:featured},error:null});expect(await run({data:{courseId,featured},context:{userId:'admin',supabase:{rpc,from}}})).toEqual({id:courseId,is_featured:featured});
  expect(rpc).toHaveBeenCalledWith('lms_has_permission',{p_permission:'courses.manage'});expect(update).toHaveBeenCalledExactlyOnceWith({is_featured:featured});expect(eq).toHaveBeenCalledWith('id',courseId);
});
it.each([{data:false,error:null},{data:null,error:{message:'denied'}}])('denies non-admin or failed role checks before writes',async role=>{rpc.mockResolvedValue(role);await expect(run({data:{courseId,featured:true},context:{userId:'student',supabase:{rpc,from}}})).rejects.toThrow('Permission denied');expect(from).not.toHaveBeenCalled();});
it('does not claim success on a failed write',async()=>{single.mockResolvedValue({data:null,error:{message:'private'}});await expect(run({data:{courseId,featured:true},context:{userId:'admin',supabase:{rpc,from}}})).rejects.toThrow('could not be saved');});