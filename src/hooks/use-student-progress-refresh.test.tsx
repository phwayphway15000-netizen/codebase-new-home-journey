import { act, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { useStudentProgressRefresh } from './use-student-progress-refresh';

function Reentry({ id }: { id?: string }) { useStudentProgressRefresh(id); return null; }
it('refreshes persisted watch positions on entry and visible-tab return without mutations', async () => {
  const client = new QueryClient(); const invalidate = vi.spyOn(client, 'invalidateQueries');
  const view = render(<QueryClientProvider client={client}><Reentry id="fixture" /></QueryClientProvider>);
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['student'], exact: true }));
  const count = invalidate.mock.calls.length;
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(invalidate.mock.calls.length).toBe(count + 1);
  view.unmount(); act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(invalidate.mock.calls.length).toBe(count + 1);
  visibility.mockRestore(); client.clear();
});