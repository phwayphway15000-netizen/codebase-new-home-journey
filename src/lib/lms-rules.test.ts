import { describe, expect, it } from 'vitest';
import { accessStatus, canRegisterDevice, courseSchema, hasActiveAccess, MAX_DEVICES, validateReceipt } from './lms-rules';
import { SLIDE_COUNT, SLIDE_INTERVAL_MS } from './carousel-rules';
describe('Linear LMS rules', () => {
  it('allows two registered devices but rejects a third', () => {
    expect(MAX_DEVICES).toBe(2); expect(canRegisterDevice(1)).toBe(true); expect(canRegisterDevice(2)).toBe(false);
  });
  it('rotates three promotion slides every six seconds', () => {
    expect(SLIDE_COUNT).toBe(3); expect(SLIDE_INTERVAL_MS).toBe(6000);
  });
  it('denies expired and revoked course access', () => {
    const now = Date.parse('2026-11-13T00:00:00Z');
    expect(hasActiveAccess({ expires_at: '2026-11-14T00:00:00Z', revoked_at: null }, now)).toBe(true);
    expect(hasActiveAccess({ expires_at: '2026-11-13T00:00:00Z', revoked_at: null }, now)).toBe(false);
    expect(hasActiveAccess({ expires_at: '2026-11-14T00:00:00Z', revoked_at: '2026-11-12T00:00:00Z' }, now)).toBe(false);
  });
  it('access wording: revocation wins over a future end date; expired names its past date; active keeps its date', () => {
    const now = Date.parse('2026-11-13T00:00:00Z'), day = (iso: string) => iso.slice(0, 10);
    expect(accessStatus({ expires_at: '2027-01-01T00:00:00Z', revoked_at: '2026-11-12T00:00:00Z' }, now, day)).toEqual({ state: 'revoked', label: 'Access revoked' });
    expect(accessStatus({ expires_at: '2026-01-01T00:00:00Z', revoked_at: '2026-11-12T00:00:00Z' }, now, day)).toEqual({ state: 'revoked', label: 'Access revoked' });
    expect(accessStatus({ expires_at: '2026-11-13T00:00:00Z', revoked_at: null }, now, day)).toEqual({ state: 'expired', label: 'Access expired on 2026-11-13' });
    expect(accessStatus({ expires_at: '2026-11-14T00:00:00Z', revoked_at: null }, now, day)).toEqual({ state: 'active', label: 'Access until 2026-11-14' });
  });
  it('does not accept negative MMK prices or zero access days', () => {
    const c = {slug:'test', title:'Test', description:'', category:'AI', thumbnail:'', price_mmk:0, access_days:1, status:'draft'};
    expect(courseSchema.safeParse(c).success).toBe(true);
    expect(courseSchema.safeParse({...c,price_mmk:-1}).success).toBe(false);
    expect(courseSchema.safeParse({...c,access_days:0}).success).toBe(false);
  });
  it('accepts only bounded image or PDF receipts', () => {
    expect(validateReceipt({size:100,type:'image/png'})).toBe(true);
    expect(validateReceipt({size:11*1024*1024,type:'image/png'})).toBe(false);
    expect(validateReceipt({size:100,type:'text/html'})).toBe(false);
  });
});