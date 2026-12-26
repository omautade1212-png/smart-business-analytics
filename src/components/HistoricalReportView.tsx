import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Clock,
  DollarSign,
  FileSpreadsheet,
  History,
  Info,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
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
import { HistoricalReportRecord, PeriodComparison } from '../types/analytics';
import { formatCurrency, formatNumber } from '../utils/currency';
import { useGsapScrollScope } from './MotionPrimitives';

interface HistoricalReportViewProps {
  report: HistoricalReportRecord;
  onBackToHistory: () => void;
  onReturnToDashboard: () => void;
}

const CHART_COLORS = ['#4F46E5', '#6366F1', '#2563EB', '#7C3AED', '#0EA5E9', '#64748B'];

function formatDateTime(iso: string): string {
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

function HistoricalComparisonDelta({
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

export function HistoricalReportView({
  report,
  onBackToHistory,
  onReturnToDashboard,
}: HistoricalReportViewProps) {
  const [analyticsTab, setAnalyticsTab] = useState<'sales' | 'expenses' | 'profitability'>('sales');
  const scopeRef = useRef<HTMLDivElement | null>(null);
  useGsapScrollScope(scopeRef, [report.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const id = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 240);
    return () => window.clearTimeout(id);
  }, [analyticsTab, report.id]);

  const { analytics, currency } = report;
  const prof = analytics.profitability;

  let profitCardTitle = 'Profitability';
  let profitCardValue = 'Unavailable';
  let profitCardSubtext =
    prof.limitationNote ?? 'Unit Cost or Expenses data was not included in this report.';
  let profitHighlightClass = 'text-slate-950';

  if (prof.estimatedNetProfit !== null) {
    profitCardTitle = 'Estimated Net Profit';
    profitCardValue = formatCurrency(prof.estimatedNetProfit, currency);
    profitCardSubtext = `Net margin ${prof.netMarginPercent?.toFixed(1) ?? '0'}% · Revenue minus COGS & operating expenses.`;
    profitHighlightClass = prof.estimatedNetProfit >= 0 ? 'text-indigo-700' : 'text-rose-700';
  } else if (prof.grossProfit !== null) {
    profitCardTitle = 'Gross Profit';
    profitCardValue = formatCurrency(prof.grossProfit, currency);
    profitCardSubtext = `Gross margin ${prof.grossMarginPercent?.toFixed(1) ?? '0'}% · Expenses were not included in this report.`;
    profitHighlightClass = prof.grossProfit >= 0 ? 'text-indigo-700' : 'text-rose-700';
  } else if (prof.revenueAfterRecordedExpenses !== null) {
    profitCardTitle = 'Revenue After Recorded Expenses';
    profitCardValue = formatCurrency(prof.revenueAfterRecordedExpenses, currency);
    profitCardSubtext =
      'Not necessarily net profit because product cost (COGS) was not included.';
    profitHighlightClass =
      prof.revenueAfterRecordedExpenses >= 0 ? 'text-slate-950' : 'text-rose-700';
  }

  const topProductsSlice = analytics.topProducts.slice(0, 6);
  const categorySlice = analytics.categoryBreakdown.slice(0, 6);

  return (
    <div ref={scopeRef} className="mx-auto max-w-[1240px] px-6 py-8 sm:py-10">
      {/* Clear Historical Report Indicator Banner */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-indigo-200 bg-[#EEF2FF]/90 px-5 py-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <History className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-indigo-800">
              Viewing Historical Report
            </p>
            <p className="mt-0.5 text-sm text-indigo-950">
              This snapshot reflects your saved metrics from{' '}
              <span className="font-semibold">{formatDateTime(report.createdAt)}</span>. Your
              currently active dashboard workspace remains separate and untouched.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBackToHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-950 hover:bg-indigo-100/60 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to History
          </button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={onReturnToDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-indigo-600 transition-colors cursor-pointer"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Return to Current Dashboard
          </motion.button>
        </div>
      </div>

      {/* Report Metadata Header */}
      <div className="border-b border-slate-200/85 pb-6">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {report.name}
          </h1>
          <span className="font-mono text-xs font-medium text-slate-500">{report.id}</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-indigo-600" />
            Analysis Date Range:{' '}
            <strong className="font-semibold text-slate-900">{analytics.activeRange.label}</strong>
            {' · '}
            <span className="tabular-nums">{analytics.activeRange.daysCount} days</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Saved: <strong className="font-medium text-slate-900">{formatDateTime(report.createdAt)}</strong>
          </span>

          {report.salesFileName && (
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" />
              Sales: <strong className="font-medium text-slate-900">{report.salesFileName}</strong> (
              {report.salesValidRows} rows)
            </span>
          )}

          {report.expensesFileName && (
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" />
              Expenses:{' '}
              <strong className="font-medium text-slate-900">{report.expensesFileName}</strong> (
              {report.expensesValidRows} rows)
            </span>
          )}
        </div>
      </div>

      {/* 5 SAVED BUSINESS KPI CARDS */}
      <section
        data-gsap-stagger
        aria-label="Historical Key Business Indicators"
        className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div data-gsap-item>
          <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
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
              {analytics.hasSales ? formatCurrency(analytics.kpis.totalRevenue, currency) : '—'}
            </p>
            {analytics.hasSales ? (
              <HistoricalComparisonDelta comparison={analytics.kpis.revenueComparison} />
            ) : (
              <p className="mt-2 text-xs text-slate-500">No sales records in this report.</p>
            )}
          </div>
        </div>

        <div data-gsap-item>
          <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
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
              {analytics.hasExpenses
                ? formatCurrency(analytics.kpis.totalExpenses, currency)
                : 'Not Uploaded'}
            </p>
            {analytics.hasExpenses ? (
              <HistoricalComparisonDelta
                comparison={analytics.kpis.expensesComparison}
                invertGoodDirection
              />
            ) : (
              <p className="mt-2 text-xs text-slate-500">No expenses sheet was attached.</p>
            )}
          </div>
        </div>

        <div data-gsap-item>
          <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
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
              {profitCardValue}
            </p>
            <p className="mt-2 text-xs leading-snug text-slate-600">{profitCardSubtext}</p>
          </div>
        </div>

        <div data-gsap-item>
          <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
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
              {analytics.hasSales ? formatNumber(analytics.kpis.totalOrders, currency) : '—'}
            </p>
            {analytics.hasSales ? (
              <HistoricalComparisonDelta comparison={analytics.kpis.ordersComparison} />
            ) : (
              <p className="mt-2 text-xs text-slate-500">No sales data.</p>
            )}
          </div>
        </div>

        <div data-gsap-item>
          <div className="saas-card relative h-full overflow-hidden rounded-2xl p-5">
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
              {analytics.kpis.averageOrderValue !== null
                ? formatCurrency(analytics.kpis.averageOrderValue, currency)
                : '—'}
            </p>
            {analytics.hasSales ? (
              <HistoricalComparisonDelta comparison={analytics.kpis.aovComparison} />
            ) : (
              <p className="mt-2 text-xs text-slate-500">No sales data.</p>
            )}
          </div>
        </div>
      </section>

      {/* RESTORED HISTORICAL CHARTS: ROW 1 */}
      <section data-gsap-stagger className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div data-gsap-item className="saas-card rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950">
                Revenue Trends
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Saved sales revenue grouped by {analytics.granularity}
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
                    <linearGradient id="histRevFill" x1="0" y1="0" x2="0" y2="1">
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
                    fill="url(#histRevFill)"
                    activeDot={{ r: 5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
                    animationDuration={650}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No sales trend data in this saved report.
              </div>
            )}
          </div>
        </div>

        <div data-gsap-item className="saas-card rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950">
                Expense Trends
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Saved business spending grouped by {analytics.granularity}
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
                      <linearGradient id="histExpBar" x1="0" y1="0" x2="0" y2="1">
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
                      fill="url(#histExpBar)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      animationDuration={650}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">
                  No recorded expenses in this period.
                </div>
              )
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                No expenses spreadsheet was included in this historical report.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RESTORED HISTORICAL CHARTS: ROW 2 */}
      <section data-gsap-stagger className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div data-gsap-item className="saas-card rounded-2xl p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Product Performance
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Top-performing products or services by revenue
          </p>

          <div className="mt-5 h-72 w-full">
            {topProductsSlice.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProductsSlice.map((p, i) => ({ ...p, rankedName: `${i + 1}. ${p.name}` }))}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="histProdBar" x1="0" y1="0" x2="1" y2="0">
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
                    fill="url(#histProdBar)"
                    radius={[0, 6, 6, 0]}
                    barSize={20}
                    animationDuration={650}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No product performance records in this report.
              </div>
            )}
          </div>
        </div>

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
              No expense breakdown recorded in this historical report.
            </div>
          )}
        </div>
      </section>

      {/* DETAILED HISTORICAL TABLES & PROFITABILITY */}
      <section data-gsap-reveal className="saas-card mt-8 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-200/85 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950">
              Saved Sales, Expense & Profitability Details
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Preserved product breakdown, expense categories, and profit methodology from this
              report.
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
                      layoutId="hist-analytics-tab"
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
          {analyticsTab === 'sales' && (
            <motion.div
              key="hist-sales"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mt-6 space-y-8"
            >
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
                    No product sales records found in this saved report.
                  </p>
                )}
              </div>

              {analytics.decliningProducts.length > 0 && (
                <div>
                  <div className="flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-rose-700" />
                    <h3 className="font-display text-sm font-semibold text-slate-950">
                      Products or Services With Declining Sales
                    </h3>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {analytics.decliningProducts.map((item) => (
                      <div
                        key={item.name}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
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
                </div>
              )}
            </motion.div>
          )}

          {analyticsTab === 'expenses' && (
            <motion.div
              key="hist-expenses"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mt-6"
            >
              {analytics.hasExpenses ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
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
                          <td className="px-4 py-3 font-medium text-slate-900">{item.category}</td>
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
              ) : (
                <p className="text-sm text-slate-500">
                  No expenses dataset was attached to this historical report.
                </p>
              )}
            </motion.div>
          )}

          {analyticsTab === 'profitability' && (
            <motion.div
              key="hist-profitability"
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
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs text-slate-500">Gross Profit</p>
                  <p className="mt-1 font-mono text-xl font-bold text-indigo-700 tabular-nums">
                    {prof.grossProfit !== null
                      ? formatCurrency(prof.grossProfit, currency)
                      : 'Not Calculated'}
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
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-950">
                    Calculation Methodology
                  </h3>
                  <p className="mt-1 text-sm text-slate-700">{prof.methodologyNote}</p>
                </div>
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
