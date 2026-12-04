// Rendered TEST contexts with mocked access results; never a genuine signed-in admin session.
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ access: null as unknown, admin: null as unknown, path: '/admin' }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => vi.fn(), createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: () => vi.fn() }; return b; } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn(), cancelQueries: vi.fn(async () => {}), removeQueries: vi.fn(), clear: vi.fn() }), useQuery: () => ({ data: m.access, isPending: false, isError: false, isFetching: false }), useSuspenseQuery: () => ({ data: m.admin }), queryOptions: (v: unknown) => v }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ to, children, params: _p, search: _s, ...rest }: any) => <a href={to} {...rest}>{children}</a>, useNavigate: () => vi.fn(), useRouterState: ({ select }: any) => select({ location: { pathname: m.path } }) }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: vi.fn(async () => ({})) } } }));
vi.mock('./NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('./GrantAccess', () => ({ GrantAccessPanel: () => <div data-testid="grant-panel" /> }));
vi.mock('./BunnyConnection', () => ({ BunnyConnection: () => null }));
vi.mock('./BunnySecurity', () => ({ BunnySecurity: () => null }));
import { Workspace } from './Workspace';
import { AdminOverview, AdminSettings } from './AdminPages';
import { PermissionGate } from './PermissionGate';
import { AdminDenied } from './AdminDenied';
import { DENIED_ACCESS, ROUTE_PERMISSIONS, routePermissions, type Access, type StaffPermission } from '@/lib/permissions';

const superAdmin: Access = { ...DENIED_ACCESS, configured: true, active: true, superAdmin: true };
const staff = (permissions: StaffPermission[]): Access => ({ ...DENIED_ACCESS, configured: true, active: true, staff: true, permissions });
const student: Access = { ...DENIED_ACCESS, configured: true, active: true };
const AUDIT = 'grant.created';
const adminData = (access: Access) => ({ access, courses: [], modules: [], lessons: [], orders: [], students: [], enrollments: [], devices: [], cms: [], settings: [], codes: [], audit: [{ id: 'a1', action: AUDIT, created_at: '2026-12-01T00:00:00Z' }] });
const FOUR = ['Overview', 'Students & Access', 'Courses & Lessons', 'Settings'];
const labels = (name: string) => within(screen.getByRole('navigation', { name })).getAllByRole('link').map(a => a.textContent);
const noLinks = (name: string) => expect(within(screen.getByRole('navigation', { name })).queryAllByRole('link')).toEqual([]);
function shell(access: Access, path = '/admin') { m.access = access; m.path = path; return render(<Workspace admin title="T">body</Workspace>); }
function expectMenus(expected: string[]) { if (expected.length) { expect(labels('Admin navigation')).toEqual(expected); expect(labels('Admin quick navigation')).toEqual(expected); } else { noLinks('Admin navigation'); noLinks('Admin quick navigation'); } }
function signOutReachableOnMobile() {
  const button = screen.getByRole('button', { name: 'Sign out' });
  // The phone bar hides only the desktop menu; nothing between the button and the page shell may be hidden.
  for (let el: HTMLElement | null = button; el && el.tagName !== 'ASIDE'; el = el.parentElement) expect(el.className.split(/\s+/)).not.toContain('hidden');
  expect(button.closest('aside')!.className.split(/\s+/)).not.toContain('hidden');
  expect(button.closest('nav')).toBeNull();
}
beforeEach(() => { m.path = '/admin'; });

describe('admin menu on desktop and phone', () => {
  it('Super Admin sees precisely the four primary items in order, on both menus', () => {
    shell(superAdmin); expectMenus(FOUR);
    expect(within(screen.getByRole('navigation', { name: 'Admin quick navigation' })).getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/admin', '/admin/students', '/admin/courses', '/admin/settings']);
    signOutReachableOnMobile();
  });
  it('legacy admin before cutover still gets Settings but only permitted items', () => { shell({ ...DENIED_ACCESS, legacyAdmin: true }); expectMenus(['Settings']); });
  it.each<[string, StaffPermission[], string[]]>([
    ['enrollments.manage only', ['enrollments.manage'], ['Students & Access']],
    ['cms.manage only', ['cms.manage'], ['Settings']],
    ['reports.view only', ['reports.view'], []],
    ['a typical operations mix', ['dashboard.view', 'students.view', 'courses.view'], ['Overview', 'Students & Access', 'Courses & Lessons']],
  ])('staff with %s sees only the authorized subset and can still sign out', (_n, permissions, expected) => { shell(staff(permissions)); expectMenus(expected); signOutReachableOnMobile(); });
  it('ordinary student gets no admin items in the admin shell and only the two student items in theirs', () => {
    const view = shell(student); expectMenus([]); signOutReachableOnMobile(); view.unmount();
    render(<Workspace title="T">body</Workspace>);
    expect(labels('Student navigation')).toEqual(['My courses', 'All courses']); expect(labels('Student quick navigation')).toEqual(['My courses', 'All courses']); signOutReachableOnMobile();
  });
  it('never lists Payments, Codes, Announcements, Progress, Team, Homepage or Reports as menu items', () => {
    shell(superAdmin); const nav = screen.getByRole('navigation', { name: 'Admin quick navigation' });
    for (const hidden of [/payment/i, /code/i, /announce/i, /progress/i, /team/i, /homepage/i, /report/i]) expect(within(nav).queryByText(hidden)).toBeNull();
  });
  it('shows no admin items while access is still unknown', () => { m.access = undefined; m.path = '/admin'; render(<Workspace admin title="T">body</Workspace>); expectMenus([]); });
  it('marks Settings as current on its sub-pages and offers a way back', () => {
    shell(superAdmin, '/admin/reports');
    expect(within(screen.getByRole('navigation', { name: 'Admin quick navigation' })).getByRole('link', { current: 'page' }).textContent).toBe('Settings');
    expect(screen.getAllByRole('link', { name: 'Settings' }).some(a => a.closest('header'))).toBe(true);
  });
});

describe('Settings cards', () => {
  const cards = () => within(screen.getByRole('navigation', { name: 'Settings sections' })).queryAllByRole('link').map(a => [a.getAttribute('href'), within(a).getAllByText(/./)[0]!.textContent]);
  function settings(access: Access) { m.access = access; m.admin = adminData(access); m.path = '/admin/settings'; render(<AdminSettings />); }
  it('Super Admin gets Homepage, Team and Reports & audit cards plus System and audit history', () => {
    settings(superAdmin);
    expect(cards()).toEqual([['/admin/cms', 'Homepage'], ['/admin/team', 'Team'], ['/admin/reports', 'Reports & audit']]);
    expect(screen.getByRole('heading', { name: 'System' })).toBeTruthy(); expect(screen.getByRole('heading', { name: 'Audit history' })).toBeTruthy(); expect(screen.getAllByText('grant / created').length).toBeGreaterThan(0);
  });
  it('homepage staff get only the Homepage card: no Team, Reports, System form or audit history', () => {
    settings(staff(['cms.manage']));
    expect(cards()).toEqual([['/admin/cms', 'Homepage']]);
    expect(screen.queryByText(/team, reports/i)).toBeNull(); expect(screen.getByText('Sections you can manage.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'System' })).toBeNull(); expect(screen.queryByRole('heading', { name: 'Audit history' })).toBeNull(); expect(screen.queryByText('grant / created')).toBeNull(); expect(screen.queryByRole('button', { name: /save setting/i })).toBeNull();
  });
  it.each<[string, StaffPermission[]]>([['reports.view', ['reports.view']], ['enrollments.manage', ['enrollments.manage']]])('staff with only %s get no cards, no System and no audit data even if rows were present', (_n, permissions) => {
    settings(staff(permissions));
    expect(cards()).toEqual([]); expect(screen.queryByRole('heading', { name: 'System' })).toBeNull(); expect(screen.queryByText('grant / created')).toBeNull(); expect(screen.queryByRole('button', { name: /save setting/i })).toBeNull();
  });
});

describe('Reports & audit guard', () => {
  const Page = () => <PermissionGate permission={routePermissions('/admin/reports')}><p>{AUDIT}</p></PermissionGate>;
  const open = (access: Access, path: string) => { m.access = access; const v = render(<PermissionGate permission={routePermissions(path)}><p>opened</p></PermissionGate>); const ok = !!screen.queryByText('opened'); v.unmount(); return ok; };
  it('direct /admin/reports opens for Super Admin only', () => {
    m.access = superAdmin; const v = render(<Page />); expect(screen.getByText(AUDIT)).toBeTruthy(); v.unmount();
    for (const denied of [staff(['reports.view']), staff(['cms.manage']), staff(['enrollments.manage']), staff(['dashboard.view', 'students.view', 'courses.view', 'progress.view', 'orders.view']), student]) {
      m.access = denied; const view = render(<Page />); expect(screen.queryByText(AUDIT)).toBeNull(); expect(screen.getByText('Access unavailable')).toBeTruthy(); view.unmount();
    }
  });
  it('reports.view staff open no admin page at all; a student opens none', () => {
    for (const path of Object.keys(ROUTE_PERMISSIONS)) { expect(open(staff(['reports.view']), path)).toBe(false); expect(open(student, path)).toBe(false); }
    expect(open(staff(['cms.manage']), '/admin/settings')).toBe(true); expect(open(staff(['cms.manage']), '/admin/team')).toBe(false);
    expect(open(staff(['enrollments.manage']), '/admin/students')).toBe(true); expect(open(staff(['enrollments.manage']), '/admin/settings')).toBe(false);
  });
  it('Overview shows recent activity to Super Admin only, never to reports.view staff', () => {
    m.access = superAdmin; m.admin = adminData(superAdmin); const v = render(<AdminOverview />); expect(screen.getByRole('heading', { name: 'Recent activity' })).toBeTruthy(); v.unmount();
    const s = staff(['dashboard.view', 'reports.view']); m.access = s; m.admin = adminData(s); render(<AdminOverview />);
    expect(screen.queryByRole('heading', { name: 'Recent activity' })).toBeNull(); expect(screen.queryByText('grant / created')).toBeNull();
  });
});

describe('refused admin address keeps a way out', () => {
  const Refused = ({ path }: { path: string }) => <PermissionGate permission={routePermissions(path)} denied={<AdminDenied />}><p>{AUDIT}</p></PermissionGate>;
  it('staff refused at /admin or /admin/reports still see their own permitted menu and Sign out, and no audit rows', () => {
    for (const path of ['/admin', '/admin/reports']) {
      m.access = staff(['enrollments.manage']); m.path = path; const v = render(<Refused path={path} />);
      expect(screen.getByRole('heading', { level: 1, name: 'Access unavailable' })).toBeTruthy(); expect(screen.queryByText(AUDIT)).toBeNull();
      expectMenus(['Students & Access']); signOutReachableOnMobile(); v.unmount();
    }
    m.access = staff(['reports.view']); m.path = '/admin/reports'; render(<Refused path="/admin/reports" />);
    expect(screen.queryByText(AUDIT)).toBeNull(); expectMenus([]); signOutReachableOnMobile();
  });
  it('a student refused at an admin address gets the student menu, never admin items', () => {
    m.access = student; m.path = '/admin/reports'; render(<Refused path="/admin/reports" />);
    expect(screen.queryByText(AUDIT)).toBeNull(); expect(screen.queryByRole('navigation', { name: 'Admin navigation' })).toBeNull();
    expect(labels('Student quick navigation')).toEqual(['My courses', 'All courses']); signOutReachableOnMobile();
  });
  it('Overview to-do items link only to pages the signed-in staff member may open', () => {
    const soon = new Date(Date.now() + 2 * 86400000).toISOString(); const todo = (access: Access) => { m.access = access; m.admin = { ...adminData(access), enrollments: [{ id: 'e1', user_id: 's1', course_id: 'c1', expires_at: soon, revoked_at: null }] }; return render(<AdminOverview />); };
    const a = todo(staff(['dashboard.view', 'orders.view'])); expect(screen.queryByText(/access ends within 7 days/)).toBeNull(); expect(screen.getByText('Nothing needs attention right now.')).toBeTruthy(); a.unmount();
    todo(staff(['dashboard.view', 'students.view'])); expect(screen.getByText(/access ends within 7 days/).closest('a')!.getAttribute('href')).toBe('/admin/students');
  });
});
