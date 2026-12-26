import {
  BusinessInsight,
  CurrencyCode,
  DataQualityReport,
  DateRangePreset,
  NormalizedExpenseRecord,
  NormalizedSaleRecord,
} from '../types/analytics';

// Legacy global keys (preserved untouched — never exposed or reassigned to any authenticated user)
export const LEGACY_USER_STORAGE_KEY = 'sbap_user_workspace_v1';
export const LEGACY_DEMO_MODE_KEY = 'sbap_demo_mode_v1';

// Per-user namespaced keys
const USER_STORAGE_PREFIX = 'sbap_user_workspace_v2:';
const DEMO_MODE_PREFIX = 'sbap_demo_mode_v2:';

function normalizeUserKey(userId: string | null | undefined): string | null {
  if (typeof userId !== 'string') return null;
  const trimmed = userId.trim();
  if (!trimmed) return null;
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getWorkspaceStorageKey(userId: string): string | null {
  const safeId = normalizeUserKey(userId);
  return safeId ? `${USER_STORAGE_PREFIX}${safeId}` : null;
}

function getDemoStorageKey(userId: string): string | null {
  const safeId = normalizeUserKey(userId);
  return safeId ? `${DEMO_MODE_PREFIX}${safeId}` : null;
}

export interface PersistedWorkspace {
  ownerUserId?: string;
  currency: CurrencyCode;
  datePreset: DateRangePreset;
  customStart?: string;
  customEnd?: string;
  sales: NormalizedSaleRecord[];
  expenses: NormalizedExpenseRecord[];
  salesReport: DataQualityReport | null;
  expensesReport: DataQualityReport | null;
  insights?: BusinessInsight[];
  insightsGeneratedAt?: string | null;
  activeHistoryReportId?: string | null;
}

export function loadUserWorkspace(userId: string | null | undefined): PersistedWorkspace | null {
  if (!userId || typeof window === 'undefined') return null;
  const storageKey = getWorkspaceStorageKey(userId);
  if (!storageKey) return null;

  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWorkspace;
    if (!parsed || typeof parsed !== 'object') return null;

    // Defense-in-depth owner verification
    if (parsed.ownerUserId && parsed.ownerUserId !== userId) {
      return null;
    }

    return {
      ownerUserId: userId,
      currency: parsed.currency ?? 'INR',
      datePreset: parsed.datePreset ?? '30d',
      customStart: parsed.customStart,
      customEnd: parsed.customEnd,
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      salesReport: parsed.salesReport ?? null,
      expensesReport: parsed.expensesReport ?? null,
      activeHistoryReportId: parsed.activeHistoryReportId ?? null,
    };
  } catch {
    return null;
  }
}

export function saveUserWorkspace(
  userId: string | null | undefined,
  data: PersistedWorkspace
): void {
  if (!userId || typeof window === 'undefined') return;
  const storageKey = getWorkspaceStorageKey(userId);
  if (!storageKey) return;

  try {
    const payload: PersistedWorkspace = {
      ...data,
      ownerUserId: userId,
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully; data remains in active React state
  }
}

export function clearUserWorkspace(userId: string | null | undefined): void {
  if (!userId || typeof window === 'undefined') return;
  const workspaceKey = getWorkspaceStorageKey(userId);
  const demoKey = getDemoStorageKey(userId);

  try {
    if (workspaceKey) localStorage.removeItem(workspaceKey);
    if (demoKey) localStorage.removeItem(demoKey);
  } catch {
    // Ignore storage errors
  }
}

export function loadDemoModeFlag(userId: string | null | undefined): boolean {
  if (!userId || typeof window === 'undefined') return false;
  const demoKey = getDemoStorageKey(userId);
  if (!demoKey) return false;

  try {
    return localStorage.getItem(demoKey) === 'true';
  } catch {
    return false;
  }
}

export function saveDemoModeFlag(userId: string | null | undefined, isDemo: boolean): void {
  if (!userId || typeof window === 'undefined') return;
  const demoKey = getDemoStorageKey(userId);
  if (!demoKey) return;

  try {
    if (isDemo) {
      localStorage.setItem(demoKey, 'true');
    } else {
      localStorage.removeItem(demoKey);
    }
  } catch {
    // Ignore storage errors
  }
}
