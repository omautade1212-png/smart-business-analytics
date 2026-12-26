import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  Calendar,
  Check,
  Clock,
  DollarSign,
  Eye,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { AppPage, HistoricalReportRecord } from '../types/analytics';
import { formatCurrency } from '../utils/currency';
import { useGsapScrollScope } from './MotionPrimitives';

type HistorySortOption = 'newest' | 'oldest' | 'highest_revenue';

interface HistoryPageProps {
  reports: HistoricalReportRecord[];
  loading: boolean;
  storageError: string | null;
  onViewReport: (reportId: string) => void;
  onRenameReport: (reportId: string, newName: string) => Promise<void>;
  onDeleteReport: (reportId: string) => Promise<void>;
  onClearAllHistory: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
}

function formatReportDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getProfitabilityDisplay(report: HistoricalReportRecord): {
  label: string;
  value: string;
  toneClass: string;
} {
  const prof = report.analytics.profitability;
  if (prof.estimatedNetProfit !== null) {
    return {
      label: 'Estimated Net Profit',
      value: formatCurrency(prof.estimatedNetProfit, report.currency),
      toneClass: prof.estimatedNetProfit >= 0 ? 'text-indigo-700' : 'text-rose-700',
    };
  }
  if (prof.grossProfit !== null) {
    return {
      label: 'Gross Profit',
      value: formatCurrency(prof.grossProfit, report.currency),
      toneClass: prof.grossProfit >= 0 ? 'text-indigo-700' : 'text-rose-700',
    };
  }
  if (prof.revenueAfterRecordedExpenses !== null) {
    return {
      label: 'After Expenses',
      value: formatCurrency(prof.revenueAfterRecordedExpenses, report.currency),
      toneClass:
        prof.revenueAfterRecordedExpenses >= 0 ? 'text-slate-900' : 'text-rose-700',
    };
  }
  return {
    label: 'Profitability',
    value: 'Not Available',
    toneClass: 'text-slate-500',
  };
}

export function HistoryPage({
  reports,
  loading,
  storageError,
  onViewReport,
  onRenameReport,
  onDeleteReport,
  onClearAllHistory,
  onNavigate,
}: HistoryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<HistorySortOption>('newest');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);

  const scopeRef = useRef<HTMLDivElement | null>(null);
  useGsapScrollScope(scopeRef, [loading, reports.length > 0]);

  const sortedByNewest = useMemo(
    () => [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [reports]
  );

  const newestReport = sortedByNewest[0] ?? null;
  const mostRecentRevenueReport = useMemo(
    () => sortedByNewest.find((r) => r.analytics.hasSales) ?? null,
    [sortedByNewest]
  );

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? reports.filter((r) => {
          const nameMatch = r.name.toLowerCase().includes(q);
          const idMatch = r.id.toLowerCase().includes(q);
          const salesMatch = (r.salesFileName ?? '').toLowerCase().includes(q);
          const expMatch = (r.expensesFileName ?? '').toLowerCase().includes(q);
          return nameMatch || idMatch || salesMatch || expMatch;
        })
      : [...reports];

    if (sortBy === 'oldest') {
      filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    } else if (sortBy === 'highest_revenue') {
      filtered.sort((a, b) => {
        const revA = a.analytics.hasSales ? a.analytics.kpis.totalRevenue : -Infinity;
        const revB = b.analytics.hasSales ? b.analytics.kpis.totalRevenue : -Infinity;
        if (revB !== revA) return revB - revA;
        return b.createdAt.localeCompare(a.createdAt);
      });
    } else {
      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return filtered;
  }, [reports, searchQuery, sortBy]);

  const startRename = (report: HistoricalReportRecord) => {
    setConfirmDeleteId(null);
    setEditingId(report.id);
    setEditingName(report.name);
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingName('');
  };

  const submitRename = async (reportId: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    setBusyId(reportId);
    try {
      await onRenameReport(reportId, trimmed);
      setEditingId(null);
      setEditingName('');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (reportId: string) => {
    setBusyId(reportId);
    try {
      await onDeleteReport(reportId);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmClearAll = async () => {
    setClearingAll(true);
    try {
      await onClearAllHistory();
      setConfirmClearAll(false);
    } finally {
      setClearingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="space-y-6 animate-pulse">
          <div className="h-9 w-72 rounded-xl bg-slate-200/80" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="h-28 rounded-2xl bg-slate-200/80" />
            <div className="h-28 rounded-2xl bg-slate-200/80" />
            <div className="h-28 rounded-2xl bg-slate-200/80" />
          </div>
          <div className="h-44 rounded-2xl bg-slate-200/80" />
        </div>
      </div>
    );
  }

  return (
    <div ref={scopeRef} className="mx-auto max-w-[1240px] px-6 py-10">
      {/* Page Header */}
      <div className="flex flex-col gap-5 border-b border-slate-200/85 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-indigo-600">Report Archive</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Business Analysis History
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Access your previous business reports, review performance, and revisit your saved
            analyses anytime.
          </p>
        </div>

        {reports.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <AnimatePresence mode="wait">
              {!confirmClearAll ? (
                <motion.button
                  key="clear-btn"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All History
                </motion.button>
              ) : (
                <motion.div
                  key="clear-confirm"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2"
                >
                  <span className="text-xs font-medium text-rose-900">
                    Delete all {reports.length} saved reports?
                  </span>
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={() => void handleConfirmClearAll()}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                  >
                    {clearingAll ? 'Clearing...' : 'Confirm Clear'}
                  </button>
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Storage Error Notice */}
      {storageError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <div>
            <p className="font-semibold">Browser Storage Notice</p>
            <p className="mt-0.5 text-rose-800">{storageError}</p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {reports.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="saas-card mt-10 mx-auto max-w-xl rounded-2xl p-10 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-100 bg-[#EEF2FF] text-indigo-600">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-bold text-slate-950">
            No analysis reports yet.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Upload your sales data to create your first business analysis report.
          </p>
          <div className="mt-7">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-indigo-600 transition-colors cursor-pointer"
            >
              <BarChart3 className="h-4 w-4" />
              Analyze My Business
            </motion.button>
          </div>
          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            Reports persist locally in this browser on this device.
          </p>
        </motion.div>
      ) : (
        <>
          {/* Top History Summary KPIs */}
          <section
            data-gsap-stagger
            aria-label="History Overview Metrics"
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div data-gsap-item>
              <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 to-indigo-400"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Total Saved Reports</p>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-indigo-600">
                    <FolderOpen className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
                  {reports.length}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Preserved independently in browser IndexedDB storage
                </p>
              </div>
            </div>

            <div data-gsap-item>
              <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-600 to-indigo-500"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Most Recent Analysis Date</p>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Clock className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-2 font-display text-lg font-bold text-slate-950">
                  {newestReport ? formatReportDateTime(newestReport.createdAt) : '—'}
                </p>
                <p className="mt-1.5 truncate text-xs text-slate-500">
                  {newestReport ? newestReport.name : 'No reports recorded'}
                </p>
              </div>
            </div>

            <div data-gsap-item>
              <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-violet-600 to-indigo-500"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Latest Revenue</p>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                    <DollarSign className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-indigo-700 tabular-nums">
                  {mostRecentRevenueReport
                    ? formatCurrency(
                        mostRecentRevenueReport.analytics.kpis.totalRevenue,
                        mostRecentRevenueReport.currency
                      )
                    : 'Unavailable'}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  {mostRecentRevenueReport
                    ? `From ${mostRecentRevenueReport.analytics.activeRange.label}`
                    : 'No sales-based report saved yet'}
                </p>
              </div>
            </div>
          </section>

          {/* Local Storage Transparency Note + Search & Sort Controls */}
          <div className="saas-card mt-6 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by report name or dataset filename..."
                  aria-label="Search saved business reports"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <ArrowUpDown className="h-3.5 w-3.5 text-indigo-600" />
                  Sort:
                </span>
                {(
                  [
                    { id: 'newest', label: 'Newest First' },
                    { id: 'oldest', label: 'Oldest First' },
                    { id: 'highest_revenue', label: 'Highest Revenue' },
                  ] as const
                ).map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSortBy(opt.id)}
                      className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-white'
                          : 'bg-slate-100/90 text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="history-sort-pill"
                          aria-hidden="true"
                          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-slate-950"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
              <HardDrive className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                History is stored locally in this browser and device using IndexedDB, surviving page
                refreshes and browser restarts in the same browser profile.
              </span>
            </div>
          </div>

          {/* Report Cards List */}
          {filteredReports.length === 0 ? (
            <div className="saas-card mt-6 rounded-2xl p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-950">
                No Matching Reports Found
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                No saved analyses match &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {filteredReports.map((report, index) => {
                const prof = getProfitabilityDisplay(report);
                const isEditing = editingId === report.id;
                const isConfirmingDelete = confirmDeleteId === report.id;
                const isBusy = busyId === report.id;

                return (
                  <motion.article
                    key={report.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: Math.min(index * 0.03, 0.16),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -2 }}
                    className="saas-card-interactive rounded-2xl p-5 sm:p-6"
                  >
                    <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void submitRename(report.id);
                            }}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              maxLength={120}
                              autoFocus
                              aria-label="Report custom name"
                              className="min-w-[240px] flex-1 max-w-md rounded-xl border border-indigo-400 bg-white px-3 py-1.5 text-sm font-semibold text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                            <button
                              type="submit"
                              disabled={isBusy || !editingName.trim()}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={cancelRename}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          </form>
                        ) : (
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h2 className="font-display text-lg font-bold text-slate-950 truncate">
                              {report.name}
                            </h2>
                            <span className="font-mono text-[11px] font-medium text-slate-500">
                              {report.id}
                            </span>
                            {report.isDemo && (
                              <span className="text-[11px] font-semibold text-amber-700">
                                · Demo Snapshot
                              </span>
                            )}
                          </div>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            Saved {formatReportDateTime(report.createdAt)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                            Period: {report.analytics.activeRange.label}
                          </span>
                        </div>
                      </div>

                      {/* Report Row Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => onViewReport(report.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-indigo-600 transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Report
                        </motion.button>

                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startRename(report)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/40 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Rename Report
                          </button>
                        )}

                        <AnimatePresence mode="wait">
                          {!isConfirmingDelete ? (
                            <button
                              key="del-btn"
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(report.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          ) : (
                            <motion.div
                              key="del-confirm"
                              initial={{ opacity: 0, scale: 0.96 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5"
                            >
                              <span className="text-xs font-medium text-rose-900">Delete?</span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmDelete(report.id)}
                                className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                              >
                                {isBusy ? '...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    {/* Dataset Names & Core Financial Metrics */}
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      <div>
                        <p className="text-xs text-slate-500">Sales Dataset</p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900 truncate">
                          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          <span className="truncate">
                            {report.salesFileName ?? 'Not uploaded'}
                          </span>
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Expenses Dataset</p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900 truncate">
                          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {report.expensesFileName ?? 'Not uploaded'}
                          </span>
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Total Revenue</p>
                        <p className="mt-1 font-mono text-base font-bold text-slate-950 tabular-nums">
                          {report.analytics.hasSales
                            ? formatCurrency(
                                report.analytics.kpis.totalRevenue,
                                report.currency
                              )
                            : '—'}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Recorded Expenses</p>
                        <p className="mt-1 font-mono text-base font-bold text-slate-950 tabular-nums">
                          {report.analytics.hasExpenses
                            ? formatCurrency(
                                report.analytics.kpis.totalExpenses,
                                report.currency
                              )
                            : 'Not uploaded'}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">{prof.label}</p>
                        <p
                          className={`mt-1 font-mono text-base font-bold tabular-nums ${prof.toneClass}`}
                        >
                          {prof.value}
                        </p>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
