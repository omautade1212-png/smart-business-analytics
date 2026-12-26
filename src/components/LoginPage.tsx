import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AppPage } from '../types/analytics';
import { AUTH_MESSAGES, isValidEmail, validatePassword } from '../utils/authErrors';

const LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-11-25_at_4.32.49_PM_c1e0a2e8.jpeg';

const PROTECTED_PAGE_LABELS: Partial<Record<AppPage, string>> = {
  dashboard: 'Dashboard',
  upload: 'Upload Data',
  history: 'History',
};

interface LoginPageProps {
  onNavigate: (page: AppPage) => void;
  onAuthenticated: () => void;
  intendedPage?: AppPage | null;
}

export function LoginPage({ onNavigate, onAuthenticated, intendedPage = null }: LoginPageProps) {
  const {
    isConfigured,
    isPasswordRecovery,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
    clearPasswordRecovery,
    signIn,
    resetPassword,
    updateRecoveredPassword,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'forgot' | 'recovery'>(
    isPasswordRecovery ? 'recovery' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    newPassword?: string;
    confirmNewPassword?: string;
  }>({});

  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isPasswordRecovery) {
      setMode('recovery');
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [isPasswordRecovery]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const switchMode = (nextMode: 'login' | 'forgot') => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
    if (nextMode === 'login') {
      clearPasswordRecovery();
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    clearSessionExpiredMessage();

    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!isValidEmail(email)) {
      nextFieldErrors.email = AUTH_MESSAGES.INVALID_EMAIL;
    }
    if (!password) {
      nextFieldErrors.password = AUTH_MESSAGES.PASSWORD_REQUIRED;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await signIn(email, password, rememberMe);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }

      setSuccessMessage(result.message);
      redirectTimerRef.current = window.setTimeout(() => {
        onAuthenticated();
      }, 450);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isValidEmail(email)) {
      setFieldErrors({ email: AUTH_MESSAGES.INVALID_EMAIL });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await resetPassword(email);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      setSuccessMessage(result.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const nextFieldErrors: { newPassword?: string; confirmNewPassword?: string } = {};
    const passwordErr = validatePassword(newPassword);
    if (passwordErr) {
      nextFieldErrors.newPassword = passwordErr;
    }
    if (newPassword !== confirmNewPassword) {
      nextFieldErrors.confirmNewPassword = AUTH_MESSAGES.PASSWORD_MISMATCH;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await updateRecoveredPassword(newPassword);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      setSuccessMessage(result.message);
      setNewPassword('');
      setConfirmNewPassword('');
      redirectTimerRef.current = window.setTimeout(() => {
        onAuthenticated();
      }, 900);
    } finally {
      setSubmitting(false);
    }
  };

  const targetPageLabel = intendedPage ? PROTECTED_PAGE_LABELS[intendedPage] : undefined;

  return (
    <section className="relative flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[440px]"
      >
        <div className="saas-card relative overflow-hidden rounded-2xl p-7 sm:p-9">
          {/* Signature top gradient strip matching homepage card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-600 via-indigo-400 to-blue-500"
          />

          {/* Official Brand Header */}
          <div className="flex flex-col items-center text-center">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 cursor-pointer"
            >
              <img
                src={LOGO_URL}
                alt="Smart Business Analytics logo"
                className="h-9 w-9 shrink-0 rounded-lg object-contain shadow-xs ring-1 ring-slate-200/80"
              />
              <span className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap">
                Smart Business Analytics
              </span>
            </button>

            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6"
              >
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
                  {mode === 'login' && 'Welcome Back'}
                  {mode === 'forgot' && 'Reset Password'}
                  {mode === 'recovery' && 'Set New Password'}
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {mode === 'login' && 'Sign in to access your business analytics dashboard.'}
                  {mode === 'forgot' &&
                    'Enter your registered email address and we will send you a password reset link.'}
                  {mode === 'recovery' && 'Choose a new password for your account.'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Redirect context / Session expiry / Missing configuration messages */}
          <div className="mt-5 space-y-3">
            {targetPageLabel && mode === 'login' && !errorMessage && !successMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-[#EEF2FF]/75 px-3.5 py-2.5 text-xs font-medium text-indigo-800">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span>Sign in to continue to {targetPageLabel}.</span>
              </div>
            )}

            <AnimatePresence initial={false}>
              {!isConfigured && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Supabase authentication is not configured yet. Add{' '}
                    <code className="font-mono text-[11px] font-semibold">VITE_SUPABASE_URL</code>{' '}
                    and{' '}
                    <code className="font-mono text-[11px] font-semibold">
                      VITE_SUPABASE_PUBLISHABLE_KEY
                    </code>{' '}
                    in your project environment settings to enable sign in.
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {sessionExpiredMessage && !errorMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{sessionExpiredMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {errorMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {successMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{successMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Active Auth Form */}
          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login-form"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleLoginSubmit}
                noValidate
                className="mt-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter your email address"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                    className={`mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                      fieldErrors.email
                        ? 'border-red-300 focus:border-red-500'
                        : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.email && (
                    <motion.p
                      id="login-email-error"
                      initial={{ opacity: 0, y: -2 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-1.5 text-xs font-medium text-red-600"
                    >
                      {fieldErrors.email}
                    </motion.p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Enter your password"
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                      className={`block w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                        fieldErrors.password
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                    >
                      <motion.span
                        key={showPassword ? 'hide' : 'show'}
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.14 }}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </motion.span>
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <motion.p
                      id="login-password-error"
                      initial={{ opacity: 0, y: -2 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-1.5 text-xs font-medium text-red-600"
                    >
                      {fieldErrors.password}
                    </motion.p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 accent-indigo-600 focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  disabled={submitting}
                  className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-65 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </motion.button>
              </motion.form>
            )}

            {mode === 'forgot' && (
              <motion.form
                key="forgot-form"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleForgotSubmit}
                noValidate
                className="mt-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Email Address
                  </label>
                  <input
                    id="forgot-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter your email address"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                      fieldErrors.email
                        ? 'border-red-300 focus:border-red-500'
                        : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.email && (
                    <motion.p
                      initial={{ opacity: 0, y: -2 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-1.5 text-xs font-medium text-red-600"
                    >
                      {fieldErrors.email}
                    </motion.p>
                  )}
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-65 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Sending reset link...</span>
                    </>
                  ) : (
                    <span>Send Reset Link</span>
                  )}
                </motion.button>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </motion.form>
            )}

            {mode === 'recovery' && (
              <motion.form
                key="recovery-form"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleRecoverySubmit}
                noValidate
                className="mt-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="recovery-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    New Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="recovery-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (fieldErrors.newPassword) {
                          setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                        }
                      }}
                      placeholder="Create your password"
                      className={`block w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                        fieldErrors.newPassword
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.newPassword && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {fieldErrors.newPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="recovery-confirm-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="recovery-confirm-password"
                      type={showConfirmNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value);
                        if (fieldErrors.confirmNewPassword) {
                          setFieldErrors((prev) => ({ ...prev, confirmNewPassword: undefined }));
                        }
                      }}
                      placeholder="Confirm your password"
                      className={`block w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                        fieldErrors.confirmNewPassword
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                      aria-label={showConfirmNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirmNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmNewPassword && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {fieldErrors.confirmNewPassword}
                    </p>
                  )}
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-65 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Updating password...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Bottom Link */}
          {mode === 'login' && (
            <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => onNavigate('signup')}
                className="font-semibold text-indigo-600 hover:text-indigo-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
              >
                Create Account
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </section>
  );
}
