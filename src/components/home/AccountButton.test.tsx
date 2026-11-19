import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ oauth: vi.fn(), toast: vi.fn(), loaded: vi.fn(), user: null as null | { id: string }, signOut: vi.fn(), navigate: vi.fn(), clear: vi.fn(), cancel: vi.fn() }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => mocks.navigate, Link: ({ children }: { children: unknown }) => <a>{children as never}</a> }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ clear: mocks.clear, cancelQueries: mocks.cancel }) }));
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: mocks.signOut } } }));
vi.mock('@/integrations/lovable/index', () => {
  mocks.loaded();
  return { lovable: { auth: { signInWithOAuth: mocks.oauth } } };
});
import { AccountButton } from './AccountButton';
beforeEach(() => { vi.clearAllMocks(); mocks.user = null; });
it('defers the optional Google SDK until sign-in and retains the same-origin redirect', async () => {
  mocks.oauth.mockResolvedValue({ error: null });
  render(<AccountButton />);
  expect(mocks.loaded).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Google sign in' }));
  await waitFor(() => expect(mocks.oauth).toHaveBeenCalledWith('google', { redirect_uri: window.location.origin }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Google sign in' })).not.toBeDisabled());
});
it('signed-in visitors can sign out from the homepage, clearing cached data first', async () => {
  mocks.user = { id: 'u1' };
  mocks.signOut.mockResolvedValue({ error: null });
  render(<AccountButton />);
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: '/auth', replace: true }));
  expect(mocks.clear).toHaveBeenCalled();
  expect(mocks.signOut).toHaveBeenCalled();
});
