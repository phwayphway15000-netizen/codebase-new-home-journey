import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { DENIED_ACCESS, type Access } from '@/lib/permissions';
import { PermissionGate } from './PermissionGate';

const state = vi.hoisted(() => ({ data: undefined as Access | undefined, isPending: true, isFetching: false, isError: false }));
vi.mock('@tanstack/react-query', async importOriginal => ({ ...await importOriginal<typeof import('@tanstack/react-query')>(), useQuery: () => state }));

describe('permission gate isolated TEST contexts, never genuine session E2E', () => {
  it('preserves an unsaved draft across background polling but fails closed on refresh failure', () => {
    state.data = { ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions: ['cms.manage'] }; state.isPending = false; state.isFetching = false; state.isError = false;
    function Draft() { const [value, setValue] = useState(''); return <input aria-label="Draft" value={value} onChange={e => setValue(e.target.value)} />; }
    const cache = new QueryClient();
    const content = () => <QueryClientProvider client={cache}><PermissionGate permission="cms.manage"><Draft /></PermissionGate></QueryClientProvider>;
    const view = render(content());
    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'Unsaved TEST draft' } });
    state.isFetching = true; view.rerender(content());
    expect(screen.getByLabelText('Draft')).toHaveValue('Unsaved TEST draft');
    state.isFetching = false; view.rerender(content());
    expect(screen.getByLabelText('Draft')).toHaveValue('Unsaved TEST draft');
    state.isError = true; view.rerender(content());
    expect(screen.queryByLabelText('Draft')).toBeNull();
    state.isError = false;
  });
  it('does not render protected content while authorization is unresolved', () => {
    state.data = undefined; state.isPending = true; state.isFetching = false;
    render(<QueryClientProvider client={new QueryClient()}><PermissionGate permission="cms.manage"><p>Private CMS</p></PermissionGate></QueryClientProvider>);
    expect(screen.queryByText('Private CMS')).toBeNull();
  });
  it('only grants the requested page and hides it on revocation', () => {
    state.data = { ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions: ['cms.manage'] }; state.isPending = false; state.isFetching = false;
    const content = <QueryClientProvider client={new QueryClient()}><PermissionGate permission="cms.manage"><p>Private CMS</p></PermissionGate></QueryClientProvider>;
    const view = render(content);
    expect(screen.getByText('Private CMS')).toBeInTheDocument();
    state.data = { ...state.data, version: 1, permissions: ['progress.view'] };
    view.rerender(content);
    // A new element forces a render, matching the query observer update.
    view.rerender(<QueryClientProvider client={new QueryClient()}><PermissionGate permission="cms.manage"><p>Private CMS</p></PermissionGate></QueryClientProvider>);
    expect(screen.queryByText('Private CMS')).toBeNull();
    expect(screen.getByText('Access unavailable')).toBeInTheDocument();
  });
});