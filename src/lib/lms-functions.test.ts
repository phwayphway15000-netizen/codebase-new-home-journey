import { beforeEach, describe, expect, it, vi } from 'vitest';

// Execute handlers with isolated clients; never call Cloud or its live transactions.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
    return builder;
  },
}));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn(), setResponseStatus: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
const privileged = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: privileged }));
import { getAdmin, getStudent, registerDevice, getLearning, redeemCode } from './lms.functions';

// The RPC wrappers are replaced by handlers above; types describe production calls.
const handler = (fn: unknown) => fn as (args: { data?: unknown; context: unknown }) => Promise<any>;
function readClient(rows: Record<string, unknown[]>) {
  const from = vi.fn((table: string) => {
    const chain: any = { data: rows[table] ?? [], error: null };
    for (const name of ['select', 'eq', 'order', 'is', 'limit']) chain[name] = vi.fn(() => chain);
    chain.single = vi.fn(() => ({ data: rows[table]?.[0] ?? null, error: null }));
    chain.maybeSingle = chain.single;
    return chain;
  });
  return { from, rpc: vi.fn().mockResolvedValue({data:{configured:true,active:true,superAdmin:false,staff:false,permissions:[],version:0},error:null}) };
}

describe('protected handler contracts with mock clients', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it('denies student admin reads before any table or privileged client access', async () => {
    const db = readClient({}); db.rpc.mockResolvedValue({ data: {configured:true,active:true,superAdmin:false,staff:false,permissions:[],version:0}, error: null });
    await expect(handler(getAdmin)({ context: { supabase: db, userId: 'student' } })).rejects.toThrow('Permission denied');
    expect(db.from).not.toHaveBeenCalled(); expect(privileged.from).not.toHaveBeenCalled();
    expect(db.rpc).toHaveBeenCalledWith('lms_access_snapshot');
  });
  it('fails closed on role lookup errors even if a truthy result is returned', async () => {
    const db = readClient({}); db.rpc.mockResolvedValue({ data: true, error: { message: 'unavailable' } });
    await expect(handler(getAdmin)({ context: { supabase: db, userId: 'student' } })).rejects.toThrow('Permission denied');
    expect(privileged.from).not.toHaveBeenCalled();
  });
  it('rejects missing device session before hashing or calling the database', async () => {
    const db = readClient({});
    await expect(handler(registerDevice)({ data: { token: 'a'.repeat(36), name: 'Browser' }, context: { supabase: db, claims: {} } })).rejects.toThrow('Sign in again');
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it('projects only current-session flags, never raw session IDs or device hashes', async () => {
    const db = readClient({ profiles: [{ id: 'owner' }], registered_devices: [
      { id: 'old', session_id: 'old-session', revoked_at: null },
      { id: 'removed', session_id: 'current-session', revoked_at: '2026-11-13' },
    ] });
    const result = await handler(getStudent)({ context: { supabase: db, userId: 'owner', claims: { session_id: 'current-session' } } });
    expect(result.deviceSession).toBe('revoked');
    expect(result.devices).toEqual([{ id: 'old', revoked_at: null, current_session: false }, { id: 'removed', revoked_at: '2026-11-13', current_session: true }]);
    for (const call of db.from.mock.results) expect(call.value.eq).toHaveBeenCalledWith(expect.any(String), 'owner');
  });
  it('playback checking never registers a browser implicitly', async () => {
    const db = readClient({});
    await expect(handler(getLearning)({ data: { courseId: 'course', token: 'a'.repeat(36) }, context: { supabase: db, userId: 'owner', claims: { session_id: 'session' } } })).rejects.toThrow('Register this device');
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it('returns first redemption success without privileged recovery reads', async () => {
    const db=readClient({});db.rpc.mockResolvedValue({data:'enrollment',error:null});
    expect(await handler(redeemCode)({data:{code:'AMA-TEST-CODE-123456'},context:{supabase:db,userId:'owner'}})).toEqual({id:'enrollment',alreadyRedeemed:false});
    expect(privileged.from).not.toHaveBeenCalled();
  });
  it('recovers only the callers exact used code and original active enrollment without additional writes', async () => {
    const codes=readClient({redeem_codes:[{id:'used-code',course_id:'strategy',redeemed_at:'2026-11-16',revoked_at:null}]});privileged.from.mockImplementation(codes.from);
    const db=readClient({enrollments:[{id:'enrollment',expires_at:'2099-12-16',revoked_at:null}]});db.rpc.mockResolvedValue({data:null,error:null});
    expect(await handler(redeemCode)({data:{code:'AMA-TEST-CODE-123456'},context:{supabase:db,userId:'owner'}})).toEqual({id:'enrollment',alreadyRedeemed:true});
    const codeChain=codes.from.mock.results[0]?.value;
    expect(codeChain.eq).toHaveBeenCalledWith('code_hash',expect.stringMatching(/^[a-f0-9]{64}$/));
    expect(codeChain.eq).toHaveBeenCalledWith('assigned_to','owner');expect(codeChain.eq).toHaveBeenCalledWith('redeemed_by','owner');
    const accessChain=db.from.mock.results[0]?.value;
    expect(accessChain.eq).toHaveBeenCalledWith('user_id','owner');expect(accessChain.eq).toHaveBeenCalledWith('course_id','strategy');expect(accessChain.eq).toHaveBeenCalledWith('source_code','used-code');
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['unknown or other-user code',null,{id:'enrollment',expires_at:'2099-12-16',revoked_at:null}],
    ['unused code',{id:'code',course_id:'strategy',redeemed_at:null,revoked_at:null},null],
    ['revoked code',{id:'code',course_id:'strategy',redeemed_at:'2026-11-16',revoked_at:'2026-11-16'},null],
    ['missing original enrollment',{id:'code',course_id:'strategy',redeemed_at:'2026-11-16',revoked_at:null},null],
    ['expired access',{id:'code',course_id:'strategy',redeemed_at:'2026-11-16',revoked_at:null},{id:'enrollment',expires_at:'2000-12-16',revoked_at:null}],
    ['revoked access',{id:'code',course_id:'strategy',redeemed_at:'2026-11-16',revoked_at:null},{id:'enrollment',expires_at:'2099-12-16',revoked_at:'2026-11-16'}],
  ])('does not recover %s',async(_label,code,access)=>{
    privileged.from.mockImplementation(readClient({redeem_codes:code?[code]:[]}).from);
    const db=readClient({enrollments:access?[access]:[]});db.rpc.mockResolvedValue({data:null,error:null});
    await expect(handler(redeemCode)({data:{code:'AMA-TEST-CODE-123456'},context:{supabase:db,userId:'owner'}})).rejects.toThrow('Code unavailable');
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });
});