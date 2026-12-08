import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { prepareIdentityCache } from '@/lib/auth-cache';
import { learningReturnPath } from '@/lib/oauth-return-path';
export const Route=createFileRoute('/_authenticated')({ssr:false,beforeLoad:async({context,location})=>{
  const {data,error}=await supabase.auth.getUser();if(error||!data.user){
    const next=learningReturnPath(location?.href);
    throw redirect({to:'/auth',...(next?{search:{next}}:{})});
  }
  // This guard runs in the browser on every protected load (the root guard does not re-run after a server-rendered first paint).
  // Claim the cache for this account before child loaders fetch, so the sign-in listener's later claim is a no-op and cannot cancel them.
  await prepareIdentityCache(context.queryClient,data.user.id);
},component:()=> <Outlet/>});