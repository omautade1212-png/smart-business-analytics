import { createClient, SupabaseClient, SupportedStorage } from '@supabase/supabase-js';

const REMEMBER_PREF_KEY = 'sbap_auth_remember_pref';

function isRealValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^(MY_|YOUR_|<|REPLACE_)/i.test(trimmed)) return false;
  return true;
}

function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
const rawUrl = metaEnv?.VITE_SUPABASE_URL?.trim();
const rawPublishableKey = (
  metaEnv?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  metaEnv?.VITE_SUPABASE_ANON_KEY
)?.trim();

export const isSupabaseConfigured: boolean = Boolean(
  isRealValue(rawUrl) && isValidSupabaseUrl(rawUrl) && isRealValue(rawPublishableKey)
);

function getRememberPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = window.localStorage.getItem(REMEMBER_PREF_KEY);
    return stored === null ? true : stored === 'true';
  } catch {
    return true;
  }
}

export function setAuthRememberMe(remember: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBER_PREF_KEY, remember ? 'true' : 'false');
  } catch {
    // Ignore storage restriction errors gracefully
  }
}

/**
 * Storage adapter delegating Supabase session persistence to localStorage when
 * "Remember Me" is enabled, or sessionStorage when disabled. Never stores passwords
 * or simulated login flags.
 */
const rememberAwareStorage: SupportedStorage = {
  getItem: (key: string): string | null => {
    if (typeof window === 'undefined') return null;
    try {
      const fromLocal = window.localStorage.getItem(key);
      if (fromLocal !== null) return fromLocal;
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    if (typeof window === 'undefined') return;
    try {
      const remember = getRememberPreference();
      if (remember) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage quota / privacy mode errors gracefully
    }
  },
  removeItem: (key: string): void => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage errors gracefully
    }
  },
};

export const supabase: SupabaseClient | null =
  isSupabaseConfigured && rawUrl && rawPublishableKey
    ? createClient(rawUrl, rawPublishableKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          storage: rememberAwareStorage,
        },
      })
    : null;
