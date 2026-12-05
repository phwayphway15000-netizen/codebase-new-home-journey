import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => window.location.hash,
  Link: ({ children, to, search }: { children: unknown; to: string; search?: { mode?: string } }) => <a href={search?.mode ? `${to}?mode=${search.mode}` : to}>{children as never}</a>,
}));
vi.mock('./PublicLoading', () => ({ ProgressivePublicData: ({ fallback }: { fallback: unknown }) => <>{fallback as never}</> }));
vi.mock('@/lib/public-academy-query', () => ({ academyQuery: {} }));
import { ENROLL_STEPS, EnrollSteps } from './EnrollSteps';
import { GuideAccountActions, GuideContacts, HowItWorksGuide } from './HowItWorksGuide';

const published = [
  { key: 'contact_messenger_url', value: 'https://m.me/collin.consulting.mm', published: true },
  { key: 'contact_viber', value: '+959784746749', published: true },
];
beforeEach(() => { mocks.user = null; window.location.hash = ''; });

it('shows exactly the three owner-approved steps, in order', () => {
  render(<EnrollSteps />);
  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(ENROLL_STEPS.map(s => s.title)).toEqual(['သင်တန်းရွေးပြီး ငွေလွှဲပါ', 'အီးမေးလ်ပို့ပါ', 'အကောင့်ဝင်ပြီး စကြည့်ပါ']);
  items.forEach((item, i) => { expect(within(item).getByText(ENROLL_STEPS[i]!.body)).toBeVisible(); });
});

it('keeps the steps and same-email note visible while contact links are still loading', () => {
  render(<HowItWorksGuide />);
  expect(screen.getByRole('heading', { level: 1, name: 'သင်တန်း ဘယ်လိုအပ်ရမလဲ' })).toBeVisible();
  expect(screen.getAllByRole('heading', { level: 2 }).slice(0, 3).map(h => h.textContent)).toEqual(['1. သင်တန်းရွေးပြီး ငွေလွှဲပါ', '2. အီးမေးလ်ပို့ပါ', '3. အကောင့်ဝင်ပြီး စကြည့်ပါ']);
  expect(screen.getByText('အကောင့်မရှိသေးရင် ပေးထားတဲ့ အီးမေးလ်နဲ့ပဲ အကောင့်ဖွင့်ပါ။')).toBeVisible();
  expect(screen.getByRole('link', { name: 'သင်တန်းများ ကြည့်ရန်' })).toHaveAttribute('href', '/courses');
  expect(screen.queryByText(/redeem|receipt|payment/i)).toBeNull();
});

it('uses the published Messenger and Viber contacts, and the support email only when neither is published', () => {
  const { unmount } = render(<GuideContacts settings={published} />);
  expect(screen.getByRole('link', { name: /Messenger/ })).toHaveAttribute('href', 'https://m.me/collin.consulting.mm');
  expect(screen.getByRole('link', { name: /Viber/ })).toHaveAttribute('href', 'viber://chat?number=%2B959784746749');
  expect(screen.queryByRole('link', { name: /အီးမေးလ်နဲ့/ })).toBeNull();
  unmount();
  render(<GuideContacts settings={[{ ...published[0]!, published: false }]} />);
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(screen.getByRole('link')).toHaveAttribute('href', 'mailto:cc@myanants.com');
});

it('offers sign-in to visitors and My courses to signed-in learners, never both', () => {
  const { unmount } = render(<GuideAccountActions />);
  expect(screen.getByRole('link', { name: 'အကောင့်ဝင်ရန်' })).toHaveAttribute('href', '/auth');
  expect(screen.getByRole('link', { name: 'အကောင့်အသစ် ဖွင့်ရန်' })).toHaveAttribute('href', '/auth?mode=signup');
  unmount();
  mocks.user = { id: 'u1' };
  render(<GuideAccountActions />);
  expect(screen.getByRole('link', { name: /My courses/ })).toHaveAttribute('href', '/dashboard');
  expect(screen.queryByRole('link', { name: 'အကောင့်ဝင်ရန်' })).toBeNull();
});

it('keeps extra help closed, and opens the matching section for each existing deep link', () => {
  const { container } = render(<HowItWorksGuide />);
  const isOpen = (id: string) => (container.querySelector(`#${id}`) as HTMLDetailsElement).open;
  expect(['guide-account', 'guide-payment', 'guide-password'].map(isOpen)).toEqual([false, false, false]);
  for (const id of ['guide-password', 'guide-account', 'guide-payment']) {
    act(() => { window.location.hash = `#${id}`; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(isOpen(id)).toBe(true);
  }
});

it('opens the help section named in the address on a direct visit', () => {
  window.location.hash = '#guide-password';
  const { container } = render(<HowItWorksGuide />);
  expect((container.querySelector('#guide-password') as HTMLDetailsElement).open).toBe(true);
  expect((container.querySelector('#guide-account') as HTMLDetailsElement).open).toBe(false);
});
