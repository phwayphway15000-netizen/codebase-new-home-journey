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

describe('Settings sections', () => {
  const sections = () => screen.queryAllByRole('heading', { level: 2 }).map(h => h.textContent);
  const linksIn = (name: string) => within(screen.getByRole('region', { name })).queryAllByRole('link').map(a => a.getAttribute('href'));
  const contacts = [{ id: 's1', key: 'contact_messenger_url', value: 'https://m.me/collin.consulting.mm', published: true }, { id: 's2', key: 'contact_viber', value: '+959784746749', published: true }];
  function settings(access: Access, extra: object = {}) { m.access = access; m.admin = { ...adminData(access), ...extra }; m.path = '/admin/settings'; return render(<AdminSettings />); }
  it('Super Admin sees General, Homepage, Team and System, in that order, each holding its own content', () => {
    settings(superAdmin, { settings: contacts });
    expect(sections()).toEqual(['General', 'Homepage', 'Team', 'System']);
    expect(within(screen.getByRole('region', { name: 'General' })).getByRole('button', { name: /save setting/i })).toBeTruthy();
    expect(linksIn('Homepage')).toEqual(['/admin/cms']); expect(linksIn('Team')).toEqual(['/admin/team']); expect(linksIn('System')).toContain('/admin/reports');
    expect(within(screen.getByRole('region', { name: 'System' })).getByRole('heading', { name: 'Launch checklist' })).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'General' })).queryByRole('link')).toBeNull();
  });
  it('General lists contacts, guidance, support and public content, keeps the saved Messenger value, and offers no payment-only setting', () => {
    settings(superAdmin, { settings: contacts });
    const select = screen.getByLabelText('Setting') as HTMLSelectElement;
    expect([...select.querySelectorAll('optgroup')].map(g => g.label)).toEqual(['Enrollment contacts', 'Guidance & support', 'Public content']);
    expect([...select.options].map(o => o.value)).toEqual(['contact_messenger_url', 'contact_viber', 'enroll_guidance', 'support_email', 'learning_guide_video', 'about', 'faq', 'refund_policy', 'privacy_policy', 'terms']);
    expect((screen.getByLabelText(/Page \/ Messenger link/) as HTMLInputElement).value).toBe('https://m.me/collin.consulting.mm');
    expect((screen.getByLabelText('Publish this information') as HTMLInputElement).checked).toBe(true);
  });
  it('audit rows are not repeated inside Settings; Reports & audit is the one place', () => {
    settings(superAdmin);
    expect(screen.queryByRole('heading', { name: 'Audit history' })).toBeNull(); expect(screen.queryByText('grant / created')).toBeNull(); expect(screen.queryByText(AUDIT)).toBeNull();
  });
  it('the checklist speaks about email grants, verified sign-up, contacts and playback, with nothing left from the receipt and code flow', () => {
    settings(superAdmin, { settings: contacts, courses: [{ id: 'c1', title: 'Strategy', status: 'published', price_mmk: 75000, price_approved: true, access_days: 30 }] });
    const list = screen.getByRole('region', { name: 'Launch checklist' }); const text = list.textContent ?? '';
    expect(within(list).getByText('Enrollment contacts published')).toBeTruthy(); expect(within(list).getByText('Published courses show a price and access period')).toBeTruthy();
    expect(text).toMatch(/Email grant/); expect(text).toMatch(/Verified sign-up/); expect(text).toMatch(/Lesson playback/);
    expect(within(list).getByText('Manual checks · not confirmed')).toBeTruthy(); expect(within(list).getByText('Lesson playback protection not checked yet')).toBeTruthy();
    expect(within(list).queryByRole('checkbox')).toBeNull();
    const page = document.body.textContent ?? '';
    for (const old of [/receipt/i, /redeem/i, /redemption/i, /receiving/i, /payment configuration/i, /enrollment readiness/i, /demo/i, /send money/i]) expect(page).not.toMatch(old);
  });
  it('the checklist reports missing contacts and incomplete courses instead of passing them', () => {
    settings(superAdmin, { courses: [{ id: 'c1', title: 'Coding', status: 'published', price_mmk: null, price_approved: false, access_days: null }] });
    const list = screen.getByRole('region', { name: 'Launch checklist' });
    expect(within(list).getByText('Enrollment contacts incomplete')).toBeTruthy(); expect(within(list).getByText('Some published courses need a price or access period')).toBeTruthy(); expect(list.textContent).toMatch(/Check: Coding/);
  });
  it('homepage staff get only the Homepage section: no General form, Team, System, checklist or audit data', () => {
    settings(staff(['cms.manage']));
    expect(sections()).toEqual(['Homepage']); expect(linksIn('Homepage')).toEqual(['/admin/cms']);
    expect(screen.queryByText('Sections you can manage.')).toBeNull(); expect(screen.queryByText(/team and system/i)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Launch checklist' })).toBeNull(); expect(screen.queryByText('grant / created')).toBeNull(); expect(screen.queryByRole('button', { name: /save setting/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /reports/i })).toBeNull(); expect(screen.queryByRole('link', { name: /staff/i })).toBeNull();
  });
  it.each<[string, StaffPermission[]]>([['reports.view', ['reports.view']], ['enrollments.manage', ['enrollments.manage']], ['every non-settings permission', ['dashboard.view', 'students.view', 'enrollments.manage', 'courses.view', 'courses.manage', 'lessons.manage', 'orders.view', 'payments.review', 'announcements.manage', 'progress.view', 'reports.view']]])('staff with only %s get no section, form, checklist or audit data even if rows were present', (_n, permissions) => {
    settings(staff(permissions), { settings: contacts });
    expect(sections()).toEqual([]); expect(screen.queryByText('grant / created')).toBeNull(); expect(screen.queryByRole('button', { name: /save setting/i })).toBeNull(); expect(screen.queryByText(/collin\.consulting/)).toBeNull(); expect(document.querySelector('main a[href^="/admin/"]')).toBeNull(); expect(screen.queryByRole('heading', { name: 'Launch checklist' })).toBeNull();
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
  it('Overview shows no raw activity to anyone, Super Admin included', () => {
    for (const access of [superAdmin, staff(['dashboard.view', 'reports.view'])]) {
      m.access = access; m.admin = adminData(access); const v = render(<AdminOverview />);
      expect(screen.queryByRole('heading', { name: 'Recent activity' })).toBeNull(); expect(screen.queryByText('grant / created')).toBeNull(); expect(screen.queryByText(AUDIT)).toBeNull(); v.unmount();
    }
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
