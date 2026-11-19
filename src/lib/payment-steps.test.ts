import { describe, it, expect } from 'vitest';
import { studentOrderStatus, amountMismatch, redeemErrorMessage } from './payment-steps';
describe('payment steps',()=>{
  it('pending never promises access',()=>{expect(studentOrderStatus('pending').label).toBe('Waiting for review');});
  it('approved points to redeem',()=>{expect(studentOrderStatus('approved').next).toMatch(/Redeem code/);});
  it('rejected invites resubmission',()=>{expect(studentOrderStatus('rejected').label).toBe('Not approved');});
  it('flags amount different from price',()=>{expect(amountMismatch(50000,75000)).toBe(true);expect(amountMismatch(75000,75000)).toBe(false);expect(amountMismatch(1,null)).toBe(false);});
  it('maps attempt-limit errors to plain text',()=>{expect(redeemErrorMessage('Code unavailable or attempt limit reached')).toMatch(/could not be used/);});
});
import { approvedOrderAction } from './payment-steps';
describe('approved order action',()=>{
  const now=Date.parse('2026-11-19T00:00:00Z');const enr=(o:Partial<{expires_at:string;revoked_at:string|null}>)=>[{id:'e',course_id:'c',source_code:'k',expires_at:'2026-12-01T00:00:00Z',revoked_at:null,...o}];
  it('pending has no action',()=>expect(approvedOrderAction({id:'o',status:'pending'},{},[],now).kind).toBe('none'));
  it('rejected has no action',()=>expect(approvedOrderAction({id:'o',status:'rejected'},{},[],now).kind).toBe('none'));
  it('approved, unredeemed code keeps Redeem',()=>expect(approvedOrderAction({id:'o',status:'approved'},{o:{redeemed:false,codeId:'k'}},[],now).kind).toBe('redeem'));
  it('redeemed with active access goes to course',()=>expect(approvedOrderAction({id:'o',status:'approved'},{o:{redeemed:true,codeId:'k'}},enr({}),now).kind).toBe('go'));
  it('redeemed but expired shows ended',()=>expect(approvedOrderAction({id:'o',status:'approved'},{o:{redeemed:true,codeId:'k'}},enr({expires_at:'2026-11-01T00:00:00Z'}),now)).toEqual({kind:'ended',reason:'expired'}));
  it('redeemed but revoked shows ended',()=>expect(approvedOrderAction({id:'o',status:'approved'},{o:{redeemed:true,codeId:'k'}},enr({revoked_at:'2026-11-10T00:00:00Z'}),now)).toEqual({kind:'ended',reason:'revoked'}));
  it('approval alone never means redeemable when status unknown',()=>{expect(approvedOrderAction({id:'o',status:'approved'},null,[],now).kind).toBe('unknown');expect(approvedOrderAction({id:'o',status:'approved'},{},[],now).kind).toBe('unknown');});
});
