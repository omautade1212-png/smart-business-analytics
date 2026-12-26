import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  isSupabaseConfigured,
  setAuthRememberMe,
  supabase,
} from '../lib/supabaseClient';
import { AUTH_MESSAGES, mapSupabaseAuthError } from '../utils/authErrors';
import { syncUserProfileAndEvent } from '../utils/supabaseDataSync';

export interface AuthActionResult {
  ok: boolean;
  message: string;
  needsEmailVerification?: boolean;
  sessionEstablished?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  isPasswordRecovery: boolean;
  displayName: string;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  clearPasswordRecovery: () => void;
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<AuthActionResult>;
  signUp: (fullName: string, email: string, password: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  updateRecoveredPassword: (newPassword: string) => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractDisplayName(user: User | null): string {
  if (!user) return '';
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === 'string'
        ? user.user_metadata.name.trim()
        : '';
  if (metaName) return metaName;
  if (user.email) {
    return user.email.split('@')[0];
  }
  return 'Account';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const hadAuthenticatedUserRef = useRef<boolean>(false);
  const intentionalSignOutRef = useRef<boolean>(false);

  useEffect(() => {
    if (!supabase || typeof window === 'undefined') {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setSession(null);
          setUser(null);
          setSessionExpiredMessage(mapSupabaseAuthError(error, 'login'));
          return;
        }
        const initialSession = data.session ?? null;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        if (initialSession?.user) {
          hadAuthenticatedUserRef.current = true;
          void syncUserProfileAndEvent(initialSession.user, 'session_resume');
        }
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setUser(null);
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }

      if (nextSession?.user) {
        hadAuthenticatedUserRef.current = true;
        intentionalSignOutRef.current = false;
        setSessionExpiredMessage(null);
        setSession(nextSession);
        setUser(nextSession.user);
      } else {
        setSession(null);
        setUser(null);
        if (event === 'SIGNED_OUT') {
          if (hadAuthenticatedUserRef.current && !intentionalSignOutRef.current) {
            setSessionExpiredMessage(AUTH_MESSAGES.SESSION_EXPIRED);
          }
          hadAuthenticatedUserRef.current = false;
          intentionalSignOutRef.current = false;
        }
      }

      setLoading(false);
    });

    return () => {
      mounted = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, rememberMe: boolean): Promise<AuthActionResult> => {
      if (!supabase) {
        return { ok: false, message: AUTH_MESSAGES.NOT_CONFIGURED };
      }

      setAuthRememberMe(rememberMe);
      setSessionExpiredMessage(null);

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          return {
            ok: false,
            message: mapSupabaseAuthError(error, 'login'),
          };
        }

        if (!data.session || !data.user) {
          return {
            ok: false,
            message: AUTH_MESSAGES.INVALID_CREDENTIALS,
          };
        }

        hadAuthenticatedUserRef.current = true;
        intentionalSignOutRef.current = false;
        setSession(data.session);
        setUser(data.user);
        void syncUserProfileAndEvent(data.user, 'sign_in');

        return {
          ok: true,
          message: AUTH_MESSAGES.LOGIN_SUCCESS,
          sessionEstablished: true,
        };
      } catch (err) {
        return {
          ok: false,
          message: mapSupabaseAuthError(err, 'login'),
        };
      }
    },
    []
  );

  const signUp = useCallback(
    async (fullName: string, email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { ok: false, message: AUTH_MESSAGES.NOT_CONFIGURED };
      }

      setAuthRememberMe(true);
      setSessionExpiredMessage(null);

      try {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/?page=dashboard` : undefined;

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
            },
            emailRedirectTo: redirectTo,
          },
        });

        if (error) {
          return {
            ok: false,
            message: mapSupabaseAuthError(error, 'signup'),
          };
        }

        // Supabase returns a user with empty identities when email already exists and confirmations are enabled
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            ok: false,
            message: AUTH_MESSAGES.DUPLICATE_ACCOUNT,
          };
        }

        if (data.session && data.user) {
          hadAuthenticatedUserRef.current = true;
          intentionalSignOutRef.current = false;
          setSession(data.session);
          setUser(data.user);
          void syncUserProfileAndEvent(data.user, 'sign_up');

          return {
            ok: true,
            message: AUTH_MESSAGES.SIGNUP_SUCCESS,
            sessionEstablished: true,
            needsEmailVerification: false,
          };
        }

        return {
          ok: true,
          message: AUTH_MESSAGES.EMAIL_VERIFICATION,
          sessionEstablished: false,
          needsEmailVerification: true,
        };
      } catch (err) {
        return {
          ok: false,
          message: mapSupabaseAuthError(err, 'signup'),
        };
      }
    },
    []
  );

  const signOut = useCallback(async (): Promise<void> => {
    intentionalSignOutRef.current = true;
    hadAuthenticatedUserRef.current = false;
    setIsPasswordRecovery(false);
    setSessionExpiredMessage(null);

    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Still clear in-memory auth state on local network failure
      }
    }

    setSession(null);
    setUser(null);
  }, []);

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return { ok: false, message: AUTH_MESSAGES.NOT_CONFIGURED };
    }

    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/?page=login` : undefined;

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });

      if (error) {
        return {
          ok: false,
          message: mapSupabaseAuthError(error, 'reset'),
        };
      }

      return {
        ok: true,
        message: AUTH_MESSAGES.RESET_SENT,
      };
    } catch (err) {
      return {
        ok: false,
        message: mapSupabaseAuthError(err, 'reset'),
      };
    }
  }, []);

  const updateRecoveredPassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { ok: false, message: AUTH_MESSAGES.NOT_CONFIGURED };
      }

      try {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          return {
            ok: false,
            message: mapSupabaseAuthError(error, 'update_password'),
          };
        }
        setIsPasswordRecovery(false);
        return {
          ok: true,
          message: AUTH_MESSAGES.PASSWORD_UPDATED,
        };
      } catch (err) {
        return {
          ok: false,
          message: mapSupabaseAuthError(err, 'update_password'),
        };
      }
    },
    []
  );

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      displayName: extractDisplayName(user),
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      clearPasswordRecovery,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updateRecoveredPassword,
    }),
    [
      user,
      session,
      loading,
      isPasswordRecovery,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      clearPasswordRecovery,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updateRecoveredPassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
