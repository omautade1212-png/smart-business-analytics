import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AppPage } from '../types/analytics';
import { AUTH_MESSAGES, isValidEmail, validatePassword } from '../utils/authErrors';

const LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-11-25_at_4.32.49_PM_c1e0a2e8.jpeg';

interface SignUpPageProps {
  onNavigate: (page: AppPage) => void;
  onAuthenticated: () => void;
}

export function SignUpPage({ onNavigate, onAuthenticated }: SignUpPageProps) {
  const { isConfigured, signUp } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const redirectTimerRef = useRef<number | null>(null);
  const submitLockRef = useRef<boolean>(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || cooldownSeconds > 0) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    const nextFieldErrors: {
      fullName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    if (!fullName.trim()) {
      nextFieldErrors.fullName = AUTH_MESSAGES.FULL_NAME_REQUIRED;
    }
    if (!isValidEmail(email)) {
      nextFieldErrors.email = AUTH_MESSAGES.INVALID_EMAIL;
    }
    const passwordErr = validatePassword(password);
    if (passwordErr) {
      nextFieldErrors.password = passwordErr;
    }
    if (!confirmPassword) {
      nextFieldErrors.confirmPassword = AUTH_MESSAGES.PASSWORD_MISMATCH;
    } else if (password !== confirmPassword) {
      nextFieldErrors.confirmPassword = AUTH_MESSAGES.PASSWORD_MISMATCH;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    submitLockRef.current = true;
    setSubmitting(true);

    try {
      const result = await signUp(fullName, email, password);
      if (!result.ok) {
        setErrorMessage(result.message);
        const waitMatch = result.message.match(/wait\s+(\d+)\s+seconds/i);
        if (waitMatch) {
          setCooldownSeconds(Math.min(120, Math.max(5, Number(waitMatch[1]))));
        } else if (/limit reached/i.test(result.message)) {
          setCooldownSeconds(30);
        }
        return;
      }

      if (result.needsEmailVerification) {
        setVerificationRequired(true);
        setSuccessMessage(result.message);
        return;
      }

      setSuccessMessage(result.message);
      if (result.sessionEstablished) {
        redirectTimerRef.current = window.setTimeout(() => {
          onAuthenticated();
        }, 650);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section className="relative flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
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

            <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-slate-950">
              Create Your Account
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Start understanding your business performance with smarter analytics.
            </p>
          </div>

          <AnimatePresence mode="wait">
            {verificationRequired ? (
              <motion.div
                key="verify-state"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-100 bg-[#EEF2FF] text-indigo-600">
                  <MailCheck className="h-6 w-6" />
                </div>
                <p className="mt-4 text-sm font-semibold text-slate-900">
                  {AUTH_MESSAGES.EMAIL_VERIFICATION}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  We sent a verification link to{' '}
                  <span className="font-semibold text-slate-800">{email.trim()}</span>. Once
                  verified, sign in to access your workspace.
                </p>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onNavigate('login')}
                  className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 transition-colors cursor-pointer"
                >
                  Continue to Sign In
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key="signup-form-wrap"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Status / Error / Success banners */}
                <div className="mt-5 space-y-3">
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
                          <code className="font-mono text-[11px] font-semibold">
                            VITE_SUPABASE_URL
                          </code>{' '}
                          and{' '}
                          <code className="font-mono text-[11px] font-semibold">
                            VITE_SUPABASE_PUBLISHABLE_KEY
                          </code>{' '}
                          in your project environment settings to enable registration.
                        </span>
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

                <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="signup-fullname"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Full Name
                    </label>
                    <input
                      id="signup-fullname"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fieldErrors.fullName) {
                          setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                        }
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Enter your full name"
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={fieldErrors.fullName ? 'signup-fullname-error' : undefined}
                      className={`mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                        fieldErrors.fullName
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <motion.p
                        id="signup-fullname-error"
                        initial={{ opacity: 0, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {fieldErrors.fullName}
                      </motion.p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="signup-email"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Email Address
                    </label>
                    <input
                      id="signup-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) {
                          setFieldErrors((prev) => ({ ...prev, email: undefined }));
                        }
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Enter your email address"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
                      className={`mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                        fieldErrors.email
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.email && (
                      <motion.p
                        id="signup-email-error"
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
                      htmlFor="signup-password"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="signup-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors.password) {
                            setFieldErrors((prev) => ({ ...prev, password: undefined }));
                          }
                          if (fieldErrors.confirmPassword && e.target.value === confirmPassword) {
                            setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                          }
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Create your password"
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? 'signup-password-error' : 'signup-password-hint'}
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
                    {fieldErrors.password ? (
                      <motion.p
                        id="signup-password-error"
                        initial={{ opacity: 0, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {fieldErrors.password}
                      </motion.p>
                    ) : (
                      <p id="signup-password-hint" className="mt-1.5 text-xs text-slate-500">
                        Use at least 8 characters.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="signup-confirm-password"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Confirm Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="signup-confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                          }
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Confirm your password"
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        aria-describedby={
                          fieldErrors.confirmPassword ? 'signup-confirm-password-error' : undefined
                        }
                        className={`block w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                          fieldErrors.confirmPassword
                            ? 'border-red-300 focus:border-red-500'
                            : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                      >
                        <motion.span
                          key={showConfirmPassword ? 'hide' : 'show'}
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.14 }}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </motion.span>
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <motion.p
                        id="signup-confirm-password-error"
                        initial={{ opacity: 0, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {fieldErrors.confirmPassword}
                      </motion.p>
                    )}
                  </div>

                  <motion.button
                    type="submit"
                    whileHover={submitting || cooldownSeconds > 0 ? undefined : { y: -1 }}
                    whileTap={submitting || cooldownSeconds > 0 ? undefined : { scale: 0.99 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    disabled={submitting || cooldownSeconds > 0}
                    className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 disabled:cursor-not-allowed disabled:opacity-65 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating account...</span>
                      </>
                    ) : cooldownSeconds > 0 ? (
                      <span className="tabular-nums">Try again in {cooldownSeconds}s</span>
                    ) : (
                      <span>Create Account</span>
                    )}
                  </motion.button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Link */}
          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-indigo-600 hover:text-indigo-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
            >
              Sign In
            </button>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
