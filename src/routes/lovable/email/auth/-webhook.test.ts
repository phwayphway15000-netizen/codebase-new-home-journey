import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ createHandler: vi.fn(), handle: vi.fn() }));
vi.mock('@lovable.dev/email-js', () => ({ createAuthEmailHandler: mocks.createHandler }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options }));
import { Route } from './webhook';

type EmailData = { email: string; url: string; token: string };
type Decisions = { emails: Record<string, { render: (data: EmailData) => { props: Record<string, unknown> } }> };
const route = Route as unknown as { server: { handlers: { POST: (args: { request: Request }) => unknown } } };
function decisions(): Decisions {
  const call = mocks.createHandler.mock.calls[0];
  if (!call) throw new Error('Email handler was not created');
  return call[0] as Decisions;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.createHandler.mockReturnValue(mocks.handle);
});
describe('managed authentication email decisions', () => {
  const data = { email: 'person@example.test', url: 'https://example.test/secure-recovery', token: '876543' };
  it('passes the provider signup token to the code email', () => {
    route.server.handlers.POST({ request: new Request('http://localhost/lovable/email/auth/webhook', { method: 'POST' }) });
    expect(decisions().emails['signup']?.render(data).props['token']).toBe('876543');
  });
  it('preserves the provider recovery URL without constructing a replacement', () => {
    route.server.handlers.POST({ request: new Request('http://localhost/lovable/email/auth/webhook', { method: 'POST' }) });
    expect(decisions().emails['recovery']?.render(data).props['confirmationUrl']).toBe(data.url);
  });
  it('keeps all six auth actions and delegates the original request to managed verification', () => {
    const request = new Request('http://localhost/lovable/email/auth/webhook', { method: 'POST' });
    route.server.handlers.POST({ request });
    expect(Object.keys(decisions().emails).sort()).toEqual(['email_change', 'invite', 'magiclink', 'reauthentication', 'recovery', 'signup']);
    expect(mocks.handle).toHaveBeenCalledWith(request);
  });
});