import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { guideVideo } from './guide-video';
import { contactSettingError } from './enrollment-contact';
import { codeSchema, courseSchema, generateCode, hashValue, hasActiveAccess } from './lms-rules';
import { MVP, LEGACY_PAYMENTS_CLOSED } from './mvp';

export { getPublicAcademy } from './public-academy.functions';
export const getStudent = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const db=context.supabase;
  // Start any access granted to this verified email before reading enrollments. The database decides and is idempotent; a failure never blocks the dashboard and is retried on the next entry.
  try{const a=await db.rpc('lms_activate_pending_grants');if(a.error)console.error('pending grant activation failed',a.error.code);}catch{/* retried on next entry */}
   const [profile,roles,enrollments,orders,devices,progress] = await Promise.all([db.from('profiles').select('*').eq('id',context.userId).single(),db.from('user_roles').select('role').eq('user_id',context.userId),db.from('enrollments').select('*').eq('user_id',context.userId),db.from('orders').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}),db.from('registered_devices').select('id,user_id,name,created_at,last_seen,revoked_at,session_id').eq('user_id',context.userId).order('created_at'),db.from('lesson_progress').select('*').eq('user_id',context.userId)]);
  const watch=await db.from('lesson_watch_stats').select('lesson_id,watched_seconds,completed_at,updated_at').eq('user_id',context.userId);
  for(const r of [profile,roles,enrollments,orders,devices,progress,watch]) if(r.error) throw new Error(r.error.message);
  const session = context.claims['session_id'];
  const safeDevices = (devices.data??[]).map(({session_id,...device})=>({...device,current_session:typeof session==='string'&&session_id===session}));
  // Code status for the caller's own approved orders only. redeem_codes is server-only, so read it with the admin client scoped to this user's order ids; returns no code values.
  const approvedIds=(orders.data??[]).filter(o=>o.status==='approved').map(o=>o.id);
  let codeStatus:Record<string,{redeemed:boolean;codeId:string}>|null={};
  if(approvedIds.length){try{const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const r=await supabaseAdmin.from('redeem_codes').select('id,order_id,redeemed_at,redeemed_by,revoked_at,created_at').in('order_id',approvedIds).eq('assigned_to',context.userId).order('created_at');if(r.error)throw r.error;for(const c of r.data??[]){if(!c.order_id)continue;const prev=codeStatus[c.order_id];const redeemed=!!c.redeemed_at&&c.redeemed_by===context.userId;if(!prev||redeemed||(!prev.redeemed&&!c.revoked_at))codeStatus[c.order_id]={redeemed:redeemed||!!prev?.redeemed,codeId:redeemed||!prev?.redeemed?c.id:prev.codeId};}}catch{codeStatus=null;}}
  return {codeStatus,profile:profile.data,admin:(await (await import('./permissions.server')).readAccess(db,context.userId)).permissions.length>0,enrollments:enrollments.data??[],orders:orders.data??[],devices:safeDevices,deviceSession:typeof session!=='string'||!session?'unavailable' as const:safeDevices.some(d=>d.current_session&&d.revoked_at)?'revoked' as const:'available' as const,progress:progress.data??[],watchStats:watch.data??[]};
});
const deviceSchema=z.object({token:z.string().min(32).max(100),name:z.string().trim().min(1).max(100)});
export const registerDevice=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(deviceSchema).handler(async({data,context})=>{
  const session=context.claims['session_id']; if(typeof session!=='string') throw new Error('Sign in again to register your device');
  const r=await context.supabase.rpc('lms_register_device',{p_hash:await hashValue(data.token),p_session:session,p_name:data.name}); if(r.error) throw new Error(r.error.message); return r.data;
});
export const revokeDevice=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()})).handler(async({data,context})=>{
  const r=await context.supabase.rpc('lms_revoke_device',{p_id:data.id}); if(r.error)throw new Error(r.error.message); return {ok:true};
});
export const redeemCode=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({code:codeSchema})).handler(async({data,context})=>{
   const hash=await hashValue(data.code);
   const r=await context.supabase.rpc('lms_redeem',{p_hash:hash}); if(r.error)throw new Error(r.error.message);
   if(r.data)return {id:r.data,alreadyRedeemed:false};
   // Read-only recovery of a committed success. Never grant/extend access or
   // treat an unrelated enrollment as proof that this exact code succeeded.
   const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
   const code=await supabaseAdmin.from('redeem_codes').select('id,course_id,redeemed_at,revoked_at').eq('code_hash',hash).eq('assigned_to',context.userId).eq('redeemed_by',context.userId).maybeSingle();
   if(!code.error&&code.data?.redeemed_at&&!code.data.revoked_at){
     const access=await context.supabase.from('enrollments').select('id,expires_at,revoked_at').eq('user_id',context.userId).eq('course_id',code.data.course_id).eq('source_code',code.data.id).maybeSingle();
     if(!access.error&&access.data&&hasActiveAccess(access.data))return {id:access.data.id,alreadyRedeemed:true};
   }
   throw new Error('Code unavailable or attempt limit reached. Check your code or try again in 15 minutes.');
});
export const submitOrder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({courseId:z.string().uuid(),receipt:z.string().max(500),reference:z.string().trim().max(200)})).handler(async({data,context})=>{
  // MVP guard (reversible via src/lib/mvp.ts): enrollment is by Page/Viber, so no receipt order is created even by a direct call. The database rule stays as the second lock.
  if(!MVP.legacyPayments)throw new Error(LEGACY_PAYMENTS_CLOSED);
  if(!data.receipt.startsWith(context.userId+'/'))throw new Error('Invalid receipt');
  const filename=data.receipt.split('/')[1]; if(!filename)throw new Error('Invalid receipt');
  const {data:files,error}=await context.supabase.storage.from('payment-receipts').list(context.userId,{search:filename});
  if(error||!files?.some(f=>`${context.userId}/${f.name}`===data.receipt))throw new Error('Upload your receipt first');
  const r=await context.supabase.rpc('lms_submit_order',{p_course:data.courseId,p_receipt:data.receipt,p_reference:data.reference}); if(r.error)throw new Error(r.error.message); return {id:r.data};
});
export const getReceipt=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({orderId:z.string().uuid()})).handler(async({data,context})=>{
  const order=await context.supabase.from('orders').select('receipt_path').eq('id',data.orderId).single(); if(order.error)throw new Error('Receipt not available');
  const r=await context.supabase.storage.from('payment-receipts').createSignedUrl(order.data.receipt_path,60); if(r.error)throw new Error('Receipt not available');
  const publicUrl=process.env['VITE_SUPABASE_URL']; const serverUrl=process.env['SUPABASE_URL'];
  return {url:publicUrl&&serverUrl?r.data.signedUrl.replace(serverUrl,publicUrl):r.data.signedUrl};
});
export const getAdmin=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {readAccess,forbidden}=await import('./permissions.server'); const access=await readAccess(context.supabase,context.userId); if(!access.superAdmin&&!access.permissions.length)forbidden();
  const {can}=await import('./permissions');
  const db=context.supabase;
  const [courses,modules,lessons,orders,students,enrollments,devices,cms,settings,audit]=await Promise.all([(can(access,'courses.view')?db.from('courses').select('*').order('created_at').order('id'):Promise.resolve({data:[],error:null})),(can(access,'courses.view')?db.from('modules').select('*').order('position'):Promise.resolve({data:[],error:null})),(can(access,'courses.view')?db.from('lessons').select('*').order('position'):Promise.resolve({data:[],error:null})),(can(access,'orders.view')?db.from('orders').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[],error:null})),((can(access,'students.view')||can(access,'enrollments.manage')||can(access,'orders.view'))?db.from('profiles').select('*'):Promise.resolve({data:[],error:null})),((can(access,'students.view')||can(access,'enrollments.manage')||can(access,'orders.view'))?db.from('enrollments').select('*'):Promise.resolve({data:[],error:null})),(can(access,'security.manage')?db.from('registered_devices').select('id,user_id,name,created_at,last_seen,revoked_at'):Promise.resolve({data:[],error:null})),(can(access,'cms.manage')?db.from('cms_sections').select('*').order('position'):Promise.resolve({data:[],error:null})),(can(access,'security.manage')?db.from('academy_settings').select('*'):Promise.resolve({data:[],error:null})),(can(access,'security.manage')?db.from('audit_events').select('*').order('created_at',{ascending:false}).limit(200):Promise.resolve({data:[],error:null}))]);
  for(const r of [courses,modules,lessons,orders,students,enrollments,devices,cms,settings,audit])if(r.error)throw new Error(r.error.message);
  let codes: {data: Array<Omit<import('@/integrations/supabase/types').Tables<'redeem_codes'>,'code_hash'>>;error:null}={data:[],error:null};
  if(can(access,'enrollments.manage')){
    await (await import('./permissions.server')).requirePermission(db,context.userId,'enrollments.manage');
    const codeDb=access.active?db:(await import('@/integrations/supabase/client.server')).supabaseAdmin;
    const r=await codeDb.from('redeem_codes').select('id,course_id,order_id,assigned_to,expires_at,redeemed_by,redeemed_at,revoked_at,created_at').order('created_at',{ascending:false});
    if(r.error)throw new Error('Codes could not be loaded.');
    codes={data:r.data??[],error:null};
  }
  return {access,courses:courses.data??[],modules:modules.data??[],lessons:lessons.data??[],orders:orders.data??[],students:students.data??[],enrollments:enrollments.data??[],devices:devices.data??[],cms:cms.data??[],settings:settings.data??[],audit:audit.data??[],codes:codes.data??[]};
});
export const saveCourse=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(courseSchema).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'courses.manage');
  const {id,...values}=data; if(values.price_approved&&values.price_mmk===null)throw new Error('An approved price is required'); const r=id?await context.supabase.from('courses').update(values).eq('id',id).select().single():await context.supabase.from('courses').insert(values).select().single(); if(r.error)throw new Error(r.error.message); return r.data;
});
export const saveModule=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid().optional(),course_id:z.string().uuid(),title:z.string().trim().min(1).max(160),position:z.number().int().min(0)})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'lessons.manage');
  const {id,...values}=data; const r=await context.supabase.from('modules').upsert({...values,...(id?{id}:{})}).select().single(); if(r.error)throw new Error(r.error.message); return r.data;
});
export const saveLesson=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid().optional(),module_id:z.string().uuid(),title:z.string().trim().min(1).max(160),position:z.number().int().min(0),duration_seconds:z.number().int().min(0),status:z.enum(['draft','published'])})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'lessons.manage');
  const {id,...values}=data; const r=await context.supabase.from('lessons').upsert({...values,...(id?{id}:{})}).select().single();if(r.error)throw new Error(r.error.message);return r.data;
});
export const reviewOrder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid(),approve:z.boolean(),reason:z.string().trim().max(1000),expires:z.string().datetime()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'payments.review');
  const code=generateCode(); const hash=await hashValue(code);
  const r=await context.supabase.rpc('lms_review_order',{p_order:data.id,p_approve:data.approve,p_reason:data.reason,p_hash:hash,p_expires:data.expires}); if(r.error)throw new Error(r.error.message);
  if(!data.approve)return {code:null};
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const issued=await supabaseAdmin.from('redeem_codes').select('code_hash').eq('id',r.data).single();
  return {code:issued.data?.code_hash===hash?code:null};
});
export const issueCode=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({courseId:z.string().uuid(),studentId:z.string().uuid().nullable(),expires:z.string().datetime()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'enrollments.manage');
  if(!data.studentId)throw new Error('Choose the student who will receive this code');
  const code=generateCode();const r=await context.supabase.rpc('lms_issue_code',{p_course:data.courseId,p_student:data.studentId,p_hash:await hashValue(code),p_expires:data.expires});if(r.error)throw new Error(r.error.message);return {code};
});
export const reissueCode=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid(),expires:z.string().datetime()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'enrollments.manage');const code=generateCode();const r=await context.supabase.rpc('lms_reissue_code',{p_id:data.id,p_hash:await hashValue(code),p_expires:data.expires});if(r.error)throw new Error(r.error.message);return {code};});
export const revokeCode=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'enrollments.manage');const r=await context.supabase.rpc('lms_revoke_code',{p_id:data.id});if(r.error)throw new Error(r.error.message);return {ok:true};});
export const manageAccess=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid(),expires:z.string().datetime(),revoke:z.boolean()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'enrollments.manage');const r=await context.supabase.rpc('lms_manage_access',{p_id:data.id,p_expires:data.expires,p_revoke:data.revoke});if(r.error)throw new Error(r.error.message);return {ok:true};});
export const saveSetting=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({key:z.enum(['payment_instructions','support_email','about','faq','refund_policy','privacy_policy','terms','learning_guide_video','contact_messenger_url','contact_viber','enroll_guidance']),value:z.string().max(10000),published:z.boolean()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'security.manage');if(data.key==='learning_guide_video'&&data.value.trim()&&!guideVideo(data.value))throw new Error('Enter an HTTPS MP4 or Bunny embed URL');{const problem=contactSettingError(data.key,data.value);if(problem)throw new Error(problem);}if(data.key==='payment_instructions'&&data.published&&!data.value.trim())throw new Error('Real receiving instructions are required');const r=await context.supabase.from('academy_settings').upsert(data);if(r.error)throw new Error(r.error.message);return {ok:true};});
export const saveCms=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({key:z.string().regex(/^promotion-[123]$/),title:z.string().min(1).max(160),body:z.string().max(1000),image:z.string().max(2000),position:z.number().int().min(0).max(2),published:z.boolean()})).handler(async({data,context})=>{await (await import('./permissions.server')).requirePermission(context.supabase,context.userId,'cms.manage');const r=await context.supabase.from('cms_sections').upsert(data);if(r.error)throw new Error(r.error.message);return {ok:true};});
export const getLearning=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({courseId:z.string().uuid(),token:z.string().min(32).max(100)})).handler(async({data,context})=>{
  const session=context.claims['session_id']; if(typeof session!=='string')throw new Error('Sign in again');
  const device=await context.supabase.from('registered_devices').select('id').eq('token_hash',await hashValue(data.token)).eq('session_id',session).eq('user_id',context.userId).is('revoked_at',null).maybeSingle();
  if(!device.data)throw new Error('Register this device before watching lessons');
  const access=await context.supabase.from('enrollments').select('*').eq('course_id',data.courseId).eq('user_id',context.userId).maybeSingle();
  if(!access.data||!hasActiveAccess(access.data))return {available:false,reason:'Your course access is expired or not active.'};
  return {available:false,reason:'Lessons are not ready for playback yet. Your course access is saved.'};
});
export const saveProgress=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({lessonId:z.string().uuid(),position:z.number().int().min(0),completed:z.boolean(),token:z.string().min(32).max(100).optional()})).handler(async({data,context})=>{
  const r=await context.supabase.rpc('lms_save_progress_v2',{p_lesson:data.lessonId,p_position:data.position,p_completed:data.completed});if(r.error)throw new Error(r.error.message);return {ok:true};
});
