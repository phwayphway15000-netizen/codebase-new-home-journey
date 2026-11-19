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
