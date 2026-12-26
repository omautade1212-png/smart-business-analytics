export type AppPage = 'home' | 'dashboard' | 'upload' | 'history' | 'login' | 'signup';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'AUD' | 'CAD';

export type DateRangePreset = '7d' | '30d' | '3m' | '6m' | 'all' | 'custom';

export type SalesFieldKey =
  | 'date'
  | 'orderId'
  | 'product'
  | 'category'
  | 'quantity'
  | 'unitPrice'
  | 'salesAmount'
  | 'unitCost';

export type ExpenseFieldKey = 'date' | 'category' | 'description' | 'amount';

export type SalesColumnMapping = Record<SalesFieldKey, string>;
export type ExpenseColumnMapping = Record<ExpenseFieldKey, string>;

export interface ParsedSheetData {
  fileName: string;
  fileSize: number;
  sheetNames: string[];
  selectedSheet: string;
  headers: string[];
  rows: Record<string, unknown>[];
  allSheets?: Record<string, { headers: string[]; rows: Record<string, unknown>[] }>;
}

export interface ValidationIssue {
  rowNumber: number;
  severity: 'excluded' | 'warning';
  code:
    | 'missing_date'
    | 'invalid_date'
    | 'missing_amount'
    | 'invalid_number'
    | 'negative_or_refund'
    | 'duplicate_record'
    | 'inconsistent_currency';
  message: string;
  rawPreview?: string;
}

export interface DataQualityReport {
  datasetType: 'sales' | 'expenses';
  fileName: string;
  totalRowsRead: number;
  validRowsCount: number;
  excludedRowsCount: number;
  duplicateRowsCount: number;
  refundOrNegativeCount: number;
  detectedCurrencySymbols: string[];
  missingColumns: string[];
  issues: ValidationIssue[];
  dateRange: { min: string; max: string } | null;
}

export interface NormalizedSaleRecord {
  rowNumber: number;
  date: string; // YYYY-MM-DD
  orderId: string | null;
  product: string;
  category: string;
  quantity: number | null;
  unitPrice: number | null;
  salesAmount: number;
  unitCost: number | null;
  totalCost: number | null;
  isRefund: boolean;
  isDuplicate: boolean;
}

export interface NormalizedExpenseRecord {
  rowNumber: number;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  amount: number;
  isDuplicate: boolean;
}

export interface PeriodComparison {
  available: boolean;
  isPartial: boolean;
  previousPeriodLabel: string;
  currentValue: number;
  previousValue: number | null;
  changePercent: number | null;
  note: string;
}

export interface TimeSeriesPoint {
  dateKey: string;
  label: string;
  revenue: number;
  expenses: number;
  orders: number;
}

export interface ProductPerformanceItem {
  name: string;
  category: string;
  revenue: number;
  unitsSold: number;
  ordersCount: number;
  sharePercent: number;
  previousRevenue: number | null;
  changePercent: number | null;
}

export interface CategoryPerformanceItem {
  category: string;
  revenue: number;
  ordersCount: number;
  sharePercent: number;
}

export interface ExpenseBreakdownItem {
  category: string;
  amount: number;
  count: number;
  sharePercent: number;
  previousAmount: number | null;
  changePercent: number | null;
}

export interface ProfitabilityMetrics {
  hasSalesData: boolean;
  hasExpensesData: boolean;
  hasCogsData: boolean;
  cogsCoveragePercent: number;
  totalCogs: number | null;
  grossProfit: number | null;
  grossMarginPercent: number | null;
  revenueAfterRecordedExpenses: number | null;
  estimatedNetProfit: number | null;
  netMarginPercent: number | null;
  overlappingInventoryExpensesExcluded: number;
  methodologyNote: string;
  limitationNote: string | null;
}

export interface ComputedAnalytics {
  hasSales: boolean;
  hasExpenses: boolean;
  activeRange: {
    preset: DateRangePreset;
    startDate: string;
    endDate: string;
    label: string;
    daysCount: number;
  };
  datasetBounds: {
    minDate: string | null;
    maxDate: string | null;
  };
  kpis: {
    totalRevenue: number;
    revenueComparison: PeriodComparison;
    totalExpenses: number | null;
    expensesComparison: PeriodComparison | null;
    totalOrders: number;
    ordersLabel: 'Unique Orders' | 'Transactions';
    ordersComparison: PeriodComparison;
    averageOrderValue: number | null;
    aovComparison: PeriodComparison | null;
    refundsTotal: number;
    refundsCount: number;
  };
  profitability: ProfitabilityMetrics;
  timeSeries: TimeSeriesPoint[];
  granularity: 'day' | 'week' | 'month';
  topProducts: ProductPerformanceItem[];
  decliningProducts: ProductPerformanceItem[];
  categoryBreakdown: CategoryPerformanceItem[];
  expenseBreakdown: ExpenseBreakdownItem[];
  significantExpenseChanges: ExpenseBreakdownItem[];
}

export type InsightPriority = 'High' | 'Medium' | 'Low';

export interface BusinessInsight {
  title: string;
  observation: string;
  evidence: string;
  whyItMatters: string;
  recommendedAction: string;
  priority: InsightPriority;
}

export interface HistoricalReportRecord {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
  currency: CurrencyCode;
  datePreset: DateRangePreset;
  customStart?: string;
  customEnd?: string;
  salesFileName: string | null;
  expensesFileName: string | null;
  salesValidRows: number;
  expensesValidRows: number;
  salesReportSummary: DataQualityReport | null;
  expensesReportSummary: DataQualityReport | null;
  analytics: ComputedAnalytics;
  insights: BusinessInsight[];
  insightsModel: string | null;
  insightsLatencyMs: number | null;
  insightsGeneratedAt: string | null;
}

