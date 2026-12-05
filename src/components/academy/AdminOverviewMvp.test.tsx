// Rendered TEST contexts with mocked access results and made-up records; never a genuine signed-in admin session.
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ admin: null as unknown }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => vi.fn(), createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: () => vi.fn() }; return b; } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }), useSuspenseQuery: () => ({ data: m.admin }), queryOptions: (v: unknown) => v }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ to, children, params: _p, search: _s, ...rest }: any) => <a href={to} {...rest}>{children}</a> }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./Workspace', async () => { const real = await vi.importActual<typeof import('./Workspace')>('./Workspace'); return { ...real, Workspace: ({ children, title }: any) => <main><h1>{title}</h1>{children}</main> }; });
vi.mock('./GrantAccess', () => ({ GrantAccessPanel: () => <section aria-label="Grant access by email" data-testid="grant-panel"><h2>Grant access by email</h2><button type="button">Grant access</button></section> }));
vi.mock('./BunnyConnection', () => ({ BunnyConnection: () => null }));
vi.mock('./BunnySecurity', () => ({ BunnySecurity: () => null }));
import { AdminOverview } from './AdminPages';
import { MVP } from '@/lib/mvp';
import { DENIED_ACCESS, type Access, type StaffPermission } from '@/lib/permissions';

const superAdmin: Access = { ...DENIED_ACCESS, configured: true, active: true, superAdmin: true };
const staff = (permissions: StaffPermission[]): Access => ({ ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions });
const soon = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
// Made-up records that would have produced every old payment figure and task.
const legacy = { orders: [{ id: 'o1', status: 'pending', amount_mmk: 75000, created_at: '2026-11-01T00:00:00Z' }, { id: 'o2', status: 'approved', amount_mmk: 123456, created_at: '2026-11-01T00:00:00Z' }], codes: [{ id: 'k1', expires_at: soon(1), redeemed_at: null, revoked_at: null }] };
const data = (access: Access, extra: object = {}) => ({ access, courses: [{ id: 'c1', status: 'published' }], modules: [], lessons: [], students: [{ id: 's1' }, { id: 's2' }], enrollments: [], devices: [], cms: [], settings: [], codes: [], orders: [], audit: [{ id: 'a1', action: 'grant.created', created_at: '2026-12-01T00:00:00Z' }], ...extra });
const show = (access: Access, extra: object = {}) => { m.admin = data(access, extra); return render(<AdminOverview />); };
const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
afterEach(() => { MVP.legacyPayments = false; MVP.overviewActivity = false; });

describe('admin Overview for the MVP', () => {
  it('shows only Students and Published courses; no payment or revenue figure even when such records exist', () => {
    show(superAdmin, legacy);
    const figures = screen.getByRole('region', { name: 'Academy figures' });
    expect([...figures.children].map(c => c.textContent)).toEqual(['Students2', 'Published courses1']);
    expect(figures.className).toContain('grid-cols-2'); expect(figures.className).not.toContain('grid-cols-4');
    const page = document.body.textContent ?? '';
    for (const hidden of [/pending payments/i, /approved revenue/i, /123,456/, /MMK/]) expect(page).not.toMatch(hidden);
  });
  it('puts Grant access by email first: straight after the page heading and before the figures and the to-do list', () => {
    show(superAdmin);
    const panel = screen.getByTestId('grant-panel'); const main = screen.getByRole('main');
    expect(main.children[0]!.tagName).toBe('H1'); expect(main.children[1]!.contains(panel)).toBe(true);
    expect(within(panel).getByRole('heading', { name: 'Grant access by email' })).toBeTruthy();
    expect(before(panel, screen.getByRole('region', { name: 'Academy figures' }))).toBe(true); expect(before(panel, screen.getByRole('heading', { name: 'To do today' }))).toBe(true);
    expect(screen.getByRole('link', { name: /Open Students & Access/ }).getAttribute('href')).toBe('/admin/students');
  });
  it.each<[string, Access, boolean]>([
    ['Super Admin', superAdmin, true], ['staff with enrollments.manage', staff(['dashboard.view', 'enrollments.manage']), true],
    ['staff who only view students', staff(['dashboard.view', 'students.view']), false], ['staff with every other permission', staff(['dashboard.view', 'students.view', 'courses.view', 'courses.manage', 'lessons.manage', 'orders.view', 'payments.review', 'cms.manage', 'progress.view', 'reports.view', 'announcements.manage']), false],
  ])('the grant section is offered to %s: %s', (_n, access, allowed) => {
    show(access); expect(!!screen.queryByTestId('grant-panel')).toBe(allowed); expect(!!screen.queryByRole('link', { name: /Open Students & Access/ })).toBe(allowed);
  });
  it('never shows raw activity, even to a Super Admin', () => {
    show(superAdmin); expect(screen.queryByRole('heading', { name: 'Recent activity' })).toBeNull(); expect(document.body.textContent).not.toMatch(/grant \/ created|grant\.created/);
  });
  it('To do today drops receipt and code tasks even with data and full rights, and keeps access and lesson tasks', () => {
    show(superAdmin, { ...legacy, enrollments: [{ id: 'e1', user_id: 's1', course_id: 'c1', expires_at: soon(2), revoked_at: null }], lessons: [{ id: 'l1', status: 'draft', video_status: 'ready' }] });
    const todo = screen.getByRole('region', { name: 'To do today' });
    expect(within(todo).getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/admin/students', '/admin/courses']);
    expect(todo.textContent).not.toMatch(/receipt|code|payment/i);
    expect(document.querySelector('a[href="/admin/payments"],a[href="/admin/codes"]')).toBeNull();
  });
  it('To do today shows its empty state when only old payment and code records exist', () => {
    show(staff(['dashboard.view', 'orders.view', 'payments.review', 'enrollments.manage']), legacy);
    expect(within(screen.getByRole('region', { name: 'To do today' })).getByText('Nothing needs attention right now.')).toBeTruthy(); expect(document.querySelector('a[href="/admin/payments"],a[href="/admin/codes"]')).toBeNull();
  });
  it('the hidden areas are kept, not deleted: switching the MVP flags back on restores them', () => {
    MVP.legacyPayments = true; MVP.overviewActivity = true; show(superAdmin, legacy);
    expect(screen.getByText('Pending payments')).toBeTruthy(); expect(screen.getByText('123,456 MMK')).toBeTruthy(); expect(screen.getByRole('heading', { name: 'Recent activity' })).toBeTruthy();
    expect(document.querySelector('a[href="/admin/payments"]')).toBeTruthy(); expect(document.querySelector('a[href="/admin/codes"]')).toBeTruthy();
  });
});
