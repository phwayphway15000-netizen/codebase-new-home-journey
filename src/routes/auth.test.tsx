import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const auth = vi.hoisted(() => ({ signUp: vi.fn(), verifyOtp: vi.fn(), signInWithPassword: vi.fn(), resend: vi.fn(), resetPasswordForEmail: vi.fn() }));
const nav = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth } }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock('@/components/academy/PageShell', () => ({ PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (o: object) => ({ ...o, useSearch: () => ({}), useNavigate: () => nav }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
import { AuthPage } from './auth';

const type = (label: RegExp | string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });
beforeEach(() => { Object.values(auth).forEach(f => f.mockReset()); });

describe('email-only auth page', () => {
  it('has no Google sign-in button', () => { render(<AuthPage />); expect(screen.queryByRole('button', { name: /google/i })).toBeNull(); });
  it('signup sends email+password, then verifies the OTP as type signup', async () => {
    auth.signUp.mockResolvedValue({ error: null }); auth.verifyOtp.mockResolvedValue({ error: null });
    render(<AuthPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    type('Email', 'New@Example.com'); type('Password', 'learning2026'); type('Confirm password', 'learning2026');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(auth.signUp).not.toHaveBeenCalled(); // Viber / phone is required
    expect(screen.getByText('Enter your Viber or phone number.')).toBeTruthy();
    type('Viber / phone number', '09 123-456 789');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'new@example.com', password: 'learning2026', options: expect.objectContaining({ data: { phone: '09123456789' } }) })));
    type('Verification code', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
    await waitFor(() => expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'new@example.com', token: '123456', type: 'signup' }));
    expect(screen.getByRole('button', { name: /Resend code in/ })).toBeDisabled();
  });
  it('rejects a weak password without calling the backend', () => {
    render(<AuthPage />); fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    type('Email', 'a@b.co'); type('Password', 'short'); type('Confirm password', 'short');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it('sign-in failure shows neutral copy', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials' } });
    render(<AuthPage />); type('Email', 'a@b.co'); type('Password', 'x');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('အီးမေးလ် သို့မဟုတ် စကားဝှက် မမှန်ပါ။');
  });
  it('forgot password uses the /reset-password redirect and same message for any email', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    render(<AuthPage />); fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    type('Email', 'who@b.co'); fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('who@b.co', { redirectTo: `${window.location.origin}/reset-password` }));
    expect(screen.getByText(/If an account exists/)).toBeInTheDocument();
  });
});
