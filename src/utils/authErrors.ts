import type { AuthError } from '@supabase/supabase-js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const AUTH_MESSAGES = {
  INVALID_EMAIL: 'Please enter a valid email address.',
  PASSWORD_MISMATCH: 'Passwords do not match.',
  INVALID_CREDENTIALS: 'Invalid email address or password.',
  EMAIL_VERIFICATION: 'Please verify your email address to complete registration.',
  SIGNUP_SUCCESS: 'Your account has been created successfully.',
  LOGIN_SUCCESS: 'Welcome back!',
  NETWORK_ERROR: 'Unable to connect right now. Please try again.',
  PASSWORD_REQUIRED: 'Please enter your password.',
  FULL_NAME_REQUIRED: 'Please enter your full name.',
  PASSWORD_TOO_SHORT: 'Password must be at least 8 characters long.',
  DUPLICATE_ACCOUNT: 'An account with this email address already exists. Please sign in instead.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  NOT_CONFIGURED:
    'Authentication service is not configured yet. Please add your Supabase URL and Publishable key to continue.',
  RESET_SENT:
    'If an account exists for this email address, a password reset link has been sent.',
  PASSWORD_UPDATED: 'Your password has been updated successfully.',
} as const;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return AUTH_MESSAGES.PASSWORD_REQUIRED;
  }
  if (password.length < 8) {
    return AUTH_MESSAGES.PASSWORD_TOO_SHORT;
  }
  return null;
}

export function mapSupabaseAuthError(
  error: AuthError | Error | unknown,
  context: 'login' | 'signup' | 'reset' | 'update_password'
): string {
  if (!error) {
    return AUTH_MESSAGES.NETWORK_ERROR;
  }

  const maybeAuthErr = error as { code?: string; message?: string; status?: number; name?: string };
  const code = (maybeAuthErr.code ?? '').toLowerCase();
  const message = (maybeAuthErr.message ?? '').toLowerCase();
  const status = maybeAuthErr.status ?? 0;

  // Network / fetch connectivity issues
  if (
    maybeAuthErr.name === 'AuthRetryableFetchError' ||
    maybeAuthErr.name === 'TypeError' ||
    status === 0 && /failed to fetch|network|fetch|timeout|connect|offline/i.test(message) ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(message)
  ) {
    return AUTH_MESSAGES.NETWORK_ERROR;
  }

  // Rate limiting & email confirmation throttling
  if (
    status === 429 ||
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    /rate limit|too many requests|for security purposes/i.test(message)
  ) {
    const secondsMatch = message.match(/after\s+(\d+)\s+seconds?/i);
    if (secondsMatch) {
      const seconds = Number(secondsMatch[1]);
      if (Number.isFinite(seconds) && seconds > 0) {
        return `Please wait ${seconds} seconds before trying again.`;
      }
    }

    if (
      code === 'over_email_send_rate_limit' ||
      /email rate limit/i.test(message) ||
      (context === 'signup' && status === 429)
    ) {
      return 'Verification email limit reached right now. Please check your inbox if you already signed up, or wait a bit before trying again.';
    }

    return AUTH_MESSAGES.RATE_LIMITED;
  }

  // Unconfirmed email
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return AUTH_MESSAGES.EMAIL_VERIFICATION;
  }

  // Invalid credentials on login
  if (
    context === 'login' &&
    (code === 'invalid_credentials' ||
      code === 'invalid_login_credentials' ||
      /invalid login credentials|invalid email or password/i.test(message))
  ) {
    return AUTH_MESSAGES.INVALID_CREDENTIALS;
  }

  // Duplicate account on signup
  if (
    context === 'signup' &&
    (code === 'user_already_exists' ||
      code === 'email_exists' ||
      /already registered|already exists|duplicate/i.test(message))
  ) {
    return AUTH_MESSAGES.DUPLICATE_ACCOUNT;
  }

  // Weak password
  if (
    code === 'weak_password' ||
    /password should be at least|password is too weak|weak password/i.test(message)
  ) {
    return AUTH_MESSAGES.PASSWORD_TOO_SHORT;
  }

  // Invalid email format
  if (
    code === 'validation_failed' && /email/i.test(message) ||
    code === 'email_address_invalid' ||
    /invalid email|unable to validate email/i.test(message)
  ) {
    return AUTH_MESSAGES.INVALID_EMAIL;
  }

  // Expired session / recovery token
  if (
    code === 'session_expired' ||
    code === 'session_not_found' ||
    code === 'refresh_token_not_found' ||
    /jwt expired|session expired|token has expired|invalid refresh token/i.test(message)
  ) {
    return AUTH_MESSAGES.SESSION_EXPIRED;
  }

  // Signup disabled
  if (code === 'signup_disabled' || /signups not allowed/i.test(message)) {
    return 'New account registration is currently disabled.';
  }

  if (context === 'login') {
    return 'Unable to sign in right now. Please try again.';
  }
  if (context === 'signup') {
    return 'Unable to create your account right now. Please try again.';
  }
  if (context === 'reset') {
    return 'Unable to send a password reset email right now. Please try again.';
  }
  return 'Unable to update your password right now. Please try again.';
}
