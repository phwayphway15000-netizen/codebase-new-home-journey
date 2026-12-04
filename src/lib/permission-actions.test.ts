import { expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:(fn:unknown)=>fn};return b;}}));
vi.mock('@tanstack/react-start/server',()=>({setResponseHeader:vi.fn(),setResponseStatus:vi.fn()}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
import { saveCourse,saveModule,saveLesson,reviewOrder,issueCode,reissueCode,revokeCode,manageAccess,saveSetting,saveCms,getAdmin } from './lms.functions';
import { DENIED_ACCESS } from './permissions';
it.each([[saveCourse,'courses.manage'],[saveModule,'lessons.manage'],[saveLesson,'lessons.manage'],[reviewOrder,'payments.review'],[issueCode,'enrollments.manage'],[reissueCode,'enrollments.manage'],[revokeCode,'enrollments.manage'],[manageAccess,'enrollments.manage'],[saveSetting,'security.manage'],[saveCms,'cms.manage']] as const)('direct legacy admin action requires its own permission %s',async(fn,p)=>{const rpc=vi.fn().mockResolvedValue({data:false,error:null}),from=vi.fn();await expect((fn as unknown as (x:unknown)=>Promise<unknown>)({data:{},context:{userId:'old-admin',supabase:{rpc,from}}})).rejects.toThrow('Permission denied');expect(rpc).toHaveBeenCalledExactlyOnceWith('lms_has_permission',{p_permission:p});expect(from).not.toHaveBeenCalled();});
it('dashboard.view alone fetches no financial, student, settings, codes or course data',async()=>{const rpc=vi.fn().mockResolvedValue({data:{...DENIED_ACCESS,configured:true,active:true,staff:true,permissions:['dashboard.view']},error:null}),from=vi.fn();const result=await (getAdmin as unknown as (x:unknown)=>Promise<Record<string,unknown>>)({context:{userId:'staff',supabase:{rpc,from}}});expect(from).not.toHaveBeenCalled();expect(result['orders']).toEqual([]);expect(result['students']).toEqual([]);expect(result['codes']).toEqual([]);});
it.each(['progress.view','reports.view','announcements.manage','cms.manage'] as const)('TEST aggregate only queries authorized datasets for isolated %s',async permission=>{
  const rpc=vi.fn().mockResolvedValue({data:{...DENIED_ACCESS,configured:true,active:true,staff:true,permissions:[permission]},error:null});
  const from=vi.fn((_table:string)=>{const chain={data:[],error:null,select:vi.fn(),order:vi.fn(),limit:vi.fn()};chain.select.mockReturnValue(chain);chain.order.mockReturnValue(chain);chain.limit.mockReturnValue(chain);return chain;});
  const result=await (getAdmin as unknown as (x:unknown)=>Promise<Record<string,unknown>>)({context:{userId:'TEST-staff',supabase:{rpc,from}}});
  expect(from.mock.calls.map(call=>call[0])).toEqual(permission==='cms.manage'?['cms_sections']:[]);expect(result['audit']).toEqual([]); // audit records are Super Admin only, even with reports.view
  for(const key of ['orders','students','enrollments','courses','settings','codes','devices'])expect(result[key]).toEqual([]);
});

it('audit records are read for a Super Admin and never for staff holding every staff permission',async()=>{
  const {STAFF_PERMISSIONS}=await import('./permissions');
  const run=async(access:Record<string,unknown>)=>{const rpc=vi.fn((name:string)=>Promise.resolve({data:name==='lms_has_permission'?true:{...DENIED_ACCESS,configured:true,active:true,...access},error:null}));const from=vi.fn((_t:string)=>{const chain:Record<string,unknown>={data:[],error:null};for(const k of ['select','order','limit','eq','in','range'])chain[k]=vi.fn(()=>chain);return chain;});await (getAdmin as unknown as (x:unknown)=>Promise<unknown>)({context:{userId:'u',supabase:{rpc,from}}});return from.mock.calls.map(c=>c[0]);};
  expect(await run({staff:true,permissions:[...STAFF_PERMISSIONS]})).not.toContain('audit_events');
  expect(await run({superAdmin:true,permissions:[]})).toContain('audit_events');
});
