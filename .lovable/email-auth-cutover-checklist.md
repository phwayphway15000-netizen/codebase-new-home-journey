# Email-only sign-in: status and operator checklist (2026-11-21)

## Implemented (preview code only, not published)
- /auth: sign in (email+password), create account (email+password, then 6–8 digit email code via verifyOtp type=signup), resend with 60s cooldown, forgot password (resetPasswordForEmail -> /reset-password), neutral anti-enumeration copy. ?mode=signup|forgot deep links, safe ?next return path kept.
- /reset-password: handles PASSWORD_RECOVERY session, expired/invalid link errors, updateUser({password}).
- Google button removed from /auth and header; Google wording removed from site copy. Password rule: >=10 chars, letter + number.
- No passwordless signInWithOtp used anywhere (it could create password-less accounts).

## Audit facts (read-only)
- 8 existing accounts, all Google identity only, 0 have a password.
- Backend sign-in provider settings were NOT changed: email sign-in is still off on the shared backend, Google provider still on. Live site still uses the previous published code (Google button).
- Custom email sender (SMTP/domain) not verified as configured; default sender is unsuitable for production volume.
- handle_new_user runs on account insert. Email sign-ups are unconfirmed at insert, so legacy-user claiming and admin_emails grants do NOT apply to brand-new email accounts (safe: no escalation; existing admins keep roles because they already exist).

## Existing Google users (non-destructive path)
Same email -> "Forgot password?" -> reset link -> new password is set on the SAME account (same user id, roles, enrollments). Never delete or recreate these users.

## Operator checklist before cutover (in order)
1. Set up a custom email sender domain (More -> Emails) and confirm it is Active.
2. Turn on email sign-in for the backend with Confirm Email ON (agent tool enable_email_auth, on approval).
3. Customize the "Confirm signup" email so it shows the code {{ .Token }} (Lovable can generate branded templates on request).
4. Confirm Redirect URLs include the published address and any custom domain (/reset-password).
5. Approve a test email identity; run real signup -> code -> sign in -> reset E2E.
6. Ask each existing Google user (8) to set a password via Forgot password; confirm they can sign in.
7. Publish the new code.
8. Only then, with explicit approval, disable the Google provider.

## Blocked / not verified
- EMAIL DELIVERY E2E BLOCKED: email provider off, sender not verified, no approved test identity. No emails sent.
- Real recovery-link redirect not exercised (mocked only).
