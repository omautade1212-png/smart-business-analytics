import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  History,
  Layers,
  PieChart as PieChartIcon,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useRef } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { AppPage, ComputedAnalytics, CurrencyCode } from '../types/analytics';
import { formatCurrency } from '../utils/currency';
import { useGsapScrollScope } from './MotionPrimitives';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  onTryDemo: () => void;
  previewAnalytics?: ComputedAnalytics | null;
  previewCurrency?: CurrencyCode;
  isDemoActive?: boolean;
}

const DEMO_PREVIEW_SERIES = [
  { label: 'W1', revenue: 54000, expenses: 31000 },
  { label: 'W2', revenue: 62500, expenses: 29500 },
  { label: 'W3', revenue: 59000, expenses: 33000 },
  { label: 'W4', revenue: 74500, expenses: 34200 },
  { label: 'W5', revenue: 81200, expenses: 35800 },
  { label: 'W6', revenue: 91800, expenses: 37400 },
];

export function HomePage({
  onNavigate,
  onTryDemo,
  previewAnalytics = null,
  previewCurrency = 'INR',
  isDemoActive = false,
}: HomePageProps) {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  useGsapScrollScope(scopeRef, []);

  const hasLiveAnalytics = Boolean(
    previewAnalytics && (previewAnalytics.hasSales || previewAnalytics.hasExpenses)
  );
  const usingRealUserMetrics = Boolean(hasLiveAnalytics && !isDemoActive);

  const previewSeries = useMemo(() => {
    if (hasLiveAnalytics && previewAnalytics && previewAnalytics.timeSeries.length > 0) {
      return previewAnalytics.timeSeries.slice(-8).map((pt) => ({
        label: pt.label,
        revenue: pt.revenue,
        expenses: pt.expenses,
      }));
    }
    return DEMO_PREVIEW_SERIES;
  }, [hasLiveAnalytics, previewAnalytics]);

  const previewKpis = useMemo(() => {
    if (hasLiveAnalytics && previewAnalytics) {
      const prof = previewAnalytics.profitability;
      const profitVal =
        prof.estimatedNetProfit ?? prof.grossProfit ?? prof.revenueAfterRecordedExpenses;
      const profitLabel =
        prof.estimatedNetProfit !== null
          ? 'Est. Net Profit'
          : prof.grossProfit !== null
            ? 'Gross Profit'
            : 'After Expenses';
      const marginPct =
        prof.netMarginPercent ?? prof.grossMarginPercent ?? null;

      return {
        revenueText: previewAnalytics.hasSales
          ? formatCurrency(previewAnalytics.kpis.totalRevenue, previewCurrency)
          : '—',
        revenueSub: previewAnalytics.activeRange.label,
        expensesText: previewAnalytics.hasExpenses
          ? formatCurrency(previewAnalytics.kpis.totalExpenses, previewCurrency)
          : 'Not uploaded',
        expensesSub: previewAnalytics.hasExpenses
          ? `${previewAnalytics.expenseBreakdown.length} categories`
          : 'Optional sheet',
        profitLabel,
        profitText: profitVal !== null ? formatCurrency(profitVal, previewCurrency) : '—',
        profitSub: marginPct !== null ? `${marginPct.toFixed(1)}% margin` : 'Calculated live',
        periodNote: usingRealUserMetrics
          ? `Your Active Workspace · ${previewAnalytics.activeRange.label} · ${previewCurrency}`
          : `Demonstration Preview · Sample Data · ${previewAnalytics.activeRange.label}`,
      };
    }

    return {
      revenueText: '₹4,23,000',
      revenueSub: '+18.4% vs prior',
      expensesText: '₹2,00,900',
      expensesSub: '5 categories',
      profitLabel: 'Est. Net Profit',
      profitText: '₹1,12,400',
      profitSub: '26.6% margin',
      periodNote: 'Demonstration Preview · Sample Data · Last 30 Days · INR (₹)',
    };
  }, [hasLiveAnalytics, previewAnalytics, previewCurrency, usingRealUserMetrics]);

  return (
    <div ref={scopeRef} className="relative">
      {/* A. HERO SECTION */}
      <section className="relative mx-auto max-w-[1240px] px-6 pt-12 pb-20 lg:pt-18 lg:pb-24">
        <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-11-25_at_4.32.49_PM_c1e0a2e8.jpeg"
                alt="Smart Business Analytics Platform logo"
                className="h-7 w-7 shrink-0 rounded-lg object-contain shadow-xs ring-1 ring-slate-200/80"
              />
              <p className="text-sm font-medium text-indigo-600">
                Smart Business Analytics Platform · Business Intelligence
              </p>
            </div>

            <h1 className="mt-4 max-w-xl font-display text-[clamp(2.25rem,4vw,3.55rem)] font-bold leading-[1.08] tracking-tight text-slate-950 [text-wrap:balance]">
              Understand Your Numbers.{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-indigo-500 to-blue-600 bg-clip-text text-transparent">
                Grow Your Business.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
              Transform your sales and expense data into meaningful business performance insights
              with a powerful analytics dashboard.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                Explore Dashboard
                <ArrowRight className="h-4 w-4" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                <Upload className="h-4 w-4 text-indigo-600" />
                Upload Your Data
              </motion.button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>CSV & Excel (.xlsx) supported</span>
              <span aria-hidden="true">·</span>
              <span>Private browser-side processing</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onTryDemo}
                className="font-semibold text-indigo-600 underline underline-offset-4 hover:text-indigo-700 cursor-pointer"
              >
                Try interactive demo dataset
              </button>
            </div>
          </motion.div>

          {/* Right Column: Live / Demo Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex"
          >
            <div className="saas-card w-full rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-600 via-indigo-400 to-blue-500"
              />

              <div>
                <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-semibold text-slate-950">
                      Business Performance Snapshot
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {previewKpis.periodNote}
                    </p>
                  </div>
                  {usingRealUserMetrics ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard')}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Dashboard →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onTryDemo}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Live Demo →
                    </button>
                  )}
                </div>

                {/* KPI Strip */}
                <div className="mt-5 grid grid-cols-3 gap-4 border-b border-slate-100 pb-5">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Total Revenue</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-950 tabular-nums sm:text-xl truncate">
                      {previewKpis.revenueText}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-emerald-700 tabular-nums truncate">
                      {previewKpis.revenueSub}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Recorded Expenses</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-950 tabular-nums sm:text-xl truncate">
                      {previewKpis.expensesText}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums truncate">
                      {previewKpis.expensesSub}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">{previewKpis.profitLabel}</p>
                    <p className="mt-1 font-mono text-base font-semibold text-indigo-700 tabular-nums sm:text-xl truncate">
                      {previewKpis.profitText}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-indigo-600 tabular-nums truncate">
                      {previewKpis.profitSub}
                    </p>
                  </div>
                </div>

                {/* Mini Trend Chart */}
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium text-slate-700">Revenue vs. Recorded Expenses</span>
                    <span>{usingRealUserMetrics ? 'Active Period' : 'Sample Trend'}</span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={previewSeries} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                        <defs>
                          <linearGradient id="heroRevFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="label"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#64748B', fontSize: 11 }}
                        />
                        <Tooltip
                          formatter={(val, name) => [
                            formatCurrency(Number(val ?? 0), previewCurrency),
                            name === 'revenue' ? 'Revenue' : 'Expenses',
                          ]}
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            boxShadow: '0 10px 25px -8px rgba(15,23,42,0.12)',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#4F46E5"
                          strokeWidth={2.25}
                          fill="url(#heroRevFill)"
                          animationDuration={650}
                        />
                        <Area
                          type="monotone"
                          dataKey="expenses"
                          stroke="#64748B"
                          strokeWidth={1.75}
                          strokeDasharray="4 4"
                          fill="transparent"
                          animationDuration={650}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Preview Snapshot Highlight */}
              <div className="mt-4 rounded-xl border border-indigo-100/80 bg-[#EEF2FF]/55 p-3.5">
                <p className="text-xs font-semibold text-slate-900">
                  {usingRealUserMetrics
                    ? 'Active Workspace Summary · Real Spreadsheet Metrics'
                    : 'Demonstration Snapshot · Illustrative Metrics'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {usingRealUserMetrics
                    ? 'Connected directly to your uploaded business datasets. Switch to Dashboard for full category, product, and date-range exploration.'
                    : 'Shows how uploaded sales and expense sheets unify into clean KPI cards, trend lines, and historical reports.'}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* B. PLATFORM WORKFLOW SECTION (Connected 3-Stage Flow) */}
      <section className="relative border-t border-slate-200/80 bg-white/75 py-20">
        <div className="mx-auto max-w-[1240px] px-6">
          <div data-gsap-mask className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-indigo-600">
              One Connected Workflow
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl [text-wrap:balance]">
              From Everyday Spreadsheets to Clear Decisions
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Every section of the platform shares one data pipeline—select any stage below to jump
              straight into your workflow.
            </p>
          </div>

          <div className="relative mt-12">
            {/* Animated connecting line on desktop */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute top-11 left-[16%] hidden h-6 w-[68%] md:block"
              viewBox="0 0 800 24"
              fill="none"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="workflowConnector" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.45" />
                  <stop offset="50%" stopColor="#6366F1" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.45" />
                </linearGradient>
              </defs>
              <path
                data-gsap-line
                d="M 0 12 L 800 12"
                stroke="url(#workflowConnector)"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
            </svg>

            <div data-gsap-stagger className="relative grid grid-cols-1 gap-6 md:grid-cols-3">
              {/* Stage 01 */}
              <div data-gsap-item>
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onNavigate('upload')}
                  className="saas-card-interactive group flex h-full w-full flex-col justify-between rounded-2xl p-6 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] font-mono text-sm font-bold text-indigo-600 border border-indigo-100">
                        01
                      </span>
                      <Upload className="h-4 w-4 text-slate-400 transition-colors group-hover:text-indigo-600" />
                    </div>
                    <h3 className="mt-5 font-display text-lg font-semibold text-slate-950 group-hover:text-indigo-700 transition-colors">
                      01 – Upload Data
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      Import sales and expense spreadsheets in CSV or Excel (.xlsx) format with
                      automatic column detection and preview validation.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                    Open Upload Data
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </motion.button>
              </div>

              {/* Stage 02 */}
              <div data-gsap-item>
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onNavigate('dashboard')}
                  className="saas-card-interactive group flex h-full w-full flex-col justify-between rounded-2xl p-6 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] font-mono text-sm font-bold text-indigo-600 border border-indigo-100">
                        02
                      </span>
                      <BarChart3 className="h-4 w-4 text-slate-400 transition-colors group-hover:text-indigo-600" />
                    </div>
                    <h3 className="mt-5 font-display text-lg font-semibold text-slate-950 group-hover:text-indigo-700 transition-colors">
                      02 – Business Dashboard
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      Understand your revenue, expenses, sales performance, and business metrics
                      through interactive charts and date filters.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                    Open Dashboard
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </motion.button>
              </div>

              {/* Stage 03 */}
              <div data-gsap-item>
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onNavigate('history')}
                  className="saas-card-interactive group flex h-full w-full flex-col justify-between rounded-2xl p-6 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] font-mono text-sm font-bold text-indigo-600 border border-indigo-100">
                        03
                      </span>
                      <History className="h-4 w-4 text-slate-400 transition-colors group-hover:text-indigo-600" />
                    </div>
                    <h3 className="mt-5 font-display text-lg font-semibold text-slate-950 group-hover:text-indigo-700 transition-colors">
                      03 – Analysis History
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      Save and revisit previous business reports stored privately in your browser so
                      you can compare periods anytime.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                    View Report History
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. CORE CAPABILITIES */}
      <section id="core-capabilities" className="relative border-t border-slate-200/80 py-20">
        <div className="mx-auto max-w-[1240px] px-6">
          <div data-gsap-mask className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-indigo-600">Core Capabilities</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl [text-wrap:balance]">
              Built Around What Small Business Owners Actually Need
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Focused business intelligence designed for shop owners, founders, and finance teams.
            </p>
          </div>

          <div data-gsap-stagger className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Card 1 - Wide feature */}
            <div data-gsap-item className="md:col-span-7">
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="saas-card-interactive h-full rounded-2xl p-7"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-indigo-600 border border-indigo-100">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-slate-950">
                  Sales Performance Analytics
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Identify best-selling items, top revenue categories, unique order momentum, and
                  products with declining sales before inventory or cash flow is affected.
                </p>
              </motion.div>
            </div>

            {/* Card 2 */}
            <div data-gsap-item className="md:col-span-5">
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="saas-card-interactive h-full rounded-2xl p-7"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <PieChartIcon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-slate-950">
                  Expense Analytics
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Monitor expense categories, spending shifts across periods, and cost-to-revenue
                  balance with transparent COGS protection.
                </p>
              </motion.div>
            </div>

            {/* Card 3 */}
            <div data-gsap-item className="md:col-span-5">
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="saas-card-interactive h-full rounded-2xl p-7"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                  <Layers className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-slate-950">
                  Business KPI Dashboard
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Track Total Revenue, Recorded Expenses, Profitability, Orders, and Average Order
                  Value across flexible date ranges without guesswork.
                </p>
              </motion.div>
            </div>

            {/* Card 4 - Wide feature */}
            <div data-gsap-item className="md:col-span-7">
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="saas-card-interactive h-full rounded-2xl p-7"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-slate-950">
                  Historical Business Reports
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Every validated dataset snapshot is preserved locally in IndexedDB so you can
                  reopen past dashboards, rename reports, and track business progress over time.
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* E. FINAL CTA SECTION (Clean luminous white-to-lavender SaaS card) */}
      <section className="relative border-t border-slate-200/80 bg-white/75 py-20">
        <div className="mx-auto max-w-[1240px] px-6">
          <div
            data-gsap-reveal
            className="relative overflow-hidden rounded-3xl border border-indigo-200/75 bg-gradient-to-br from-white via-[#EEF2FF]/75 to-white px-8 py-14 text-center shadow-[0_20px_50px_-24px_rgba(79,70,229,0.22)] sm:px-14"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[480px] -translate-x-1/2 rounded-full bg-indigo-400/15 blur-3xl"
            />
            <h2 className="relative mx-auto max-w-2xl font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-4xl [text-wrap:balance]">
              Make Better Business Decisions With Clear Data.
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-base text-slate-600">
              Upload your sales and expense records in seconds—or explore the interactive demo
              dataset to see how all four sections work together.
            </p>
            <div className="relative mt-8 flex flex-wrap items-center justify-center gap-4">
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                Start Analyzing
                <ArrowRight className="h-4 w-4" />
              </motion.button>
              <button
                type="button"
                onClick={onTryDemo}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try Demo
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
