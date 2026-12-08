import { useEffect, useRef, useState } from 'react';
import { getLessonPlayback } from '@/lib/bunny.functions';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { BookOpen, ArrowRight, Upload, KeyRound, Play, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Workspace, EmptyState, Stat } from './Workspace';
import { ReceiptPreview } from './ReceiptPreview';
import { LearningOutline, LessonNavigation } from './LessonNavigation';
import { academyQuery, studentQuery } from '@/lib/lms-query';
import { redeemCode, submitOrder } from '@/lib/lms.functions';
import { readyLessons, resumeLesson, playbackFeedback } from '@/lib/lesson-selection';
import { accessStatus, hasActiveAccess, validateReceipt, paymentReadiness } from '@/lib/lms-rules';
import { supabase } from '@/integrations/supabase/client';
import { courses as images } from '@/components/home/courses';
import { DEMO_PAYMENT_INSTRUCTIONS } from '@/lib/demo-payment';
import { studentOrderStatus, redeemErrorMessage, approvedOrderAction } from '@/lib/payment-steps';
import { useWebMCP } from 'use-webmcp-tool';
import { runWebMCPTool } from '@/lib/webmcp-telemetry';
import { StudentLessonCover, useStudentLessonCovers } from './StudentLessonCover';
import { watchProgress, formatPosition } from '@/lib/course-progress';
import { useStudentProgressRefresh } from '@/hooks/use-student-progress-refresh';
import { TrackedLessonPlayer } from './TrackedLessonPlayer';
import { ContinueLearningCard, CompletionProgress } from './LearningProgress';
import { continueLearning } from '@/lib/student-learning';
import { GuideHelpLink } from './GuideHelpLink';
import { NoCourseGuide } from './NoCourseGuide';
import { paymentError, receiptValidationMessage } from '@/lib/student-errors';
import { courseCompletion } from '@/lib/watch-segments';

function NextLessonCover({courseId,lessonId}:{courseId:string;lessonId:string}){const covers=useStudentLessonCovers(courseId,true);const url=covers.get(lessonId);return url?<StudentLessonCover url={url} className="mb-4 aspect-video w-full max-w-60 rounded-md"/>:null;}

export function StudentCourses({dashboard=false}:{dashboard?:boolean}){
  const {data:s}=useSuspenseQuery(studentQuery);const {data:a}=useSuspenseQuery(academyQuery);
  useStudentProgressRefresh(s.profile?.id);
  const active=s.enrollments.filter(e=>hasActiveAccess(e));
  const enrolledModules=a.modules.filter(m=>s.enrollments.some(e=>e.course_id===m.course_id));
  const enrolledReady=readyLessons(enrolledModules,a.lessons);const startedTotal=watchProgress(enrolledReady,s.progress).started;const completedTotal=courseCompletion(enrolledReady.map(l=>l.id),s.watchStats).done;
  useWebMCP({name:'read_learning_overview',description:'Read the learning access and progress counts on the current Academy screen.',annotations:{readOnlyHint:true},execute:()=>runWebMCPTool('read_learning_overview',()=>`${s.enrollments.length} courses; ${active.length} active; ${startedTotal} lessons started; ${completedTotal} completed. Protected playback is unavailable.`)});
  const selection=continueLearning(a.courses,a.modules,a.lessons,s.enrollments,s.progress,s.watchStats);const firstActive=active[0]?.id;const adminLink=s.admin&&<Button asChild variant="outline"><Link to="/admin">Admin workspace<ArrowRight/></Link></Button>;
  const title=dashboard?`Welcome back${s.profile?.display_name?', '+s.profile.display_name:''}`:'My courses';
  if(!s.enrollments.length)return <Workspace title={title}>{adminLink&&<div className="mb-6">{adminLink}</div>}<NoCourseGuide email={s.profile?.email??''} settings={a.settings} courses={a.courses}/></Workspace>;
  return <Workspace title={title}><ContinueLearningCard selection={selection}/>{dashboard&&<><div className="mb-10 grid grid-cols-2 gap-6"><Stat label="Active courses" value={active.length}/><Stat label="Lessons completed" value={completedTotal}/></div><div className="mb-7 flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-semibold">Your courses</h2>{adminLink}</div></>}<div className="grid gap-6 xl:grid-cols-2">{s.enrollments.map(e=>{const c=a.courses.find(c=>c.id===e.course_id);const lessons=readyLessons(a.modules.filter(m=>m.course_id===e.course_id),a.lessons);const {lastPosition,lastLessonId}=watchProgress(lessons,s.progress);const {done,total,percent}=courseCompletion(lessons.map(l=>l.id),s.watchStats);const on=hasActiveAccess(e);const st=accessStatus(e);return <article key={e.id} className="overflow-hidden rounded-lg border"><img src={c?.thumbnail||images.find(i=>i.title===c?.title)?.image} alt={c?.title??'Course'} className="aspect-[3/1] w-full object-cover"/><div className="p-6"><p className="text-xs text-muted-foreground">{on?'ACTIVE ACCESS':st.state==='revoked'?'ACCESS REVOKED':'ACCESS EXPIRED'}</p><h2 className="mt-2 text-xl font-semibold">{c?.title??'Course unavailable'}</h2><p className="mt-3 text-sm text-muted-foreground">{done} of {total} lessons completed</p><CompletionProgress percent={percent}/>{percent===100&&c?<Button asChild variant="outline" className="mb-4"><Link to="/certificate/$slug" params={{slug:c.slug}}>View certificate</Link></Button>:<p className="mb-4 text-xs text-muted-foreground">Complete the course to get your certificate.</p>}{lastPosition>0&&<p className="my-4 break-words text-sm text-muted-foreground">{lessons.find(l=>l.id===lastLessonId)?.title} · Saved position {formatPosition(lastPosition)}</p>}{c&&on&&<NextLessonCover courseId={c.id} lessonId={resumeLesson(lessons,s.progress)}/>}<p className="mb-5 text-xs text-muted-foreground">{st.label}</p><Button asChild className="min-h-11" variant={on&&!selection&&e.id===firstActive?'default':'outline'}><Link to="/learn/$slug" params={{slug:c?.slug??'unavailable'}}>{on&&!selection&&e.id===firstActive?<><Play/>Continue learning</>:on?'Open course':'View access status'}</Link></Button></div></article>;})}</div></Workspace>;
}
export function RedeemPage(){const [code,setCode]=useState('');const [busy,setBusy]=useState(false);const [success,setSuccess]=useState('');const submitting=useRef(false);const redeem=useServerFn(redeemCode);const cache=useQueryClient();
  async function submit(e:React.FormEvent){e.preventDefault();if(submitting.current)return;submitting.current=true;setBusy(true);setSuccess('');try{const result=await redeem({data:{code}});setCode('');const message=result.alreadyRedeemed?'This code was already redeemed. Your course access is active.':'Course access started';setSuccess(message);toast.success(message);void cache.invalidateQueries({queryKey:['student']}).catch(()=>toast.error('Course access is saved. Reload My courses to refresh the list.'));}catch(e){toast.error(redeemErrorMessage(e instanceof Error?e.message:undefined));}finally{submitting.current=false;setBusy(false);}}
  return <Workspace title="Redeem a course code" subtitle="Enter the code you received after your payment was approved."><GuideHelpLink flow="payment"/><form onSubmit={submit} className="max-w-xl border-t pt-8"><KeyRound className="mb-6 size-8"/><label htmlFor="redeem-code" className="text-sm font-medium">Redeem code</label><Input id="redeem-code" className="mt-3 h-12 font-mono uppercase" value={code} onChange={e=>setCode(e.target.value)} disabled={busy} maxLength={80} required placeholder="AMA-…"/><p className="mt-3 text-sm text-muted-foreground">Each code can be used once and opens its assigned course. Letters can be typed in small or capital letters.</p><p className="mt-2 text-sm text-muted-foreground">No code yet? <Link to="/payments" className="underline">Submit your payment receipt</Link> first.</p><Button disabled={busy||!code.trim()} className="mt-6">{busy?'Checking code…':'Redeem code'}<ArrowRight/></Button></form>{success&&<div role="status" className="mt-6 max-w-xl border-t pt-6"><p className="text-sm">{success}</p><Button asChild className="mt-4"><Link to="/my-courses">My courses<ArrowRight/></Link></Button></div>}</Workspace>;
}
export function PaymentsPage(){const {data:s}=useSuspenseQuery(studentQuery);const {data:a}=useSuspenseQuery(academyQuery);const [courseId,setCourseId]=useState('');const [file,setFile]=useState<File|null>(null);const [reference,setReference]=useState('');const [busy,setBusy]=useState(false);const submit=useServerFn(submitOrder);const cache=useQueryClient();const instructions=a.settings.find(s=>s.key==='payment_instructions'&&s.published)?.value;const eligible=a.courses.filter(c=>paymentReadiness(c,a.settings).ready);const selected=eligible.find(c=>c.id===courseId);
  async function send(e:React.FormEvent){e.preventDefault();if(!file){toast.error(paymentError('missing receipt'));return;}if(!s.profile)return;if(!selected){toast.error('တက်ချင်တဲ့ သင်တန်းကို အရင်ရွေးပါ။');return;}if(!validateReceipt(file)){toast.error(receiptValidationMessage);return;}setBusy(true);const ext=file.type==='application/pdf'?'pdf':file.type==='image/png'?'png':'jpg';const path=`${s.profile.id}/${crypto.randomUUID()}.${ext}`;try{const upload=await supabase.storage.from('payment-receipts').upload(path,file,{contentType:file.type});if(upload.error)throw upload.error;await submit({data:{courseId,receipt:path,reference}});await cache.invalidateQueries({queryKey:['student']});setFile(null);setReference('');toast.success('Receipt sent. We will review it and send your course code after approval.');}catch(e){await supabase.storage.from('payment-receipts').remove([path]);toast.error(paymentError(e));}finally{setBusy(false);}}
  return <Workspace title="Payments" subtitle="Pay, upload your receipt, then redeem your code after approval."><div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10"><section><h2 className="text-xl font-semibold">Submit a payment</h2><GuideHelpLink flow="payment"/><ol aria-label="How enrollment works" className="mt-2 flex flex-wrap gap-x-2 text-sm text-muted-foreground"><li>1 Choose course →</li><li>2 Pay →</li><li>3 Upload receipt →</li><li>4 Redeem code</li></ol>{instructions&&eligible.length?<form noValidate onSubmit={send} className="mt-4 space-y-4"><label className="block text-sm font-medium">1 · Course<select required value={courseId} onChange={e=>setCourseId(e.target.value)} className="mt-2 h-11 w-full rounded-md border bg-background px-3"><option value="">Choose a course</option>{eligible.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>{selected&&<p className="text-base font-semibold tabular-nums">{selected.price_mmk?.toLocaleString()} MMK · {selected.access_days} days</p>}<div className="rounded-md border p-3"><p className="text-sm font-medium">2 · Pay to</p><div className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{instructions}</div></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">3 · Transaction ID <span className="font-normal text-muted-foreground">(optional)</span><Input className="mt-2" value={reference} onChange={e=>setReference(e.target.value)} maxLength={200} placeholder="From your payment app"/></label><label className="block text-sm font-medium">Receipt <span className="font-normal text-muted-foreground">(JPG, PNG, PDF · 10 MB)</span><Input type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>{const f=e.target.files?.[0]??null;if(f&&!validateReceipt(f)){toast.error(receiptValidationMessage);e.target.value='';setFile(null);return;}setFile(f);}} required className="mt-2 h-11"/></label></div>{file&&<p className="break-all text-sm text-muted-foreground">Selected: {file.name}</p>}<div className="flex flex-wrap items-center gap-3"><Button className="h-11" disabled={busy||!selected||!file}><Upload/>{busy?'Submitting…':'Submit for review'}</Button><p className="text-xs text-muted-foreground">Access starts after we check your receipt.</p></div></form>:<EmptyState title="Payment is not open yet"><p>Confirmed course prices, access periods and receiving details will appear here before enrollment opens.</p></EmptyState>}{!eligible.length&&<section aria-label="Demo payment preview" className="mt-6 border-y py-4"><h2 className="text-lg font-semibold">DEMO ONLY · Payments disabled</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{DEMO_PAYMENT_INSTRUCTIONS}</p><ul className="mt-5 space-y-3 text-sm">{a.courses.filter(c=>!c.price_approved).map(c=><li key={c.id}><p className="font-medium">{c.title}</p><p className="mt-1 text-muted-foreground">Temporary / DEMO · {c.price_mmk?.toLocaleString()} MMK · {c.access_days} days · not an approved offer</p></li>)}</ul><p className="mt-5 text-sm text-muted-foreground">Read-only sample. Receipt upload and payment submission are unavailable. No money should be sent.</p></section>}</section><section><h2 className="text-xl font-semibold">Payment history</h2>{s.orders.length?s.orders.map(o=><article key={o.id} className="mt-4 border-t pt-4"><div className="min-w-0"><div className="flex items-start justify-between gap-2"><h3 className="min-w-0 font-medium leading-snug">{a.courses.find(c=>c.id===o.course_id)?.title??'Course'}</h3><span className="shrink-0 rounded-full border px-2 py-0.5 text-xs">{studentOrderStatus(o.status).label}</span></div><p className="mt-1 text-sm tabular-nums text-muted-foreground">{o.amount_mmk.toLocaleString()} MMK · {new Date(o.created_at).toLocaleDateString()}</p>{(()=>{const act=approvedOrderAction(o,s.codeStatus,s.enrollments);const slug=a.courses.find(c=>c.id===o.course_id)?.slug;
    if(act.kind==='go')return <><p className="mt-2 text-sm text-muted-foreground">Code redeemed · access active.</p>{slug&&<Button asChild size="sm" className="mt-2 h-10"><Link to="/learn/$slug" params={{slug}}><Play/>Go to course</Link></Button>}</>;
    if(act.kind==='ended')return <p className="mt-3 text-sm text-muted-foreground">{act.reason==='expired'?'Your code was redeemed, but this course access has ended. To continue, submit a new payment for this course.':'Your code was redeemed, but this course access was removed by the academy. Contact support.'}</p>;
    if(act.kind==='unknown')return <><p className="mt-3 text-sm text-muted-foreground">Your payment is approved. Check My courses to see if this course is already open.</p><Button asChild size="sm" variant="outline" className="mt-2 h-10"><Link to="/my-courses">My courses</Link></Button></>;
    return <><p className="mt-3 text-sm text-muted-foreground">{studentOrderStatus(o.status).next}</p>{act.kind==='redeem'&&<Button asChild size="sm" variant="outline" className="mt-2 h-10"><Link to="/redeem"><KeyRound/>Redeem code</Link></Button>}</>;})()}{o.rejection_reason&&<p className="mt-2 text-sm text-destructive">Reason: {o.rejection_reason}</p>}{o.receipt_path&&<ReceiptPreview orderId={o.id} receiptPath={o.receipt_path} course={a.courses.find(c=>c.id===o.course_id)?.title??'Course'} amount={o.amount_mmk}/>}</div></article>):<p className="mt-6 text-sm text-muted-foreground">No payments yet. After you send a receipt, its review status appears here.</p>}</section></div></Workspace>;
}
export function LearningPage({slug,lessonId,onSelect}:{slug:string;lessonId?:string|undefined;onSelect:(id:string)=>void}) {
  const {data:s}=useSuspenseQuery(studentQuery); const {data:a}=useSuspenseQuery(academyQuery);
  useStudentProgressRefresh(s.profile?.id);
  const c=a.courses.find(c=>c.slug===slug); const e=s.enrollments.find(e=>e.course_id===c?.id);
  const modules=a.modules.filter(m=>m.course_id===c?.id);
  const lessons=readyLessons(modules,a.lessons);
  const selected=resumeLesson(lessons,s.progress,lessonId);
  const active=!!e&&hasActiveAccess(e);const status=e?accessStatus(e):null;
  const covers=useStudentLessonCovers(c?.id,active);
  const learning=useServerFn(getLessonPlayback);
  const [attempt,setAttempt]=useState(0);
  const [result,setResult]=useState<{lesson:string;url?:string;error?:ReturnType<typeof playbackFeedback>}|null>(null);
  const current=result?.lesson===selected?result:null;
  useEffect(()=>{if(selected&&selected!==lessonId)onSelect(selected);},[selected,lessonId,onSelect]);
  useEffect(()=>{
    if(!active||!selected){setResult(null);return;}
    let stopped=false; setResult(null);
    async function authorize(){
      try {
        const r=await learning({data:{lessonId:selected}});
        if(stopped)return;
        setResult(r.available?{lesson:selected,url:r.url}:{lesson:selected,error:playbackFeedback(r.reason)});
      } catch(err) {
        if(!stopped)setResult({lesson:selected,error:playbackFeedback(err instanceof Error?err.message:'')});
      }
    }
    void authorize(); return()=>{stopped=true;};
  },[selected,active,attempt,learning]);
  useEffect(()=>{
    if(!active||!current?.url)return;
    let stopped=false; let checking=false;
    const interval=setInterval(async()=>{
      if(checking)return; checking=true;
      try {
        const r=await learning({data:{lessonId:selected}});
        if(!stopped&&!r.available)setResult({lesson:selected,error:playbackFeedback(r.reason)});
      } catch {if(!stopped)setResult({lesson:selected,error:playbackFeedback('verification failed')});}
      finally{checking=false;}
    },30000);
    return()=>{stopped=true;clearInterval(interval);};
  },[selected,current?.url,active,learning]);
  const lesson=lessons.find(l=>l.id===selected);
  const progress=s.progress.find(p=>p.lesson_id===selected);
  const support=a.settings.find(v=>v.key==='support_email'&&v.published)?.value||'cc@myanants.com';
  return <Workspace title={c?.title??'Course unavailable'} subtitle={status?.label??'No course access'}>
    <Button asChild variant="outline" className="mb-6 min-h-11"><Link to="/my-courses"><BookOpen/>My courses</Link></Button>
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section className="min-w-0">
        {active&&current?.url&&lesson&&s.profile?<TrackedLessonPlayer key={`${s.profile.id}:${lesson.id}:${current.url}`} url={current.url} lessonId={lesson.id} userId={s.profile.id} duration={lesson.duration_seconds} initialPosition={progress?.position_seconds??0}/>:
          <div className="flex min-h-64 w-full flex-col items-center justify-center bg-hero px-5 py-8 text-center text-hero-foreground md:aspect-video" role="status">
            <Play className="mb-5 size-10"/>
            <h2 className="text-xl font-semibold">{!active?(status?.state==='revoked'?'Access revoked':status?.state==='expired'?'Access expired':'Course access is not active'):!selected?'Lessons coming soon':current?.error?'Unable to play this lesson':'Loading your lesson…'}</h2>
            <p className="mt-4 max-w-lg text-sm text-hero-muted">{!active?(status?.state==='revoked'?'Your access to this course was revoked. Contact support if you need help.':status?.state==='expired'?`${status.label}. Contact support to enroll again.`:'Your course access has ended or is not available. Visit My courses or contact support.'):!selected?'No lessons are ready yet. Check back later.':current?.error?.text??'Checking your course access.'}</p>
            {active&&current?.error?.retry&&<Button variant="secondary" className="mt-6" onClick={()=>setAttempt(n=>n+1)}><RefreshCw/>Try again</Button>}
            {current?.error?.signIn&&<Button asChild variant="secondary" className="mt-6"><Link to="/auth">Sign in again</Link></Button>}
            {(!active||current?.error)&&<a href={`mailto:${support}`} className="mt-4 inline-flex min-h-11 items-center text-sm underline">Contact support</a>}
          </div>}
        {lesson&&<>{active&&covers.has(lesson.id)&&!current?.url&&<StudentLessonCover url={covers.get(lesson.id)} className="mt-6 aspect-video w-full max-w-sm rounded-md"/>}<h2 className="mt-6 break-words text-xl font-medium">{lesson.title}</h2>{lesson.description?.trim()&&<p className="mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">{lesson.description}</p>}{progress&&progress.position_seconds>0&&<p className="mt-3 text-sm text-muted-foreground">Watch progress · Saved position {formatPosition(progress.position_seconds)}</p>}</>}
        {active&&<LessonNavigation lessons={lessons} selected={selected} onSelect={onSelect}/>}
      </section>
      <LearningOutline lessons={lessons} selected={selected} onSelect={onSelect} modules={modules} progress={s.progress} covers={covers} watchStats={s.watchStats}/>
    </div>
  </Workspace>;
}
