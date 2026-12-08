import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getUser:async()=>({data:{user:null},error:null})}}}));
import { Route } from '@/routes/_authenticated/route';
import { learningReturnPath } from './oauth-return-path';

const lesson='11111111-1111-4111-8111-111111111111';
async function blocked(href:string){
  const guard=Route.options.beforeLoad as unknown as (args:unknown)=>Promise<unknown>;
  try{await guard({context:{queryClient:new QueryClient()},location:{href}});}catch(error){return error;}
  throw new Error('Expected signed-out redirect');
}
it('signed-out direct learning link keeps the exact lesson but drops unrelated query and hash',async()=>{
  expect(await blocked(`/learn/ai-content-creation?lesson=${lesson}&next=https://outside.invalid&other=secret#extra`)).toMatchObject({options:{to:'/auth',search:{next:`/learn/ai-content-creation?lesson=${lesson}`}}});
});
it.each(['https://outside.invalid/learn/course','//outside.invalid/learn/course','/\\outside.invalid/learn/course','/learn/%2f%2foutside.invalid','/learn/../auth','/learn/course/extra'])('does not carry unsafe or non-learning return %s',async href=>{
  const result=await blocked(href);
  expect(result).toMatchObject({options:{to:'/auth'}});
  expect((result as {options:{search?:unknown}}).options.search).toBeUndefined();
});
it('invalid lesson IDs are dropped without propagating extra search parameters',()=>{
  expect(learningReturnPath('/learn/course?lesson=not-a-uuid&mode=signup')).toBe('/learn/course');
});
it('ordinary protected destinations retain their existing sign-in behavior',async()=>{
  expect(await blocked('/dashboard?other=value')).toMatchObject({options:{to:'/auth'}});
  expect(learningReturnPath('/admin/settings')).toBeUndefined();
});