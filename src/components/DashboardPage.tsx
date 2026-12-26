import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  DollarSign,
  Info,
  Package,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AppPage,
  ComputedAnalytics,
  CurrencyCode,
  DataQualityReport,
  DateRangePreset,
  PeriodComparison,
} from '../types/analytics';
import { CURRENCY_OPTIONS, formatCurrency, formatNumber } from '../utils/currency';
import { AnimatedMetricValue, useGsapScrollScope } from './MotionPrimitives';

interface DashboardPageProps {
  analytics: ComputedAnalytics;
  currency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  datePreset: DateRangePreset;
  customStart: string;
  customEnd: string;
  onDatePresetChange: (preset: DateRangePreset) => void;
  onCustomRangeChange: (start: string, end: string) => void;
  isDemoMode: boolean;
  salesReport: DataQualityReport | null;
  expensesReport: DataQualityReport | null;
  onNavigate: (page: AppPage) => void;
  onTryDemo: () => void;
  onClearData: () => void;
}

const CHART_COLORS = ['#4F46E5', '#6366F1', '#2563EB', '#7C3AED', '#0EA5E9', '#64748B'];

const DATE_PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '3m', label: 'Last 3 Months' },
  { id: '6m', label: 'Last 6 Months' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom Date Range' },
];

function ComparisonDelta({
  comparison,
  invertGoodDirection = false,
}: {
  comparison: PeriodComparison | null;
  invertGoodDirection?: boolean;
}) {
  if (!comparison) {
    return <p className="mt-2 text-xs text-slate-500">No comparison data available.</p>;
  }

  if (!comparison.available || comparison.changePercent === null) {
    return <p className="mt-2 text-xs text-slate-500">{comparison.note}</p>;
  }

  const pct = comparison.changePercent;
  const isUp = pct > 0.2;
  const isDown = pct < -0.2;
  const isPositive = invertGoodDirection ? isDown : isUp;
  const isNegative = invertGoodDirection ? isUp : isDown;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      <span
        className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
          isPositive
            ? 'text-emerald-700'
            : isNegative
              ? 'text-rose-700'
              : 'text-slate-600'
        }`}
      >
        {isUp ? (
          <ArrowUpRight className="h-3.5 w-3.5" />
        ) : isDown ? (
          <ArrowDownRight className="h-3.5 w-3.5" />
        ) : (
          <span className="inline-block w-2 text-center">—</span>
        )}
        {pct > 0 ? '+' : ''}
        {pct.toFixed(1)}%
      </span>
      <span className="text-slate-500">
        {comparison.isPartial ? 'vs partial prior period' : 'vs previous period'}
      </span>
    </div>
  );
}

export function DashboardPage({
  analytics,
  currency,
  onCurrencyChange,
  datePreset,
  customStart,
  customEnd,
  onDatePresetChange,
  onCustomRangeChange,
  isDemoMode,
  salesReport,
  expensesReport,
  onNavigate,
  onTryDemo,
  onClearData,
}: DashboardPageProps) {
  const [analyticsTab, setAnalyticsTab] = useState<'sales' | 'expenses' | 'profitability'>('sales');
  const scopeRef = useRef<HTMLDivElement | null>(null);

  const hasData = analytics.hasSales || analytics.hasExpenses;

  useGsapScrollScope(scopeRef, [hasData]);

  // Refresh ScrollTrigger measurements cleanly once layout settles after dynamic filter/tab changes
  useEffect(() => {
    if (!hasData || typeof window === 'undefined') return;
    const id = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 240);
    return () => window.clearTimeout(id);
  }, [hasData, datePreset, analyticsTab]);

  if (!hasData) {
    return (
      <div className="mx-auto max-w-[1240px] px-6 py-16">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="saas-card mx-auto max-w-xl rounded-2xl p-10 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-100 bg-[#EEF2FF] text-indigo-600">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-slate-950">
            Your Business Dashboard Is Ready for Data
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Upload your sales CSV or Excel spreadsheet to see real revenue trends, top-selling
            products, expense distributions, and profitability—or load the sample dataset to explore.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-indigo-600 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Upload Business Data
            </motion.button>
            <button
              type="button"
              onClick={onTryDemo}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:border-indigo-200 hover:bg-indigo-50/40 transition-colors cursor-pointer"
            >
              Try Demo Dataset
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Determine Profit Card Display strictly based on available data (formulas untouched)
  const prof = analytics.profitability;
  let profitCardTitle = 'Profitability';
  let profitNumericValue: number | null = null;
  let profitCardSubtext =
    prof.limitationNote ?? 'Upload Unit Cost or Expenses data to compute profitability.';
  let profitHighlightClass = 'text-slate-950';

  if (prof.estimatedNetProfit !== null) {
    profitCardTitle = 'Estimated Net Profit';
    profitNumericValue = prof.estimatedNetProfit;
    profitCardSubtext = `Net margin ${prof.netMarginPercent?.toFixed(1) ?? '0'}% · Revenue minus COGS & operating expenses.`;
    profitHighlightClass = prof.estimatedNetProfit >= 0 ? 'text-indigo-700' : 'text-rose-700';
  } else if (prof.grossProfit !== null) {
    profitCardTitle = 'Gross Profit';
    profitNumericValue = prof.grossProfit;
    profitCardSubtext = `Gross margin ${prof.grossMarginPercent?.toFixed(1) ?? '0'}% · Upload expenses for estimated net profit.`;
    profitHighlightClass = prof.grossProfit >= 0 ? 'text-indigo-700' : 'text-rose-700';
  } else if (prof.revenueAfterRecordedExpenses !== null) {
    profitCardTitle = 'Revenue After Recorded Expenses';
    profitNumericValue = prof.revenueAfterRecordedExpenses;
    profitCardSubtext =
      'Not necessarily net profit because product cost (COGS) is not included.';
    profitHighlightClass =
      prof.revenueAfterRecordedExpenses >= 0 ? 'text-slate-950' : 'text-rose-700';
  }

  const topProductsSlice = analytics.topProducts.slice(0, 6);
  const categorySlice = analytics.categoryBreakdown.slice(0, 6);

  return (
    <div ref={scopeRef} className="mx-auto max-w-[1240px] px-6 py-8 sm:py-10">
      {/* Demo Mode Banner */}
      {isDemoMode && (
        <div className="mb-6 flex flex-col gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm text-amber-950">
            <Info className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong className="font-semibold">DEMO DATA – Illustrative Business Information</strong>
              {' · '}
              Sample figures shown for exploration only.
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="text-xs font-semibold text-amber-950 underline underline-offset-4 hover:text-amber-800 cursor-pointer"
            >
              Upload My Data
            </button>
            <button
              type="button"
              onClick={onClearData}
              className="text-xs font-medium text-amber-900 hover:text-amber-950 cursor-pointer"
            >
              Exit Demo
            </button>
          </div>
        </div>
      )}

      {/* Header & Primary Workspace Actions */}
      <div className="flex flex-col gap-5 border-b border-slate-200/85 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-indigo-600">
            Business Intelligence Overview
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Business Overview Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Active period:{' '}
            <span className="font-medium text-slate-900">{analytics.activeRange.label}</span>
            {' · '}
            <span className="tabular-nums">{analytics.activeRange.daysCount} days</span>
            {salesReport && (
              <>
                {' · '}
                <span className="tabular-nums">{salesReport.validRowsCount} sales rows</span>
              </>
            )}
            {expensesReport && (
              <>
                {' · '}
                <span className="tabular-nums">{expensesReport.validRowsCount} expense rows</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-indigo-600" />
            Manage Data
          </motion.button>

          <button
            type="button"
            onClick={onClearData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Data
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="saas-card mt-6 flex flex-col gap-4 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-indigo-600" />
            Date Range:
          </span>
          {DATE_PRESETS.map((preset) => {
            const active = datePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onDatePresetChange(preset.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-white' : 'bg-slate-100/90 text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dash-date-preset"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-slate-950"
                  />
                )}
                <span className="relative z-10">{preset.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {datePreset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                aria-label="Start date"
                value={customStart || analytics.datasetBounds.minDate || ''}
                min={analytics.datasetBounds.minDate ?? undefined}
                max={analytics.datasetBounds.maxDate ?? undefined}
                onChange={(e) =>
                  onCustomRangeChange(
                    e.target.value,
                    customEnd || analytics.datasetBounds.maxDate || e.target.value
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                aria-label="End date"
                value={customEnd || analytics.datasetBounds.maxDate || ''}
                min={analytics.datasetBounds.minDate ?? undefined}
                max={analytics.datasetBounds.maxDate ?? undefined}
                onChange={(e) =>
                  onCustomRangeChange(
                    customStart || analytics.datasetBounds.minDate || e.target.value,
                    e.target.value
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <label htmlFor="dash-currency" className="text-xs font-medium text-slate-500">
              Currency:
            </label>
            <select
              id="dash-currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.code} ({opt.symbol.trim()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {currency !== 'INR' && (
        <p className="mt-2 text-xs text-slate-500">
          Note: Currency selector changes display symbol formatting only—no exchange-rate conversion is applied to your numbers.
        </p>
      )}

      {/* 5 BUSINESS KPI CARDS */}
      <section
        aria-label="Key Business Indicators"
        data-gsap-stagger
        className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {/* 1. Total Revenue */}
        <div data-gsap-item>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card-interactive relative h-full overflow-hidden rounded-2xl p-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 to-indigo-400"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Total Revenue</p>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-indigo-600">
                <DollarSign className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {analytics.hasSales ? (
                <AnimatedMetricValue
                  value={analytics.kpis.totalRevenue}
                  format={(v) => formatCurrency(v, currency)}
                />
              ) : (
                '—'
              )}
            </p>
            {analytics.hasSales ? (
              <ComparisonDelta comparison={analytics.kpis.revenueComparison} />
            ) : (
              <p className="mt-2 text-xs text-slate-500">Upload sales data to calculate revenue.</p>
            )}
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              Sum of valid sales amounts in the active date window.
            </p>
          </motion.div>
        </div>

        {/* 2. Total Recorded Expenses */}
        <div data-gsap-item>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card-interactive relative h-full overflow-hidden rounded-2xl p-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-600 to-indigo-500"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Total Recorded Expenses</p>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Receipt className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {analytics.hasExpenses ? (
                <AnimatedMetricValue
                  value={analytics.kpis.totalExpenses}
                  format={(v) => formatCurrency(v, currency)}
                />
              ) : (
                'Not Uploaded'
              )}
            </p>
            {analytics.hasExpenses ? (
              <ComparisonDelta comparison={analytics.kpis.expensesComparison} invertGoodDirection />
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                + Add Expenses Data
              </button>
            )}
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              {analytics.hasExpenses
                ? 'Total from your uploaded expense sheet.'
                : 'Optional expense records help track cash outflow.'}
            </p>
          </motion.div>
        </div>

        {/* 3. Profitability / Revenue After Recorded Expenses */}
        <div data-gsap-item>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card-interactive relative h-full overflow-hidden rounded-2xl p-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-violet-600 to-indigo-500"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 truncate">{profitCardTitle}</p>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${profitHighlightClass}`}>
              {profitNumericValue !== null ? (
                <AnimatedMetricValue
                  value={profitNumericValue}
                  format={(v) => formatCurrency(v, currency)}
                />
              ) : (
                'Unavailable'
              )}
            </p>
            <p className="mt-2 text-xs leading-snug text-slate-600">{profitCardSubtext}</p>
          </motion.div>
        </div>

        {/* 4. Total Orders / Transactions */}
        <div data-gsap-item>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card-interactive relative h-full overflow-hidden rounded-2xl p-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 to-sky-500"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">
                Total {analytics.kpis.ordersLabel}
              </p>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-indigo-600">
                <ShoppingBag className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {analytics.hasSales ? (
                <AnimatedMetricValue
                  value={analytics.kpis.totalOrders}
                  format={(v) => formatNumber(Math.round(v), currency)}
                />
              ) : (
                '—'
              )}
            </p>
            {analytics.hasSales ? (
              <ComparisonDelta comparison={analytics.kpis.ordersComparison} />
            ) : (
              <p className="mt-2 text-xs text-slate-500">Sales data needed.</p>
            )}
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              {analytics.kpis.ordersLabel === 'Unique Orders'
                ? 'Counted from distinct Order IDs.'
                : 'Counted from valid transaction rows.'}
            </p>
          </motion.div>
        </div>

        {/* 5. Average Order Value */}
        <div data-gsap-item>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card-interactive relative h-full overflow-hidden rounded-2xl p-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-sky-500 to-indigo-600"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Average Order Value</p>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <Package className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2.5 font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {analytics.kpis.averageOrderValue !== null ? (
                <AnimatedMetricValue
                  value={analytics.kpis.averageOrderValue}
                  format={(v) => formatCurrency(v, currency)}
                />
              ) : (
                '—'
              )}
            </p>
            {analytics.hasSales ? (
              <ComparisonDelta comparison={analytics.kpis.aovComparison} />
            ) : (
              <p className="mt-2 text-xs text-slate-500">Sales data needed.</p>
            )}
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              Total Revenue divided by {analytics.kpis.ordersLabel.toLowerCase()}.
            </p>
          </motion.div>
        </div>
      </section>

      {/* INTERACTIVE CHARTS: ROW 1 (A. Revenue Trends & B. Expense Trends) */}
      <section data-gsap-stagger className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* A. Revenue Trends */}
        <div data-gsap-item className="saas-card rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950">
                Revenue Trends
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sales revenue grouped by {analytics.granularity}
              </p>
            </div>
            <span className="rounded-lg bg-[#EEF2FF] px-2.5 py-1 font-mono text-xs font-semibold text-indigo-700 tabular-nums">
              {formatCurrency(analytics.kpis.totalRevenue, currency, true)}
            </span>
          </div>

          <div className="mt-5 h-64 w-full">
            {analytics.timeSeries.length > 0 && analytics.hasSales ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.timeSeries}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dashRevFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.26} />
                      <stop offset="65%" stopColor="#6366F1" stopOpacity={0.07} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    minTickGap={24}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                    width={64}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Revenue']}
                    labelStyle={{ fontWeight: 600, color: '#0F172A', marginBottom: 4 }}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 12px 28px -8px rgba(15, 23, 42, 0.14)',
                      fontSize: '12px',
                      backgroundColor: '#FFFFFF',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    fill="url(#dashRevFill)"
                    activeDot={{ r: 5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
                    animationDuration={650}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No sales transactions in this date range.
              </div>
            )}
          </div>
        </div>

        {/* B. Expense Trends */}
        <div data-gsap-item className="saas-card rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950">
                Expense Trends
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Recorded business spending grouped by {analytics.granularity}
              </p>
            </div>
            {analytics.hasExpenses && (
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                {formatCurrency(analytics.kpis.totalExpenses, currency, true)}
              </span>
            )}
          </div>

          <div className="mt-5 h-64 w-full">
            {analytics.hasExpenses ? (
              analytics.timeSeries.some((p) => p.expenses > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.timeSeries}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="dashExpBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#60A5FA" stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      minTickGap={24}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                      width={64}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatCurrency(Number(value ?? 0), currency),
                        'Recorded Expenses',
                      ]}
                      labelStyle={{ fontWeight: 600, color: '#0F172A', marginBottom: 4 }}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        boxShadow: '0 12px 28px -8px rgba(15, 23, 42, 0.14)',
                        fontSize: '12px',
                        backgroundColor: '#FFFFFF',
                      }}
                    />
                    <Bar
                      dataKey="expenses"
                      fill="url(#dashExpBar)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      animationDuration={650}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">
                  No recorded expenses in this date range.
                </div>
              )
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-medium text-slate-800">
                  No Expenses Spreadsheet Uploaded
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Upload an optional expenses CSV or Excel sheet to track spending trends alongside
                  revenue.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('upload')}
                  className="mt-3 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-indigo-200 hover:bg-indigo-50/40 cursor-pointer"
                >
                  Upload Expenses
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* INTERACTIVE CHARTS: ROW 2 (C. Product Performance, D. Category Performance, E. Expense Breakdown) */}
      <section data-gsap-stagger className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* C. Product Performance */}
        <div data-gsap-item className="saas-card rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950">
                Product Performance
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Top-performing products or services by revenue
              </p>
            </div>
            {topProductsSlice.length > 0 && (
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Top {topProductsSlice.length}
              </span>
            )}
          </div>

          <div className="mt-5 h-72 w-full">
            {topProductsSlice.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProductsSlice.map((p, i) => ({ ...p, rankedName: `${i + 1}. ${p.name}` }))}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dashProdBar" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.92} />
                      <stop offset="100%" stopColor="#6366F1" stopOpacity={0.95} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                  />
                  <YAxis
                    type="category"
                    dataKey="rankedName"
                    width={138}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#334155', fontSize: 11 }}
                    tickFormatter={(val: string) =>
                      val.length > 20 ? `${val.slice(0, 19)}…` : val
                    }
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value ?? 0), currency), 'Sales']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 12px 28px -8px rgba(15, 23, 42, 0.14)',
                      fontSize: '12px',
                      backgroundColor: '#FFFFFF',
                    }}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="url(#dashProdBar)"
                    radius={[0, 6, 6, 0]}
                    barSize={20}
                    animationDuration={650}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No product sales in this period.
              </div>
            )}
          </div>
        </div>

        {/* D. Category Performance */}
        <div data-gsap-item className="saas-card rounded-2xl p-6 lg:col-span-3">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Category Performance
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">Revenue share by category</p>

          {categorySlice.length > 0 ? (
            <div className="mt-4">
              <div className="relative h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySlice}
                      dataKey="revenue"
                      nameKey="category"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                      cornerRadius={4}
                      animationDuration={650}
                      animationEasing="ease-out"
                    >
                      {categorySlice.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        boxShadow: '0 12px 28px -8px rgba(15, 23, 42, 0.14)',
                        fontSize: '12px',
                        backgroundColor: '#FFFFFF',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-base font-bold text-slate-950 tabular-nums">
                    {analytics.categoryBreakdown.length}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500">Categories</span>
                </div>
              </div>
              <div className="mt-2 space-y-2">
                {analytics.categoryBreakdown.slice(0, 5).map((cat, idx) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate text-slate-700">{cat.category}</span>
                    </div>
                    <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                      {cat.sharePercent.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-sm text-slate-500">
              No category data available.
            </div>
          )}
        </div>

        {/* E. Expense Breakdown */}
        <div data-gsap-item className="saas-card rounded-2xl p-6 lg:col-span-4">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Expense Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">Spending distribution by category</p>

          {analytics.hasExpenses && analytics.expenseBreakdown.length > 0 ? (
            <div className="mt-5 space-y-3.5">
              {analytics.expenseBreakdown.slice(0, 6).map((item, idx) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">{item.category}</span>
                    <span className="font-mono text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(item.amount, currency)} · {item.sharePercent.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.5, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full origin-left rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(2, item.sharePercent))}%`,
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-center text-xs text-slate-500">
              {analytics.hasExpenses
                ? 'No expense records in this date range.'
                : 'Upload an expenses file to see spending breakdown by category.'}
            </div>
          )}
        </div>
      </section>

      {/* FEATURE 3: SALES, EXPENSE & PROFITABILITY ANALYTICS */}
      <section data-gsap-reveal className="saas-card mt-10 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-200/85 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950">
              Sales, Expense & Profitability Analytics
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Detailed product momentum, spending shifts, and transparent profit methodology.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 self-start">
            {(
              [
                { id: 'sales', label: 'Sales Analytics' },
                { id: 'expenses', label: 'Expense Analytics' },
                { id: 'profitability', label: 'Profitability' },
              ] as const
            ).map((tab) => {
              const active = analyticsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAnalyticsTab(tab.id)}
                  className={`relative rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-slate-950 font-semibold' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="dash-analytics-tab"
                      aria-hidden="true"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* SALES ANALYTICS TAB */}
          {analyticsTab === 'sales' && (
            <motion.div
              key="sales-tab"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mt-6 space-y-8"
            >
              {/* Best-Selling Products Table */}
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-950">
                  Best-Selling Products & Services
                </h3>
                {analytics.topProducts.length > 0 ? (
                  <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50/90 text-xs text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Product / Service</th>
                          <th className="px-4 py-3 font-semibold">Category</th>
                          <th className="px-4 py-3 text-right font-semibold">Units</th>
                          <th className="px-4 py-3 text-right font-semibold">Revenue</th>
                          <th className="px-4 py-3 text-right font-semibold">Share</th>
                          <th className="px-4 py-3 text-right font-semibold">Period Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {analytics.topProducts.map((item) => (
                          <tr key={item.name} className="transition-colors hover:bg-indigo-50/35">
                            <td className="px-4 py-3 font-medium text-slate-900">{item.name}</td>
                            <td className="px-4 py-3 text-slate-600">{item.category}</td>
                            <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                              {formatNumber(item.unitsSold, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-slate-950 tabular-nums">
                              {formatCurrency(item.revenue, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                              {item.sharePercent.toFixed(1)}%
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {item.changePercent === null ? (
                                <span className="text-xs text-slate-400">—</span>
                              ) : (
                                <span
                                  className={`text-xs font-semibold ${
                                    item.changePercent > 0
                                      ? 'text-emerald-700'
                                      : item.changePercent < 0
                                        ? 'text-rose-700'
                                        : 'text-slate-600'
                                  }`}
                                >
                                  {item.changePercent > 0 ? '+' : ''}
                                  {item.changePercent.toFixed(1)}%
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    No product sales records found for this date window.
                  </p>
                )}
              </div>

              {/* Declining Products */}
              <div>
                <div className="flex items-center gap-2">
                  <TrendingDown className="h-4 w-4 text-rose-700" />
                  <h3 className="font-display text-sm font-semibold text-slate-950">
                    Products or Services With Declining Sales
                  </h3>
                </div>
                {analytics.decliningProducts.length > 0 ? (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {analytics.decliningProducts.map((item) => (
                      <div
                        key={item.name}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-colors hover:border-rose-200"
                      >
                        <p className="text-sm font-semibold text-slate-950">{item.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{item.category}</p>
                        <div className="mt-3 flex items-baseline justify-between">
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(item.revenue, currency)}
                          </span>
                          <span className="font-mono text-xs font-semibold text-rose-700 tabular-nums">
                            {item.changePercent?.toFixed(1)}% vs prior
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">
                    No significant product sales declines (&gt;5% drop) detected in the comparable
                    period, or insufficient multi-period history is available.
                  </p>
                )}
              </div>
            </motion.div>
          )}

          {/* EXPENSE ANALYTICS TAB */}
          {analyticsTab === 'expenses' && (
            <motion.div
              key="expenses-tab"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mt-6"
            >
              {analytics.hasExpenses ? (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs text-slate-500">Total Recorded Expenses</p>
                      <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                        {formatCurrency(analytics.kpis.totalExpenses, currency)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs text-slate-500">Highest Expense Category</p>
                      <p className="mt-1 font-display text-lg font-bold text-slate-950 truncate">
                        {analytics.expenseBreakdown[0]?.category ?? '—'}
                      </p>
                      {analytics.expenseBreakdown[0] && (
                        <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                          {formatCurrency(analytics.expenseBreakdown[0].amount, currency)} (
                          {analytics.expenseBreakdown[0].sharePercent.toFixed(1)}%)
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs text-slate-500">Active Expense Categories</p>
                      <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                        {analytics.expenseBreakdown.length}
                      </p>
                    </div>
                  </div>

                  {/* Expense Category Table */}
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950">
                      Expense Category Breakdown & Spending Changes
                    </h3>
                    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50/90 text-xs text-slate-600">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Expense Category</th>
                            <th className="px-4 py-3 text-right font-semibold">Entries</th>
                            <th className="px-4 py-3 text-right font-semibold">Total Spent</th>
                            <th className="px-4 py-3 text-right font-semibold">Share</th>
                            <th className="px-4 py-3 text-right font-semibold">Change vs Prior</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {analytics.expenseBreakdown.map((item) => (
                            <tr key={item.category} className="transition-colors hover:bg-indigo-50/35">
                              <td className="px-4 py-3 font-medium text-slate-900">
                                {item.category}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                                {item.count}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold text-slate-950 tabular-nums">
                                {formatCurrency(item.amount, currency)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                                {item.sharePercent.toFixed(1)}%
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {item.changePercent === null ? (
                                  <span className="text-xs text-slate-400">—</span>
                                ) : (
                                  <span
                                    className={`text-xs font-semibold ${
                                      item.changePercent > 10
                                        ? 'text-rose-700'
                                        : item.changePercent < -10
                                          ? 'text-emerald-700'
                                          : 'text-slate-700'
                                    }`}
                                  >
                                    {item.changePercent > 0 ? '+' : ''}
                                    {item.changePercent.toFixed(1)}%
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
                  <p className="text-sm font-semibold text-slate-900">
                    Expenses Data Not Uploaded Yet
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Upload an expenses CSV or Excel file to analyze major spending categories and
                    month-over-month cost changes.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    Upload Expenses Data
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {/* PROFITABILITY TAB */}
          {analyticsTab === 'profitability' && (
            <motion.div
              key="profitability-tab"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mt-6 space-y-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs text-slate-500">Total Revenue</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {formatCurrency(analytics.kpis.totalRevenue, currency)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs text-slate-500">Cost of Goods Sold (COGS)</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {prof.hasCogsData && prof.totalCogs !== null
                      ? formatCurrency(prof.totalCogs, currency)
                      : 'Not Available'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {prof.hasCogsData
                      ? `Unit cost present on ${prof.cogsCoveragePercent.toFixed(0)}% of rows`
                      : 'Map Unit Cost column to unlock COGS'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs text-slate-500">Gross Profit</p>
                  <p className="mt-1 font-mono text-xl font-bold text-indigo-700 tabular-nums">
                    {prof.grossProfit !== null
                      ? formatCurrency(prof.grossProfit, currency)
                      : 'Not Calculated'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {prof.grossMarginPercent !== null
                      ? `${prof.grossMarginPercent.toFixed(1)}% gross margin`
                      : 'Requires Unit Cost data'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs text-slate-500">
                    {prof.estimatedNetProfit !== null
                      ? 'Estimated Net Profit'
                      : 'Revenue After Recorded Expenses'}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {prof.estimatedNetProfit !== null
                      ? formatCurrency(prof.estimatedNetProfit, currency)
                      : prof.revenueAfterRecordedExpenses !== null
                        ? formatCurrency(prof.revenueAfterRecordedExpenses, currency)
                        : 'Not Calculated'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {prof.estimatedNetProfit !== null && prof.netMarginPercent !== null
                      ? `${prof.netMarginPercent.toFixed(1)}% estimated net margin`
                      : 'See methodology below'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-950">
                    Calculation Methodology
                  </h3>
                  <p className="mt-1 text-sm text-slate-700">{prof.methodologyNote}</p>
                </div>

                {prof.overlappingInventoryExpensesExcluded > 0 && (
                  <p className="text-xs text-slate-600">
                    Double-counting protection applied:{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(prof.overlappingInventoryExpensesExcluded, currency)}
                    </span>{' '}
                    in Inventory/COGS-labeled expenses was excluded from operating overhead because
                    product-level Unit Cost was already deducted in Gross Profit.
                  </p>
                )}

                {prof.limitationNote && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      <strong>Data Limitation:</strong> {prof.limitationNote}
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}
