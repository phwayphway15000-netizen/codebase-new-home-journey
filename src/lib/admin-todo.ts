// Read-only "To do today" list for the admin overview. Display only; never changes records.
import { MVP } from './mvp';
const DAY=86400000;
export type TodoTask={id:string;priority:1|2|3;title:string;detail:string;to:'/admin/payments'|'/admin/codes'|'/admin/students'|'/admin/courses'};
type Input={orders:{status:string;created_at:string}[];codes:{expires_at:string;redeemed_at:string|null;revoked_at:string|null}[];enrollments:{expires_at:string;revoked_at:string|null}[];lessons:{status:string;video_status:string}[];courses:{status:string;price_approved:boolean}[]};
const n=(x:number,w:string)=>`${x} ${w}${x===1?'':'s'}`;
/** Receipt and code tasks belong to the retired payment flow: listed only when `legacyPayments` is on, whatever data exists. */
export function todayTasks(d:Input,now=Date.now(),legacyPayments=MVP.legacyPayments):TodoTask[]{
  const t:TodoTask[]=[];
  const pending=d.orders.filter(o=>o.status==='pending');
  if(legacyPayments&&pending.length){const oldest=Math.min(...pending.map(o=>Date.parse(o.created_at)));const hrs=Math.floor((now-oldest)/3600000);t.push({id:'payments',priority:1,title:`Check ${n(pending.length,'payment receipt')}`,detail:hrs>=24?`Oldest has waited ${n(Math.floor(hrs/24),'day')}.`:'Students are waiting for their course code.',to:'/admin/payments'});}
  const codes=d.codes.filter(c=>!c.redeemed_at&&!c.revoked_at&&Date.parse(c.expires_at)>now&&Date.parse(c.expires_at)-now<=3*DAY).length;
  if(legacyPayments&&codes)t.push({id:'codes',priority:2,title:`${n(codes,'unused code')} expire within 3 days`,detail:'Remind the student, or replace the code if it was lost.',to:'/admin/codes'});
  const ending=d.enrollments.filter(e=>!e.revoked_at&&Date.parse(e.expires_at)>now&&Date.parse(e.expires_at)-now<=7*DAY).length;
  if(ending)t.push({id:'access',priority:3,title:`${n(ending,'student')}’ access ends within 7 days`,detail:'Extend access in the student profile if they have renewed on Page or Viber.',to:'/admin/students'});
  const drafts=d.lessons.filter(l=>l.status!=='published'&&l.video_status==='ready').length;
  if(drafts)t.push({id:'lessons',priority:3,title:`${n(drafts,'lesson')} ready but not published`,detail:'Watch the preview, then publish when ready.',to:'/admin/courses'});
  return t.sort((a,b)=>a.priority-b.priority);
}
export function friendlyAdminError(e:unknown):string{
  const m=(e instanceof Error?e.message:'').toLowerCase();
  if(!m)return 'Something went wrong. Nothing was changed. Please try again.';
  if(m.includes('jwt')||m.includes('auth')||m.includes('sign in'))return 'Your sign-in expired. Please sign in again and retry.';
  if(m.includes('permission')||m.includes('denied')||m.includes('admin'))return 'Your account is not allowed to do this.';
  if(m.includes('fetch')||m.includes('network'))return 'Connection problem. Check your internet and try again.';
  return e instanceof Error?e.message:'Something went wrong. Please try again.';
}
