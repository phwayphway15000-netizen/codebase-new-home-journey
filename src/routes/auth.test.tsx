import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { learningReturnPath } from '@/lib/oauth-return-path';
import { resumeLesson } from '@/lib/lesson-selection';

const auth = vi.hoisted(() => ({ signUp: vi.fn(), verifyOtp: vi.fn(), signInWithPassword: vi.fn(), resend: vi.fn(), resetPasswordForEmail: vi.fn() }));
const nav = vi.fn();
const session = vi.hoisted(() => ({ user: null as {id:string} | null, search: {} as Record<string, unknown> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth } }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: session.user, loading: false }) }));
vi.mock('@/components/academy/PageShell', () => ({ PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (o: {validateSearch:(s:Record<string,unknown>)=>unknown}) => ({ ...o, useSearch: () => o.validateSearch(session.search), useNavigate: () => nav }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
import { AuthPage } from './auth';

const type = (label: RegExp | string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });
beforeEach(() => { Object.values(auth).forEach(f => f.mockReset()); nav.mockReset(); session.user=null; session.search={}; });

describe('email-only auth page', () => {
  it('successful sign-in returns to the requested lesson instead of the earlier saved lesson', async () => {
    const requested='11111111-1111-4111-8111-111111111111', saved='22222222-2222-4222-8222-222222222222';
    const next=learningReturnPath(`/learn/ai-content-creation?lesson=${requested}&extra=drop`);
    session.search={next}; auth.signInWithPassword.mockResolvedValue({error:null});
    const view=render(<AuthPage />); type('Email','qa@example.test'); type('Password','test-only');
    fireEvent.click(screen.getByRole('button',{name:'Sign in'}));
    await waitFor(()=>expect(auth.signInWithPassword).toHaveBeenCalledWith({email:'qa@example.test',password:'test-only'}));
    session.user={id:'test-only'}; view.rerender(<AuthPage />);
    await waitFor(()=>expect(nav).toHaveBeenCalledWith({href:`/learn/ai-content-creation?lesson=${requested}`,replace:true}));
    const destination=nav.mock.calls[0]?.[0] as {href:string};
    const lessons=[saved,requested].map(id=>({id,module_id:'m',position:0,status:'published',video_status:'ready'}));
    expect(resumeLesson(lessons,[{lesson_id:saved,position_seconds:12,updated_at:'2026-12-07'}],new URL(destination.href,'https://app.invalid').searchParams.get('lesson')??undefined)).toBe(requested);
  });
  it.each([undefined,'https://outside.invalid','//outside.invalid','/\\outside.invalid'])('normal or unsafe next %s goes to the dashboard', async next => {
    session.search=next===undefined?{}:{next}; session.user={id:'test-only'};
    render(<AuthPage />);
    await waitFor(()=>expect(nav).toHaveBeenCalledWith({href:'/dashboard',replace:true}));
  });
  it('existing safe non-learning sign-in destinations stay unchanged',async()=>{
    session.search={next:'/my-courses'};session.user={id:'test-only'};render(<AuthPage />);
    await waitFor(()=>expect(nav).toHaveBeenCalledWith({href:'/my-courses',replace:true}));
  });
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
    expect(await screen.findByRole('alert')).toHaveTextContent('အီးမေးလ် ဒါမှမဟုတ် စကားဝှက် မမှန်ပါ။');
  });
  it('forgot password uses the /reset-password redirect and same message for any email', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    render(<AuthPage />); fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    type('Email', 'who@b.co'); fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('who@b.co', { redirectTo: `${window.location.origin}/reset-password` }));
    expect(screen.getByText(/If an account exists/)).toBeInTheDocument();
  });
});
