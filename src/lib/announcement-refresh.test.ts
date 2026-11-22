import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ callback: null as (() => void) | null, send: vi.fn(), remove: vi.fn(), create: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  channel: () => {
    mock.create();
    const channel = { on: (_type: string, _filter: unknown, callback: () => void) => { mock.callback = callback; return channel; }, subscribe: () => channel, send: mock.send };
    return channel;
  }, removeChannel: mock.remove,
} }));
import { notifyAnnouncementRefresh, subscribeAnnouncementRefresh } from './announcement-refresh';
beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); mock.send.mockResolvedValue('ok'); });
afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); });
describe('data-free refresh hints', () => {
  it('shares one room during overlapping outlet lifetimes and cleans up after last subscriber', () => {
    const a = vi.fn(), b = vi.fn();
    const leaveA = subscribeAnnouncementRefresh(a), leaveB = subscribeAnnouncementRefresh(b);
    expect(mock.create).toHaveBeenCalledTimes(1);
    mock.callback?.(); expect(a).toHaveBeenCalledTimes(1); expect(b).toHaveBeenCalledTimes(1);
    leaveA(); vi.runAllTimers(); expect(mock.remove).not.toHaveBeenCalled();
    mock.callback?.(); expect(a).toHaveBeenCalledTimes(1); expect(b).toHaveBeenCalledTimes(2);
    leaveB(); vi.runAllTimers(); expect(mock.remove).toHaveBeenCalledTimes(1);
  });
  it('sends no identity, content or receipt in the refresh hint', async () => {
    const leave = subscribeAnnouncementRefresh(vi.fn());
    await notifyAnnouncementRefresh();
    expect(mock.send).toHaveBeenCalledWith({ type: 'broadcast', event: 'refresh', payload: {} });
    leave();
  });
  it('failed refresh delivery never changes a successful save into an error', async () => {
    const leave = subscribeAnnouncementRefresh(vi.fn()); mock.send.mockRejectedValue(new Error('offline'));
    await expect(notifyAnnouncementRefresh()).resolves.toBeUndefined(); leave();
  });
});