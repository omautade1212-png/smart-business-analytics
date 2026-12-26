import { Loader2 } from 'lucide-react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientBackground3D } from './components/AmbientBackground3D';
import { DashboardPage } from './components/DashboardPage';
import { Footer } from './components/Footer';
import { HistoricalReportView } from './components/HistoricalReportView';
import { HistoryPage } from './components/HistoryPage';
import { HomePage } from './components/HomePage';
import { LoginPage } from './components/LoginPage';
import { PageTransitionShell } from './components/MotionPrimitives';
import { Navbar } from './components/Navbar';
import { SignUpPage } from './components/SignUpPage';
import { UploadDataPage } from './components/UploadDataPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { buildDemoDataset } from './data/demoDataset';
import {
  AppPage,
  CurrencyCode,
  DataQualityReport,
  DateRangePreset,
  HistoricalReportRecord,
  NormalizedExpenseRecord,
  NormalizedSaleRecord,
} from './types/analytics';
import { computeBusinessAnalytics } from './utils/analyticsEngine';
import {
  buildHistoricalReportRecord,
  clearAllHistoryReports,
  deleteHistoryReport,
  generateReportId,
  HistoryStorageError,
  loadHistoryReports,
  renameHistoryReport,
  saveHistoryReport,
} from './utils/historyStorage';
import {
  clearUserWorkspace,
  loadDemoModeFlag,
  loadUserWorkspace,
  saveDemoModeFlag,
  saveUserWorkspace,
} from './utils/storage';
import {
  clearCloudHistoryReports,
  clearCloudWorkspace,
  deleteCloudHistoryReport,
  loadCloudHistoryReports,
  loadCloudWorkspace,
  renameCloudHistoryReport,
  saveCloudWorkspace,
  upsertCloudHistoryReport,
} from './utils/supabaseDataSync';

const VALID_PAGES: ReadonlySet<AppPage> = new Set([
  'home',
  'dashboard',
  'upload',
  'history',
  'login',
  'signup',
]);
const PROTECTED_PAGES: ReadonlySet<AppPage> = new Set(['dashboard', 'upload', 'history']);

function resolveInitialPage(hasActiveData: boolean): AppPage {
  if (typeof window === 'undefined') return 'home';

  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const pageParam = new URLSearchParams(window.location.search).get('page')?.toLowerCase() ?? '';

  if (
    pathname === '/insights' ||
    pathname === '/ai-insights' ||
    hash === 'insights' ||
    hash === 'ai-insights' ||
    pageParam === 'insights' ||
    pageParam === 'ai-insights'
  ) {
    window.history.replaceState(null, '', '/');
    return hasActiveData ? 'dashboard' : 'home';
  }

  const candidate = (pathname.slice(1) || hash || pageParam) as AppPage;
  if (VALID_PAGES.has(candidate)) {
    return candidate;
  }

  return 'home';
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

function AppShell() {
  const { user, loading: authLoading, isPasswordRecovery, signOut } = useAuth();
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [intendedPage, setIntendedPage] = useState<AppPage | null>(null);
  const pendingDemoRef = useRef<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('30d');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  // User business records (isolated from demo data)
  const [userSales, setUserSales] = useState<NormalizedSaleRecord[]>([]);
  const [userExpenses, setUserExpenses] = useState<NormalizedExpenseRecord[]>([]);
  const [userSalesReport, setUserSalesReport] = useState<DataQualityReport | null>(null);
  const [userExpensesReport, setUserExpensesReport] = useState<DataQualityReport | null>(null);

  // Demo business records (loaded only on explicit Try Demo)
  const [demoData, setDemoData] = useState<ReturnType<typeof buildDemoDataset> | null>(null);

  // Business Analysis History state (IndexedDB persisted)
  const [historyReports, setHistoryReports] = useState<HistoricalReportRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [activeHistoryReportId, setActiveHistoryReportId] = useState<string | null>(null);
  const [viewingReportId, setViewingReportId] = useState<string | null>(null);
  const historyReportsRef = useRef<HistoricalReportRecord[]>([]);
  const hydratedUserIdRef = useRef<string | null>(null);
  const activeUserId = user?.id ?? null;

  useEffect(() => {
    historyReportsRef.current = historyReports;
  }, [historyReports]);

  // Helper to clear all in-memory user business data (never deletes persistent records)
  const resetInMemoryWorkspace = useCallback((nextHistoryLoading: boolean) => {
    setIsDemoMode(false);
    setDemoData(null);
    setCurrency('INR');
    setDatePreset('30d');
    setCustomStart('');
    setCustomEnd('');
    setUserSales([]);
    setUserExpenses([]);
    setUserSalesReport(null);
    setUserExpensesReport(null);
    setActiveHistoryReportId(null);
    setViewingReportId(null);
    setHistoryReports([]);
    setHistoryError(null);
    setHistoryLoading(nextHistoryLoading);
  }, []);

  // Resolve initial URL once auth finishes settling
  const didResolveInitialRouteRef = useRef<boolean>(false);

  // Hydrate strictly per authenticated user ID; immediately wipe stale state on logout or user switch
  useEffect(() => {
    if (authLoading) return;

    // Signed out: immediately clear all previous user's in-memory business & history state
    if (!activeUserId) {
      hydratedUserIdRef.current = null;
      resetInMemoryWorkspace(false);
      if (!didResolveInitialRouteRef.current) {
        didResolveInitialRouteRef.current = true;
        const requested = resolveInitialPage(false);
        if (PROTECTED_PAGES.has(requested)) {
          setIntendedPage(requested);
          setActivePage('login');
        } else {
          setActivePage(requested);
        }
      }
      return;
    }

    // Account switched (or initial login): wipe previous user's state BEFORE hydrating new user
    let cancelled = false;
    hydratedUserIdRef.current = null;
    resetInMemoryWorkspace(true);

    const savedDemo = loadDemoModeFlag(activeUserId);
    const savedLocalWorkspace = loadUserWorkspace(activeUserId);

    const hasLocalUserData = Boolean(
      savedLocalWorkspace &&
        (savedLocalWorkspace.sales.length > 0 || savedLocalWorkspace.expenses.length > 0)
    );
    const willActivateDemo = Boolean(savedDemo && !hasLocalUserData);

    if (savedLocalWorkspace) {
      setCurrency(savedLocalWorkspace.currency);
      setDatePreset(savedLocalWorkspace.datePreset);
      setCustomStart(savedLocalWorkspace.customStart ?? '');
      setCustomEnd(savedLocalWorkspace.customEnd ?? '');
      setUserSales(savedLocalWorkspace.sales);
      setUserExpenses(savedLocalWorkspace.expenses);
      setUserSalesReport(savedLocalWorkspace.salesReport);
      setUserExpensesReport(savedLocalWorkspace.expensesReport);
      setActiveHistoryReportId(savedLocalWorkspace.activeHistoryReportId ?? null);
    }

    if (willActivateDemo) {
      setDemoData(buildDemoDataset());
      setIsDemoMode(true);
    }

    if (!didResolveInitialRouteRef.current) {
      didResolveInitialRouteRef.current = true;
      setActivePage(resolveInitialPage(hasLocalUserData || willActivateDemo));
    }

    // Mark hydrated for local persistence only after synchronous wipe & local hydration complete
    hydratedUserIdRef.current = activeUserId;

    // Load user-specific IndexedDB reports + Supabase cloud reports & cloud workspace
    Promise.all([
      loadHistoryReports(activeUserId).catch((err) => {
        if (!cancelled) {
          setHistoryError(
            err instanceof HistoryStorageError
              ? err.message
              : 'Unable to load saved business analysis history from browser storage.'
          );
        }
        return [] as HistoricalReportRecord[];
      }),
      loadCloudHistoryReports(activeUserId),
      loadCloudWorkspace(activeUserId),
    ])
      .then(([localReports, cloudReports, cloudWorkspace]) => {
        if (cancelled) return;

        // Merge user's local IndexedDB reports and cloud reports (never from another account)
        const mergedMap = new Map<string, HistoricalReportRecord>();
        for (const report of localReports) {
          mergedMap.set(report.id, report);
        }
        if (cloudReports) {
          for (const report of cloudReports) {
            const existing = mergedMap.get(report.id);
            if (!existing || report.updatedAt >= existing.updatedAt) {
              mergedMap.set(report.id, report);
              // Keep this user's local IndexedDB copy up to date
              void saveHistoryReport(activeUserId, report).catch(() => {});
            }
          }
        }
        const merged = Array.from(mergedMap.values());
        merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setHistoryReports(merged);
        if (localReports.length > 0 || cloudReports !== null) {
          setHistoryError(null);
        }

        // If browser has no local workspace for this user yet, restore from their Supabase cloud workspace
        if (!hasLocalUserData && cloudWorkspace && (cloudWorkspace.sales.length > 0 || cloudWorkspace.expenses.length > 0)) {
          setIsDemoMode(false);
          setDemoData(null);
          setCurrency(cloudWorkspace.currency);
          setDatePreset(cloudWorkspace.datePreset);
          setCustomStart(cloudWorkspace.customStart ?? '');
          setCustomEnd(cloudWorkspace.customEnd ?? '');
          setUserSales(cloudWorkspace.sales);
          setUserExpenses(cloudWorkspace.expenses);
          setUserSalesReport(cloudWorkspace.salesReport);
          setUserExpensesReport(cloudWorkspace.expensesReport);
          setActiveHistoryReportId(cloudWorkspace.activeHistoryReportId ?? null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, activeUserId, resetInMemoryWorkspace]);

  // Protect Dashboard, Upload Data, and History routes when auth state settles
  useEffect(() => {
    if (authLoading) return;

    if (isPasswordRecovery && activePage !== 'login') {
      setActivePage('login');
      if (typeof window !== 'undefined') {
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (currentUrl !== '/?page=login') {
          window.history.replaceState({ page: 'login' }, '', '/?page=login');
        }
      }
      return;
    }

    if (!user && PROTECTED_PAGES.has(activePage)) {
      setIntendedPage(activePage);
      setActivePage('login');
      if (typeof window !== 'undefined') {
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (currentUrl !== '/?page=login') {
          window.history.replaceState({ page: 'login' }, '', '/?page=login');
        }
      }
    }
  }, [authLoading, user, activePage, isPasswordRecovery]);

  // Sync legacy /insights redirects and browser Back/Forward navigation
  useEffect(() => {
    const handleLocationChange = () => {
      const hasData = isDemoMode || userSales.length > 0 || userExpenses.length > 0;
      const nextPage = resolveInitialPage(hasData);
      setViewingReportId(null);

      if (!authLoading && !user && PROTECTED_PAGES.has(nextPage)) {
        setIntendedPage(nextPage);
        setActivePage('login');
        if (typeof window !== 'undefined') {
          window.history.replaceState({ page: 'login' }, '', '/?page=login');
        }
        return;
      }

      setActivePage(nextPage);
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, [isDemoMode, userSales.length, userExpenses.length, authLoading, user]);

  // Persist user workspace changes strictly into the active authenticated user's namespace
  useEffect(() => {
    if (!activeUserId || hydratedUserIdRef.current !== activeUserId || isDemoMode) return;

    const payload = {
      ownerUserId: activeUserId,
      currency,
      datePreset,
      customStart,
      customEnd,
      sales: userSales,
      expenses: userExpenses,
      salesReport: userSalesReport,
      expensesReport: userExpensesReport,
      activeHistoryReportId,
    };

    saveUserWorkspace(activeUserId, payload);
    if (userSales.length > 0 || userExpenses.length > 0) {
      void saveCloudWorkspace(payload, activeUserId);
    }
  }, [
    activeUserId,
    isDemoMode,
    currency,
    datePreset,
    customStart,
    customEnd,
    userSales,
    userExpenses,
    userSalesReport,
    userExpensesReport,
    activeHistoryReportId,
  ]);

  const activeSales = isDemoMode ? demoData?.sales ?? [] : userSales;
  const activeExpenses = isDemoMode ? demoData?.expenses ?? [] : userExpenses;
  const activeSalesReport = isDemoMode ? demoData?.salesReport ?? null : userSalesReport;
  const activeExpensesReport = isDemoMode ? demoData?.expensesReport ?? null : userExpensesReport;

  const analytics = useMemo(
    () =>
      computeBusinessAnalytics(
        activeSales,
        activeExpenses,
        datePreset,
        customStart,
        customEnd
      ),
    [activeSales, activeExpenses, datePreset, customStart, customEnd]
  );

  const persistHistoryRecord = useCallback(
    async (record: HistoricalReportRecord) => {
      if (!activeUserId) return;
      try {
        await saveHistoryReport(activeUserId, record);
        setHistoryReports((prev) => {
          const next = [record, ...prev.filter((r) => r.id !== record.id)];
          next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return next;
        });
        setHistoryError(null);
        void upsertCloudHistoryReport(record, activeUserId);
      } catch (err) {
        setHistoryError(
          err instanceof HistoryStorageError
            ? err.message
            : 'Unable to save this analysis report to browser storage.'
        );
      }
    },
    [activeUserId]
  );

  const navigateInternal = useCallback((targetPage: AppPage, replace = false) => {
    setActivePage(targetPage);
    setViewingReportId(null);

    if (typeof window !== 'undefined') {
      const targetUrl = targetPage === 'home' ? '/' : `/?page=${targetPage}`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== targetUrl) {
        if (replace) {
          window.history.replaceState({ page: targetPage }, '', targetUrl);
        } else {
          window.history.pushState({ page: targetPage }, '', targetUrl);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleNavigate = useCallback(
    (page: AppPage) => {
      const targetPage: AppPage = VALID_PAGES.has(page) ? page : 'home';

      if (PROTECTED_PAGES.has(targetPage) && !user) {
        setIntendedPage(targetPage);
        navigateInternal('login');
        return;
      }

      if (targetPage === 'home' || targetPage === 'login' || targetPage === 'signup') {
        pendingDemoRef.current = false;
      }

      navigateInternal(targetPage);
    },
    [user, navigateInternal]
  );

  const handleTryDemo = useCallback(() => {
    if (!user?.id) {
      pendingDemoRef.current = true;
      setIntendedPage('dashboard');
      navigateInternal('login');
      return;
    }

    const built = buildDemoDataset();
    setDemoData(built);
    setIsDemoMode(true);
    saveDemoModeFlag(user.id, true);
    setDatePreset('30d');
    navigateInternal('dashboard');
  }, [user?.id, navigateInternal]);

  const handleAuthenticated = useCallback(() => {
    const destination: AppPage =
      intendedPage && PROTECTED_PAGES.has(intendedPage) ? intendedPage : 'dashboard';
    setIntendedPage(null);

    if (pendingDemoRef.current) {
      pendingDemoRef.current = false;
      const built = buildDemoDataset();
      setDemoData(built);
      setIsDemoMode(true);
      if (user?.id) {
        saveDemoModeFlag(user.id, true);
      }
      setDatePreset('30d');
      navigateInternal('dashboard', true);
      return;
    }

    navigateInternal(destination, true);
  }, [intendedPage, navigateInternal, user?.id]);

  const handleSignOut = useCallback(async () => {
    hydratedUserIdRef.current = null;
    pendingDemoRef.current = false;
    setIntendedPage(null);
    resetInMemoryWorkspace(false);
    await signOut();
    // Persistent per-user localStorage/IndexedDB/Supabase records remain intact for their owner
    navigateInternal('home', true);
  }, [signOut, navigateInternal, resetInMemoryWorkspace]);

  const handleClearData = useCallback(() => {
    setIsDemoMode(false);
    setDemoData(null);
    setUserSales([]);
    setUserExpenses([]);
    setUserSalesReport(null);
    setUserExpensesReport(null);
    setActiveHistoryReportId(null);
    if (activeUserId) {
      clearUserWorkspace(activeUserId);
      void clearCloudWorkspace(activeUserId);
    }
  }, [activeUserId]);

  const handleCommitSales = useCallback(
    (records: NormalizedSaleRecord[], report: DataQualityReport) => {
      const nextExpenses = isDemoMode ? [] : userExpenses;
      const nextExpensesReport = isDemoMode ? null : userExpensesReport;
      const nextPreset: DateRangePreset = report.dateRange ? '30d' : datePreset;

      if (isDemoMode) {
        setIsDemoMode(false);
        setDemoData(null);
        if (activeUserId) saveDemoModeFlag(activeUserId, false);
        // Ensure clean slate when leaving Demo mode
        setUserExpenses([]);
        setUserExpensesReport(null);
      }

      setUserSales(records);
      setUserSalesReport(report);
      if (report.dateRange) {
        setDatePreset('30d');
      }

      const nextAnalytics = computeBusinessAnalytics(
        records,
        nextExpenses,
        nextPreset,
        customStart,
        customEnd
      );

      if (nextAnalytics.hasSales || nextAnalytics.hasExpenses) {
        // Enrich an expenses-first session on its first sales upload; otherwise create a new independent report
        const canEnrichActive =
          !isDemoMode &&
          userSales.length === 0 &&
          userExpenses.length > 0 &&
          activeHistoryReportId !== null;
        const targetId =
          canEnrichActive && activeHistoryReportId ? activeHistoryReportId : generateReportId();
        const existingRecord = canEnrichActive
          ? historyReportsRef.current.find((r) => r.id === targetId)
          : undefined;

        const historyRecord = buildHistoricalReportRecord({
          id: targetId,
          existing: existingRecord,
          isDemo: false,
          currency,
          datePreset: nextPreset,
          customStart,
          customEnd,
          salesReport: report,
          expensesReport: nextExpensesReport,
          analytics: nextAnalytics,
          insights: [],
          insightsModel: null,
          insightsLatencyMs: null,
          insightsGeneratedAt: null,
        });

        setActiveHistoryReportId(targetId);
        void persistHistoryRecord(historyRecord);
      } else {
        setActiveHistoryReportId(null);
      }
    },
    [
      isDemoMode,
      userSales.length,
      userExpenses,
      userExpensesReport,
      activeHistoryReportId,
      datePreset,
      customStart,
      customEnd,
      currency,
      activeUserId,
      persistHistoryRecord,
    ]
  );

  const handleCommitExpenses = useCallback(
    (records: NormalizedExpenseRecord[], report: DataQualityReport) => {
      const nextSales = isDemoMode ? [] : userSales;
      const nextSalesReport = isDemoMode ? null : userSalesReport;

      if (isDemoMode) {
        setIsDemoMode(false);
        setDemoData(null);
        if (activeUserId) saveDemoModeFlag(activeUserId, false);
        setUserSales([]);
        setUserSalesReport(null);
      }

      setUserExpenses(records);
      setUserExpensesReport(report);

      const nextAnalytics = computeBusinessAnalytics(
        nextSales,
        records,
        datePreset,
        customStart,
        customEnd
      );

      if (nextAnalytics.hasSales || nextAnalytics.hasExpenses) {
        // Enrich a sales-only session when adding expenses for the first time; otherwise create a new independent report
        const canEnrichActive =
          !isDemoMode &&
          userExpenses.length === 0 &&
          userSales.length > 0 &&
          activeHistoryReportId !== null;
        const targetId =
          canEnrichActive && activeHistoryReportId ? activeHistoryReportId : generateReportId();
        const existingRecord = canEnrichActive
          ? historyReportsRef.current.find((r) => r.id === targetId)
          : undefined;

        const historyRecord = buildHistoricalReportRecord({
          id: targetId,
          existing: existingRecord,
          isDemo: false,
          currency,
          datePreset,
          customStart,
          customEnd,
          salesReport: nextSalesReport,
          expensesReport: report,
          analytics: nextAnalytics,
          insights: [],
          insightsModel: null,
          insightsLatencyMs: null,
          insightsGeneratedAt: null,
        });

        setActiveHistoryReportId(targetId);
        void persistHistoryRecord(historyRecord);
      } else {
        setActiveHistoryReportId(null);
      }
    },
    [
      isDemoMode,
      userSales,
      userSalesReport,
      userExpenses.length,
      activeHistoryReportId,
      datePreset,
      customStart,
      customEnd,
      currency,
      activeUserId,
      persistHistoryRecord,
    ]
  );

  const syncActiveReportViewSettings = useCallback(
    (
      nextCurrency: CurrencyCode,
      nextPreset: DateRangePreset,
      nextStart: string,
      nextEnd: string
    ) => {
      if (
        isDemoMode ||
        !activeHistoryReportId ||
        (userSales.length === 0 && userExpenses.length === 0)
      ) {
        return;
      }
      const existing = historyReportsRef.current.find((r) => r.id === activeHistoryReportId);
      if (!existing) return;

      const updatedAnalytics = computeBusinessAnalytics(
        userSales,
        userExpenses,
        nextPreset,
        nextStart,
        nextEnd
      );

      const updatedRecord = buildHistoricalReportRecord({
        id: activeHistoryReportId,
        existing,
        isDemo: false,
        currency: nextCurrency,
        datePreset: nextPreset,
        customStart: nextStart,
        customEnd: nextEnd,
        salesReport: userSalesReport,
        expensesReport: userExpensesReport,
        analytics: updatedAnalytics,
      });

      void persistHistoryRecord(updatedRecord);
    },
    [
      isDemoMode,
      activeHistoryReportId,
      userSales,
      userExpenses,
      userSalesReport,
      userExpensesReport,
      persistHistoryRecord,
    ]
  );

  const handleCurrencyChange = useCallback(
    (nextCurrency: CurrencyCode) => {
      setCurrency(nextCurrency);
      syncActiveReportViewSettings(nextCurrency, datePreset, customStart, customEnd);
    },
    [datePreset, customStart, customEnd, syncActiveReportViewSettings]
  );

  const handleDatePresetChange = useCallback(
    (nextPreset: DateRangePreset) => {
      setDatePreset(nextPreset);
      syncActiveReportViewSettings(currency, nextPreset, customStart, customEnd);
    },
    [currency, customStart, customEnd, syncActiveReportViewSettings]
  );

  const handleCustomRangeChange = useCallback(
    (start: string, end: string) => {
      setCustomStart(start);
      setCustomEnd(end);
      syncActiveReportViewSettings(currency, datePreset, start, end);
    },
    [currency, datePreset, syncActiveReportViewSettings]
  );

  const handleViewHistoricalReport = useCallback((reportId: string) => {
    setViewingReportId(reportId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRenameHistoricalReport = useCallback(
    async (reportId: string, newName: string) => {
      if (!activeUserId) return;
      const trimmed = newName.trim();
      if (!trimmed) return;
      try {
        let updated = await renameHistoryReport(activeUserId, reportId, trimmed);
        if (!updated) {
          const fallback = historyReportsRef.current.find((r) => r.id === reportId);
          if (fallback) {
            updated = {
              ...fallback,
              name: trimmed,
              updatedAt: new Date().toISOString(),
            };
            await saveHistoryReport(activeUserId, updated);
          }
        }
        if (updated) {
          setHistoryReports((prev) => prev.map((r) => (r.id === updated!.id ? updated! : r)));
          setHistoryError(null);
          void renameCloudHistoryReport(reportId, updated.name, activeUserId);
        }
      } catch (err) {
        setHistoryError(
          err instanceof HistoryStorageError
            ? err.message
            : 'Unable to rename the saved history report.'
        );
      }
    },
    [activeUserId]
  );

  const handleDeleteHistoricalReport = useCallback(
    async (reportId: string) => {
      if (!activeUserId) return;
      try {
        await deleteHistoryReport(activeUserId, reportId);
        setHistoryReports((prev) => prev.filter((r) => r.id !== reportId));
        if (viewingReportId === reportId) {
          setViewingReportId(null);
        }
        if (activeHistoryReportId === reportId) {
          setActiveHistoryReportId(null);
        }
        setHistoryError(null);
        void deleteCloudHistoryReport(reportId, activeUserId);
      } catch (err) {
        setHistoryError(
          err instanceof HistoryStorageError
            ? err.message
            : 'Unable to delete the selected history report.'
        );
      }
    },
    [viewingReportId, activeHistoryReportId, activeUserId]
  );

  const handleClearAllHistory = useCallback(async () => {
    if (!activeUserId) return;
    try {
      await clearAllHistoryReports(activeUserId);
      setHistoryReports([]);
      setViewingReportId(null);
      setActiveHistoryReportId(null);
      setHistoryError(null);
      void clearCloudHistoryReports(activeUserId);
    } catch (err) {
      setHistoryError(
        err instanceof HistoryStorageError
          ? err.message
          : 'Unable to clear saved business history.'
      );
    }
  }, [activeUserId]);

  const viewingHistoricalReport = useMemo(
    () => (viewingReportId ? historyReports.find((r) => r.id === viewingReportId) ?? null : null),
    [viewingReportId, historyReports]
  );

  const isAuthPage = activePage === 'login' || activePage === 'signup';
  const isWaitingForProtectedAuth = authLoading && PROTECTED_PAGES.has(activePage);

  const routeKey = isWaitingForProtectedAuth
    ? 'auth-loading'
    : activePage === 'history' && viewingHistoricalReport
      ? `history-${viewingHistoricalReport.id}`
      : activePage;

  return (
    <MotionConfig reducedMotion="user">
      {isAuthPage ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F8FAFC]"
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(60% 50% at 82% 10%, rgba(99, 102, 241, 0.08), transparent 72%), radial-gradient(48% 46% at 12% 82%, rgba(79, 70, 229, 0.06), transparent 70%), linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 52%, #EEF2FF 100%)',
            }}
          />
          <div
            className="saas-grid-pattern absolute inset-0 opacity-45"
            style={{
              maskImage:
                'radial-gradient(ellipse 80% 70% at 50% 45%, rgba(0,0,0,0.8), transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 80% 70% at 50% 45%, rgba(0,0,0,0.8), transparent 100%)',
            }}
          />
        </div>
      ) : (
        <AmbientBackground3D
          mode={activePage === 'dashboard' || activePage === 'upload' ? 'focused' : 'full'}
        />
      )}

      <div className="relative z-10 flex min-h-screen flex-col text-slate-900">
        <Navbar
          activePage={activePage}
          onNavigate={handleNavigate}
          onSignOut={() => void handleSignOut()}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <PageTransitionShell key={routeKey} routeKey={routeKey}>
              {isWaitingForProtectedAuth && (
                <div className="flex min-h-[calc(100vh-180px)] items-center justify-center px-6 py-16">
                  <div className="saas-card flex items-center gap-3 rounded-2xl px-6 py-4 text-sm font-medium text-slate-700">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    <span>Checking your session...</span>
                  </div>
                </div>
              )}

              {!isWaitingForProtectedAuth && activePage === 'home' && (
                <HomePage
                  onNavigate={handleNavigate}
                  onTryDemo={handleTryDemo}
                  previewAnalytics={analytics.hasSales || analytics.hasExpenses ? analytics : null}
                  previewCurrency={currency}
                  isDemoActive={isDemoMode}
                />
              )}

              {!isWaitingForProtectedAuth && activePage === 'login' && (
                <LoginPage
                  onNavigate={handleNavigate}
                  onAuthenticated={handleAuthenticated}
                  intendedPage={intendedPage}
                />
              )}

              {!isWaitingForProtectedAuth && activePage === 'signup' && (
                <SignUpPage
                  onNavigate={handleNavigate}
                  onAuthenticated={handleAuthenticated}
                />
              )}

              {!isWaitingForProtectedAuth && user && activePage === 'dashboard' && (
                <DashboardPage
                  analytics={analytics}
                  currency={currency}
                  onCurrencyChange={handleCurrencyChange}
                  datePreset={datePreset}
                  customStart={customStart}
                  customEnd={customEnd}
                  onDatePresetChange={handleDatePresetChange}
                  onCustomRangeChange={handleCustomRangeChange}
                  isDemoMode={isDemoMode}
                  salesReport={activeSalesReport}
                  expensesReport={activeExpensesReport}
                  onNavigate={handleNavigate}
                  onTryDemo={handleTryDemo}
                  onClearData={handleClearData}
                />
              )}

              {!isWaitingForProtectedAuth && user && activePage === 'upload' && (
                <UploadDataPage
                  isDemoMode={isDemoMode}
                  currency={currency}
                  onCurrencyChange={handleCurrencyChange}
                  existingSalesReport={activeSalesReport}
                  existingExpensesReport={activeExpensesReport}
                  onCommitSales={handleCommitSales}
                  onCommitExpenses={handleCommitExpenses}
                  onClearData={handleClearData}
                  onTryDemo={handleTryDemo}
                  onGoToDashboard={() => handleNavigate('dashboard')}
                />
              )}

              {!isWaitingForProtectedAuth &&
                user &&
                activePage === 'history' &&
                (viewingHistoricalReport ? (
                  <HistoricalReportView
                    report={viewingHistoricalReport}
                    onBackToHistory={() => {
                      setViewingReportId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onReturnToDashboard={() => handleNavigate('dashboard')}
                  />
                ) : (
                  <HistoryPage
                    reports={historyReports}
                    loading={historyLoading}
                    storageError={historyError}
                    onViewReport={handleViewHistoricalReport}
                    onRenameReport={handleRenameHistoricalReport}
                    onDeleteReport={handleDeleteHistoricalReport}
                    onClearAllHistory={handleClearAllHistory}
                    onNavigate={handleNavigate}
                  />
                ))}
            </PageTransitionShell>
          </AnimatePresence>
        </main>

        <Footer onNavigate={handleNavigate} />
      </div>
    </MotionConfig>
  );
}
