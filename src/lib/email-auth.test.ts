import { describe, expect, it } from 'vitest';
import { confirmError, emailError, friendlyAuthError, otpError, passwordError, recoveryLinkError } from './email-auth';

describe('email auth rules', () => {
  it('rejects passwords shorter than 10 characters', () => { expect(passwordError('abc12345')).not.toBeNull(); });
  it('requires a letter and a number', () => { expect(passwordError('abcdefghijk')).not.toBeNull(); expect(passwordError('12345678901')).not.toBeNull(); expect(passwordError('learning2026')).toBeNull(); });
  it('validates email', () => { expect(emailError('x@y')).not.toBeNull(); expect(emailError(' A@Example.com ')).toBeNull(); });
  it('accepts 6-8 digit codes only', () => { expect(otpError('12345')).not.toBeNull(); expect(otpError('123456')).toBeNull(); expect(otpError('12345678')).toBeNull(); expect(otpError('12a456')).not.toBeNull(); });
  it('requires matching confirmation', () => { expect(confirmError('a', 'b')).not.toBeNull(); });
  it('sign-in errors never reveal account existence', () => {
    expect(friendlyAuthError({ code: 'invalid_credentials' }, 'signin')).toBe('Email or password is incorrect.');
    expect(friendlyAuthError({ code: 'user_not_found' }, 'signin')).toBe('Email or password is incorrect.');
  });
  it('detects expired recovery links', () => {
    expect(recoveryLinkError('https://a.app/reset-password#error=access_denied&error_code=otp_expired')).toMatch(/expired/);
    expect(recoveryLinkError('https://a.app/reset-password')).toBeNull();
  });
});
