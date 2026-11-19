import { describe, it, expect } from 'vitest';
import { studentOrderStatus, amountMismatch, redeemErrorMessage } from './payment-steps';
describe('payment steps',()=>{
  it('pending never promises access',()=>{expect(studentOrderStatus('pending').label).toBe('Waiting for review');});
  it('approved points to redeem',()=>{expect(studentOrderStatus('approved').next).toMatch(/Redeem code/);});
  it('rejected invites resubmission',()=>{expect(studentOrderStatus('rejected').label).toBe('Not approved');});
  it('flags amount different from price',()=>{expect(amountMismatch(50000,75000)).toBe(true);expect(amountMismatch(75000,75000)).toBe(false);expect(amountMismatch(1,null)).toBe(false);});
  it('maps attempt-limit errors to plain text',()=>{expect(redeemErrorMessage('Code unavailable or attempt limit reached')).toMatch(/could not be used/);});
});
