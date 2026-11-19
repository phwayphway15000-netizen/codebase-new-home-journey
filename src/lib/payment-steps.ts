// Plain-language payment status copy for students and admins. Display only; never decides access.
export type OrderStatus='pending'|'approved'|'rejected'|string;
export function studentOrderStatus(status:OrderStatus):{label:string;next:string}{
  if(status==='pending')return {label:'Waiting for review',next:'The academy team will check your receipt. You will receive a course code after approval.'};
  if(status==='approved')return {label:'Approved',next:'Enter the course code the academy sends you on the Redeem code page.'};
  if(status==='rejected')return {label:'Not approved',next:'Read the reason below, then submit a new receipt if needed.'};
  return {label:'Status unavailable',next:'Contact support if this does not change.'};
}
export function amountMismatch(amount:number,price:number|null|undefined):boolean{return typeof price==='number'&&amount!==price;}
export function redeemErrorMessage(raw:string|undefined):string{
  const m=(raw??'').toLowerCase();
  if(m.includes('attempt')||m.includes('unavailable'))return 'This code could not be used. Check the code carefully, or wait a few minutes and try again. If it still fails, contact support.';
  if(m.includes('sign')||m.includes('auth'))return 'Please sign in again, then enter your code.';
  return 'We could not check this code right now. Please try again.';
}

type Enr={id:string;course_id:string;source_code:string|null;expires_at:string;revoked_at:string|null};
export type OrderAction={kind:'none'}|{kind:'redeem'}|{kind:'go'}|{kind:'ended';reason:'expired'|'revoked'}|{kind:'unknown'};
// Display only. Redemption is never inferred from approval: it comes from the server code status for this order.
export function approvedOrderAction(order:{id:string;status:string},codeStatus:Record<string,{redeemed:boolean;codeId:string}>|null|undefined,enrollments:Enr[],now=Date.now()):OrderAction{
  if(order.status!=='approved')return {kind:'none'};
  if(!codeStatus)return {kind:'unknown'};
  const c=codeStatus[order.id];
  if(!c)return {kind:'unknown'};
  if(!c.redeemed)return {kind:'redeem'};
  const e=enrollments.find(e=>e.source_code===c.codeId);
  if(!e)return {kind:'unknown'};
  if(e.revoked_at)return {kind:'ended',reason:'revoked'};
  if(Date.parse(e.expires_at)<=now)return {kind:'ended',reason:'expired'};
  return {kind:'go'};
}
