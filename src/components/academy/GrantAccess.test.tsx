import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ list: vi.fn(), grant: vi.fn(), update: vi.fn(), cancel: vi.fn(), history: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/access-grants.functions', () => ({ listAccessGrants: m.list, grantAccessByEmail: m.grant, updatePendingGrant: m.update, cancelPendingGrant: m.cancel, listGrantHistory: m.history }));
import { GrantAccessPanel, GrantHistory } from './GrantAccess';
const course = '11111111-1111-4111-8111-111111111111', gid = '22222222-2222-4222-8222-222222222222';
const pendingRow = { id: gid, email: 'wrnog@example.test', courseId: course, type: 'paid', note: 'INTERNAL KPay 30000', phone: '', status: 'pending', grantedBy: 'QA Staff', createdAt: '2026-12-01T00:00:00Z' };
const write = vi.fn();
function show() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><GrantAccessPanel /></QueryClientProvider>); }
beforeEach(() => { vi.clearAllMocks(); write.mockResolvedValue(undefined); Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true }); m.list.mockResolvedValue({ grants: [pendingRow], courses: [{ id: course, title: 'AI Marketing Strategy', days: 30 }] }); });
afterEach(cleanup);
const open = async () => { await screen.findByText('wrnog@example.test'); fireEvent.click(screen.getByRole('button', { name: 'Grant access' })); return within(screen.getByRole('dialog')); };
it('paid grant without a payment note is blocked before any request', async () => {
  show(); const d = await open();
  fireEvent.change(d.getByLabelText('Student email'), { target: { value: ' New@Example.test ' } });
  fireEvent.click(d.getByRole('button', { name: 'Grant access' }));
  expect(await d.findByRole('alert')).toHaveTextContent('payment note'); expect(m.grant).not.toHaveBeenCalled();
});
it('sends the normalized email and shows a pending result whose Viber reply excludes the internal note', async () => {
  m.grant.mockResolvedValue({ outcome: 'pending', email: 'new@example.test', days: 30 });
  show(); const d = await open();
  fireEvent.change(d.getByLabelText('Student email'), { target: { value: ' New@Example.test ' } });
  fireEvent.change(d.getByLabelText(/^Payment note/), { target: { value: 'INTERNAL KPay 30000' } });
  fireEvent.click(d.getByRole('button', { name: 'Grant access' }));
  await waitFor(() => expect(m.grant).toHaveBeenCalledWith({ data: { email: 'new@example.test', courseId: course, type: 'paid', note: 'INTERNAL KPay 30000', phone: '' } }));
  expect(await d.findByText('Saved as pending')).toBeInTheDocument();
  fireEvent.click(d.getByRole('button', { name: 'Copy Viber reply' }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  const text = write.mock.calls[0]![0] as string; expect(text).toContain('new@example.test'); expect(text).toContain('/auth'); expect(text).not.toContain('INTERNAL');
});
it('duplicate access shows a warning and keeps the form open', async () => {
  m.grant.mockResolvedValue({ outcome: 'conflict', active: true, expiresAt: '2027-01-01T00:00:00Z' });
  show(); const d = await open();
  fireEvent.change(d.getByLabelText('Student email'), { target: { value: 'has@example.test' } });
  fireEvent.click(d.getByRole('radio', { name: 'Free / Gift / Test' }));
  fireEvent.click(d.getByRole('button', { name: 'Grant access' }));
  expect(await d.findByRole('alert')).toHaveTextContent('Nothing was changed'); expect(d.getByLabelText('Student email')).toHaveValue('has@example.test');
});
it('a wrong pending email can be corrected, and cancelling needs confirmation', async () => {
  m.update.mockResolvedValue({ outcome: 'updated', email: 'wrong@example.test', accountExists: false }); m.cancel.mockResolvedValue({ outcome: 'cancelled' });
  show(); await screen.findByText('wrnog@example.test');
  fireEvent.click(screen.getByRole('button', { name: 'Edit' })); const d = within(screen.getByRole('dialog'));
  expect(d.getByLabelText(/^Course/)).toBeDisabled();
  fireEvent.change(d.getByLabelText('Student email'), { target: { value: 'Wrong@example.test' } });
  fireEvent.click(d.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(m.update).toHaveBeenCalledWith({ data: { id: gid, email: 'wrong@example.test', type: 'paid', note: 'INTERNAL KPay 30000', phone: '' } }));
  fireEvent.click(await d.findByRole('button', { name: 'Done' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel grant' })); expect(m.cancel).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'Yes, cancel grant' }));
  await waitFor(() => expect(m.cancel).toHaveBeenCalledWith({ data: { id: gid } }));
});
it('editing a pending grant to a verified existing email gives a sign-in reply, not a create-account reply', async () => {
  m.update.mockResolvedValue({ outcome: 'updated', email: 'real@example.test', accountExists: true });
  show(); await screen.findByText('wrnog@example.test');
  fireEvent.click(screen.getByRole('button', { name: 'Edit' })); const d = within(screen.getByRole('dialog'));
  fireEvent.change(d.getByLabelText('Student email'), { target: { value: 'real@example.test' } });
  fireEvent.click(d.getByRole('button', { name: 'Save changes' }));
  fireEvent.click(await d.findByRole('button', { name: 'Copy Viber reply' }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  const text = write.mock.calls[0]![0] as string; expect(text).toContain('Sign in at'); expect(text).not.toMatch(/create an account/i);
});
it('history lists activated paid grants with note, phone, course, staff and times, read-only, with search and paging', async () => {
  const row = (i: number, over: object = {}) => ({ id: `row-${i}`, email: `paid${i}@example.test`, course: 'AI Coding', type: 'paid', note: 'KPay 30000 ref 123', phone: '0912345', status: 'activated', grantedBy: 'QA Staff', createdAt: '2026-12-01T03:00:00Z', resolvedAt: '2026-12-01T03:00:00Z', resolvedBy: 'QA Staff', editedAt: null, ...over });
  m.history.mockResolvedValue({ total: 26, page: 0, pageSize: 25, rows: [row(1), row(2, { status: 'cancelled', type: 'free', note: '' }), row(3, { status: 'conflict' }), row(4, { status: 'pending' })] });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><GrantHistory /></QueryClientProvider>);
  const list = within(await screen.findByRole('list', { name: 'Grant history' }));
  expect(list.getByText('paid1@example.test')).toBeInTheDocument(); expect(list.getAllByText(/Payment note \(staff-entered\): KPay 30000 ref 123 · Phone: 0912345/).length).toBe(3);
  for (const label of ['Activated', 'Cancelled', 'Not applied', 'Pending']) expect(list.getByText(label)).toBeInTheDocument();
  expect(list.getAllByText(/by QA Staff/).length).toBe(4); expect(screen.getByText("Staff enter payment notes manually. Verify payments against your bank or wallet statement.")).toBeInTheDocument();
  expect(list.queryByRole('button')).toBeNull();
  fireEvent.change(screen.getByLabelText('Search grant history'), { target: { value: ' KPay,(x) ' } }); fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(m.history).toHaveBeenLastCalledWith({ data: { search: 'kpayx', status: 'all', type: 'all', page: 0 } }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(m.history).toHaveBeenLastCalledWith({ data: { search: 'kpayx', status: 'all', type: 'all', page: 1 } }));
});
