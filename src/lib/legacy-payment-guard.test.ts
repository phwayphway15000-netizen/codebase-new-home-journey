import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:(fn:unknown)=>fn};return b;}}));
vi.mock('@tanstack/react-start/server',()=>({setResponseHeader:vi.fn(),setResponseStatus:vi.fn()}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
const getUser=vi.fn();
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getUser:()=>getUser()}}}));
import { submitOrder } from './lms.functions';
import { MVP, LEGACY_PAYMENTS_CLOSED } from './mvp';
import { Route as PaymentsRoute } from '@/routes/_authenticated/payments';
import { Route as RedeemRoute } from '@/routes/_authenticated/redeem';
import { Route as GuardRoute } from '@/routes/_authenticated/route';

const user='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',course='11111111-1111-4111-8111-111111111111';
const rpc=vi.fn(),list=vi.fn(),from=vi.fn(()=>({list}));
const send=()=>(submitOrder as unknown as (x:unknown)=>Promise<unknown>)({data:{courseId:course,receipt:`${user}/qa.png`,reference:'QA-ONLY'},context:{userId:user,supabase:{rpc,storage:{from}}}});
const before=(r:unknown,ctx:unknown)=>(r as {options:{beforeLoad?:(c:unknown)=>unknown}}).options.beforeLoad?.(ctx);
const original=MVP.legacyPayments;
beforeEach(()=>{rpc.mockReset();list.mockReset();from.mockClear();getUser.mockReset();});
afterEach(()=>{MVP.legacyPayments=original;});

it('retired receipt payment: a direct submission is refused before any storage or database call',async()=>{
  expect(MVP.legacyPayments).toBe(false);
  await expect(send()).rejects.toThrow(LEGACY_PAYMENTS_CLOSED);
  expect(from).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled();
});
it('the switch is reversible: turning it back on restores the original submission path',async()=>{
  MVP.legacyPayments=true;
  list.mockResolvedValue({data:[{name:'qa.png'}],error:null}); rpc.mockResolvedValue({data:'order-id',error:null});
  await expect(send()).resolves.toEqual({id:'order-id'});
  expect(rpc).toHaveBeenCalledWith('lms_submit_order',{p_course:course,p_receipt:`${user}/qa.png`,p_reference:'QA-ONLY'});
});
it('a typed /payments address goes to My courses while the switch is off, and opens when it is on',()=>{
  let thrown:unknown; try{before(PaymentsRoute,{});}catch(e){thrown=e;}
  expect(thrown).toMatchObject({options:{to:'/my-courses'}});
  MVP.legacyPayments=true; expect(()=>before(PaymentsRoute,{})).not.toThrow();
});
it('a typed /redeem address, with or without a query, goes to My courses before the form loads, and opens when the switch is on',()=>{
  for(const ctx of [{},{location:{href:'/redeem?code=AMA-TEST&next=https://evil.example',search:{code:'AMA-TEST'}}}]){
    let thrown:unknown; try{before(RedeemRoute,ctx);}catch(e){thrown=e;}
    expect(thrown).toMatchObject({options:{to:'/my-courses'}}); expect((thrown as {options:{search?:unknown}}).options.search).toBeUndefined();
  }
  MVP.legacyPayments=true; expect(()=>before(RedeemRoute,{})).not.toThrow();
});
it('the signed-in guard claims the cache for the account before child pages load, so a later claim cannot cancel their requests',async()=>{
  const cache=new QueryClient(); const cancel=vi.spyOn(cache,'cancelQueries');
  getUser.mockResolvedValue({data:{user:{id:user}},error:null});
  await before(GuardRoute,{context:{queryClient:cache}});
  expect(cancel).toHaveBeenCalledTimes(1);
  // what the page loader does next, then the sign-in listener announcing the same account
  let cancelled=false; const pending=cache.fetchQuery({queryKey:['student'],queryFn:()=>new Promise(r=>setTimeout(()=>r('ok'),20))}).catch(()=>{cancelled=true;});
  const { prepareIdentityCache }=await import('./auth-cache'); await prepareIdentityCache(cache,user);
  await pending; expect(cancelled).toBe(false); expect(cancel).toHaveBeenCalledTimes(1);
});
it('the signed-in guard still sends signed-out visitors to sign-in',async()=>{
  getUser.mockResolvedValue({data:{user:null},error:null});
  await expect(before(GuardRoute,{context:{queryClient:new QueryClient()}})).rejects.toMatchObject({options:{to:'/auth'}});
});
