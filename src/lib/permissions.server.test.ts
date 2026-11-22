import { describe, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn(), setResponseStatus: vi.fn() }));
import { requirePermission, readAccess } from './permissions.server';
import { DENIED_ACCESS } from './permissions';
describe('server permission boundaries', () => {
  it('denied new RPC never falls back to legacy admin', async () => { const rpc = vi.fn().mockResolvedValue({ data: false, error: null }); await expect(requirePermission({ rpc }, 'old-admin', 'payments.review')).rejects.toThrow('Permission denied'); expect(rpc).toHaveBeenCalledTimes(1); });
  it('network failure never falls back to legacy admin', async () => { const rpc = vi.fn().mockResolvedValue({ data: true, error: { code: 'NETWORK' } }); await expect(requirePermission({ rpc }, 'old-admin', 'payments.review')).rejects.toThrow('Permission denied'); expect(rpc).toHaveBeenCalledTimes(1); });
  it('only absent pre-cutover RPC permits old ordinary admin guard', async () => { const rpc = vi.fn().mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' } }).mockResolvedValueOnce({ data: true, error: null }); await requirePermission({ rpc }, 'old-admin', 'courses.manage'); expect(rpc).toHaveBeenLastCalledWith('has_role', { _user_id: 'old-admin', _role: 'admin' }); });
  it('missing new RPC never unlocks staff management', async () => { const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST202' } }); await expect(requirePermission({ rpc }, 'old-admin', 'staff.manage')).rejects.toThrow('Permission denied'); expect(rpc).toHaveBeenCalledTimes(1); });
  it('snapshot false permissions do not inherit admin access', async () => { const rpc = vi.fn().mockResolvedValue({ data: { ...DENIED_ACCESS, configured: true, active: true }, error: null }); expect(await readAccess({ rpc }, 'old-admin')).toMatchObject({ permissions: [], superAdmin: false }); expect(rpc).toHaveBeenCalledTimes(1); });
});
