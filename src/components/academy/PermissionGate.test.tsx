import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { DENIED_ACCESS, type Access } from '@/lib/permissions';
import { PermissionGate } from './PermissionGate';

const state = vi.hoisted(() => ({ data: undefined as Access | undefined, isPending: true, isFetching: false }));
vi.mock('@tanstack/react-query', async importOriginal => ({ ...await importOriginal<typeof import('@tanstack/react-query')>(), useQuery: () => state }));

describe('permission gate isolated TEST contexts, never genuine session E2E', () => {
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