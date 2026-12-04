import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { DENIED_ACCESS, routePermissions, type Access, STAFF_PERMISSIONS } from '@/lib/permissions';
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
  it.each([
    ['zero-grant staff', [], false], ['manage-only staff', ['enrollments.manage'], true], ['students-view-only staff', ['students.view'], true], ['unrelated staff', ['cms.manage'], false],
  ] as const)('Students & access route gate: %s', (_n, permissions, allowed) => {
    state.data = { ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions: [...permissions] }; state.isPending = false; state.isError = false;
    const view = render(<QueryClientProvider client={new QueryClient()}><PermissionGate permission={routePermissions('/admin/students')}><p>Students page</p></PermissionGate></QueryClientProvider>);
    expect(!!screen.queryByText('Students page')).toBe(allowed); view.unmount();
  });
  it('manage-only staff stay locked out of Overview, Team and Settings; super admin enters all', () => {
    for (const path of ['/admin', '/admin/team', '/admin/settings', '/admin/students']) for (const superAdmin of [false, true]) {
      state.data = { ...DENIED_ACCESS, configured: true, active: true, staff: !superAdmin, superAdmin, permissions: superAdmin ? [] : ['enrollments.manage'] }; state.isPending = false; state.isError = false;
      const view = render(<QueryClientProvider client={new QueryClient()}><PermissionGate permission={routePermissions(path)}><p>Page body</p></PermissionGate></QueryClientProvider>);
      expect(!!screen.queryByText('Page body')).toBe(superAdmin || path === '/admin/students'); view.unmount();
    }
  });
  it.each([['staff with the Reports permission', ['reports.view'], false, false], ['staff with every staff permission', 'all', false, false], ['Super Admin', [], true, true]] as const)('direct /admin/reports address: %s', (_n, permissions, superAdmin, allowed) => {
    state.data = { ...DENIED_ACCESS, configured: true, active: true, staff: !superAdmin, superAdmin, permissions: permissions === 'all' ? [...STAFF_PERMISSIONS] : [...permissions] }; state.isPending = false; state.isError = false;
    const view = render(<QueryClientProvider client={new QueryClient()}><PermissionGate permission={routePermissions('/admin/reports')}><p>Audit records</p></PermissionGate></QueryClientProvider>);
    expect(!!screen.queryByText('Audit records')).toBe(allowed); if (!allowed) expect(screen.getByText('Access unavailable')).toBeInTheDocument(); view.unmount();
  });
});