import {
  CategoryPerformanceItem,
  ComputedAnalytics,
  CurrencyCode,
  DataQualityReport,
  DateRangePreset,
  ExpenseBreakdownItem,
  ExpenseColumnMapping,
  NormalizedExpenseRecord,
  NormalizedSaleRecord,
  PeriodComparison,
  ProductPerformanceItem,
  ProfitabilityMetrics,
  SalesColumnMapping,
  TimeSeriesPoint,
  ValidationIssue,
} from '../types/analytics';
import { getCurrencyConfig } from './currency';

const CURRENCY_SYMBOL_PATTERNS: Array<{ symbol: string; regex: RegExp }> = [
  { symbol: '₹', regex: /₹|rs\.?|inr/i },
  { symbol: '$', regex: /\$|usd/i },
  { symbol: '€', regex: /€|eur/i },
  { symbol: '£', regex: /£|gbp/i },
  { symbol: 'AED', regex: /\baed\b/i },
];

function detectCurrencySymbol(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  for (const item of CURRENCY_SYMBOL_PATTERNS) {
    if (item.regex.test(raw)) return item.symbol;
  }
  return null;
}

export function parseNumericValue(raw: unknown): { value: number | null; symbol: string | null } {
  if (raw === null || raw === undefined) return { value: null, symbol: null };
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? { value: raw, symbol: null } : { value: null, symbol: null };
  }
  const str = String(raw).trim();
  if (!str) return { value: null, symbol: null };

  const symbol = detectCurrencySymbol(str);

  // Support accounting negative format: (1,200.50) -> -1200.50
  let negative = false;
  let cleaned = str;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }

  cleaned = cleaned
    .replace(/₹|€|£|\$|rs\.?|inr|usd|eur|gbp|aed|sgd|aud|cad/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!/^[-+]?\d*\.?\d+$/.test(cleaned)) {
    return { value: null, symbol };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return { value: null, symbol };
  return { value: negative ? -Math.abs(num) : num, symbol };
}

function detectSlashDateOrder(values: unknown[]): 'DMY' | 'MDY' {
  let dmyVotes = 0;
  let mdyVotes = 0;
  for (const val of values) {
    if (typeof val !== 'string') continue;
    const match = val.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (!match) continue;
    const first = Number(match[1]);
    const second = Number(match[2]);
    if (first > 12 && second <= 12) dmyVotes++;
    if (second > 12 && first <= 12) mdyVotes++;
  }
  return mdyVotes > dmyVotes ? 'MDY' : 'DMY';
}

function toIsoDate(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function parseDateValue(raw: unknown, slashOrder: 'DMY' | 'MDY' = 'DMY'): string | null {
  if (raw === null || raw === undefined || raw === '') return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return toIsoDate(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  }

  // Excel serial date number fallback
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    const ms = excelEpoch + Math.round(raw) * 86400000;
    const d = new Date(ms);
    return toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }

  const str = String(raw).trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD (with optional time)
  const isoMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s.*)?$/);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    let year = Number(slashMatch[3]);
    if (year < 100) year += 2000;

    if (p1 > 12) return toIsoDate(year, p2, p1);
    if (p2 > 12) return toIsoDate(year, p1, p2);
    return slashOrder === 'MDY'
      ? toIsoDate(year, p1, p2)
      : toIsoDate(year, p2, p1);
  }

  // Named month strings (e.g. "12 Oct 2026" or "Oct 12, 2026")
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return toIsoDate(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
  }

  return null;
}

export function validateAndNormalizeSales(
  rows: Record<string, unknown>[],
  mapping: SalesColumnMapping,
  fileName: string,
  excludeDuplicates = false
): { records: NormalizedSaleRecord[]; report: DataQualityReport } {
  const missingColumns: string[] = [];
  if (!mapping.date) missingColumns.push('Transaction Date');
  if (!mapping.salesAmount && !(mapping.quantity && mapping.unitPrice)) {
    missingColumns.push('Sales Amount (or Quantity + Unit Price)');
  }

  if (missingColumns.length > 0) {
    return {
      records: [],
      report: {
        datasetType: 'sales',
        fileName,
        totalRowsRead: rows.length,
        validRowsCount: 0,
        excludedRowsCount: rows.length,
        duplicateRowsCount: 0,
        refundOrNegativeCount: 0,
        detectedCurrencySymbols: [],
        missingColumns,
        issues: [
          {
            rowNumber: 1,
            severity: 'excluded',
            code: 'missing_amount',
            message: `Missing required column mapping: ${missingColumns.join(', ')}.`,
          },
        ],
        dateRange: null,
      },
    };
  }

  const rawDates = rows.map((r) => r[mapping.date]);
  const slashOrder = detectSlashDateOrder(rawDates);
  const issues: ValidationIssue[] = [];
  const records: NormalizedSaleRecord[] = [];
  const seenSignatures = new Set<string>();
  const currencySymbols = new Set<string>();

  let excludedRowsCount = 0;
  let duplicateRowsCount = 0;
  let refundOrNegativeCount = 0;

  rows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-indexed spreadsheet row after header
    const rawDate = row[mapping.date];
    const dateStr = parseDateValue(rawDate, slashOrder);

    if (rawDate === null || rawDate === undefined || String(rawDate).trim() === '') {
      excludedRowsCount++;
      issues.push({
        rowNumber,
        severity: 'excluded',
        code: 'missing_date',
        message: 'Transaction date is missing.',
      });
      return;
    }

    if (!dateStr) {
      excludedRowsCount++;
      issues.push({
        rowNumber,
        severity: 'excluded',
        code: 'invalid_date',
        message: `Unrecognized date format "${String(rawDate)}".`,
      });
      return;
    }

    const qtyParsed = mapping.quantity ? parseNumericValue(row[mapping.quantity]) : { value: null, symbol: null };
    const priceParsed = mapping.unitPrice ? parseNumericValue(row[mapping.unitPrice]) : { value: null, symbol: null };
    const amountParsed = mapping.salesAmount ? parseNumericValue(row[mapping.salesAmount]) : { value: null, symbol: null };
    const costParsed = mapping.unitCost ? parseNumericValue(row[mapping.unitCost]) : { value: null, symbol: null };

    if (priceParsed.symbol) currencySymbols.add(priceParsed.symbol);
    if (amountParsed.symbol) currencySymbols.add(amountParsed.symbol);
    if (costParsed.symbol) currencySymbols.add(costParsed.symbol);

    const rawAmountVal = mapping.salesAmount ? row[mapping.salesAmount] : '';
    const isAmountCellEmpty =
      rawAmountVal === null || rawAmountVal === undefined || String(rawAmountVal).trim() === '';

    let salesAmount: number | null = amountParsed.value;
    if (salesAmount === null && isAmountCellEmpty && qtyParsed.value !== null && priceParsed.value !== null) {
      salesAmount = qtyParsed.value * priceParsed.value;
    }

    if (salesAmount === null) {
      excludedRowsCount++;
      issues.push({
        rowNumber,
        severity: 'excluded',
        code: isAmountCellEmpty ? 'missing_amount' : 'invalid_number',
        message: isAmountCellEmpty
          ? 'Sales amount is empty and cannot be derived from quantity × unit price.'
          : `Invalid numeric value "${String(rawAmountVal)}" in sales amount.`,
      });
      return;
    }

    const orderIdRaw = mapping.orderId ? String(row[mapping.orderId] ?? '').trim() : '';
    const orderId = orderIdRaw || null;
    const product = mapping.product ? String(row[mapping.product] ?? '').trim() || 'Unspecified Product' : 'All Sales';
    const category = mapping.category ? String(row[mapping.category] ?? '').trim() || 'Uncategorized' : 'General';

    const quantity = qtyParsed.value;
    const unitPrice = priceParsed.value;
    const unitCost = costParsed.value !== null && costParsed.value >= 0 ? costParsed.value : null;

    let totalCost: number | null = null;
    if (unitCost !== null) {
      if (quantity !== null) {
        totalCost = unitCost * Math.abs(quantity);
      } else {
        totalCost = unitCost;
      }
    }

    const isRefund = salesAmount < 0 || (quantity !== null && quantity < 0);
    if (isRefund) {
      refundOrNegativeCount++;
      issues.push({
        rowNumber,
        severity: 'warning',
        code: 'negative_or_refund',
        message: `Negative sales amount or quantity (${salesAmount}) recorded as a refund/adjustment.`,
      });
    }

    const signature = `${dateStr}|${orderId ?? ''}|${product.toLowerCase()}|${category.toLowerCase()}|${salesAmount.toFixed(2)}`;
    const isDuplicate = seenSignatures.has(signature);
    seenSignatures.add(signature);

    if (isDuplicate) {
      duplicateRowsCount++;
      issues.push({
        rowNumber,
        severity: excludeDuplicates ? 'excluded' : 'warning',
        code: 'duplicate_record',
        message: excludeDuplicates
          ? `Exact duplicate of an earlier transaction (${dateStr}, ${product}, ${salesAmount}) — excluded.`
          : `Possible duplicate transaction (${dateStr}, ${product}, ${salesAmount}).`,
      });
      if (excludeDuplicates) {
        excludedRowsCount++;
        return;
      }
    }

    records.push({
      rowNumber,
      date: dateStr,
      orderId,
      product,
      category,
      quantity,
      unitPrice,
      salesAmount,
      unitCost,
      totalCost,
      isRefund,
      isDuplicate,
    });
  });

  if (currencySymbols.size > 1) {
    issues.unshift({
      rowNumber: 1,
      severity: 'warning',
      code: 'inconsistent_currency',
      message: `Multiple currency symbols detected (${Array.from(currencySymbols).join(', ')}). Values are summed numerically without currency conversion.`,
    });
  }

  const sortedDates = records.map((r) => r.date).sort();
  return {
    records,
    report: {
      datasetType: 'sales',
      fileName,
      totalRowsRead: rows.length,
      validRowsCount: records.length,
      excludedRowsCount,
      duplicateRowsCount,
      refundOrNegativeCount,
      detectedCurrencySymbols: Array.from(currencySymbols),
      missingColumns,
      issues,
      dateRange: sortedDates.length
        ? { min: sortedDates[0], max: sortedDates[sortedDates.length - 1] }
        : null,
    },
  };
}

export function validateAndNormalizeExpenses(
  rows: Record<string, unknown>[],
  mapping: ExpenseColumnMapping,
  fileName: string,
  excludeDuplicates = false
): { records: NormalizedExpenseRecord[]; report: DataQualityReport } {
  const missingColumns: string[] = [];
  if (!mapping.date) missingColumns.push('Expense Date');
  if (!mapping.amount) missingColumns.push('Expense Amount');

  if (missingColumns.length > 0) {
    return {
      records: [],
      report: {
        datasetType: 'expenses',
        fileName,
        totalRowsRead: rows.length,
        validRowsCount: 0,
        excludedRowsCount: rows.length,
        duplicateRowsCount: 0,
        refundOrNegativeCount: 0,
        detectedCurrencySymbols: [],
        missingColumns,
        issues: [
          {
            rowNumber: 1,
            severity: 'excluded',
            code: 'missing_amount',
            message: `Missing required column mapping: ${missingColumns.join(', ')}.`,
          },
        ],
        dateRange: null,
      },
    };
  }

  const rawDates = rows.map((r) => r[mapping.date]);
  const slashOrder = detectSlashDateOrder(rawDates);
  const issues: ValidationIssue[] = [];
  const records: NormalizedExpenseRecord[] = [];
  const seenSignatures = new Set<string>();
  const currencySymbols = new Set<string>();

  let excludedRowsCount = 0;
  let duplicateRowsCount = 0;
  let refundOrNegativeCount = 0;

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const rawDate = row[mapping.date];
    const dateStr = parseDateValue(rawDate, slashOrder);

    if (rawDate === null || rawDate === undefined || String(rawDate).trim() === '') {
      excludedRowsCount++;
      issues.push({
        rowNumber,
        severity: 'excluded',
        code: 'missing_date',
        message: 'Expense date is missing.',
      });
      return;
    }

    if (!dateStr) {
      excludedRowsCount++;
      issues.push({
        rowNumber,
        severity: 'excluded',
        code: 'invalid_date',
        message: `Unrecognized date format "${String(rawDate)}".`,
      });
      return;
    }

    const amountParsed = parseNumericValue(row[mapping.amount]);
    if (amountParsed.symbol) currencySymbols.add(amountParsed.symbol);

    if (amountParsed.value === null) {
      const rawAmt = row[mapping.amount];
      const isEmpty = rawAmt === null || rawAmt === undefined || String(rawAmt).trim() === '';
      excludedRowsCount++;
      issues.push({
        rowNumber,
        severity: 'excluded',
        code: isEmpty ? 'missing_amount' : 'invalid_number',
        message: isEmpty
          ? 'Expense amount is empty.'
          : `Invalid numeric value "${String(rawAmt)}" in expense amount.`,
      });
      return;
    }

    const amount = amountParsed.value;
    const category = mapping.category
      ? String(row[mapping.category] ?? '').trim() || 'Uncategorized'
      : 'General Expenses';
    const description = mapping.description
      ? String(row[mapping.description] ?? '').trim()
      : '';

    if (amount < 0) {
      refundOrNegativeCount++;
      issues.push({
        rowNumber,
        severity: 'warning',
        code: 'negative_or_refund',
        message: `Negative expense amount (${amount}) recorded (e.g., vendor credit or refund).`,
      });
    }

    const signature = `${dateStr}|${category.toLowerCase()}|${description.toLowerCase()}|${amount.toFixed(2)}`;
    const isDuplicate = seenSignatures.has(signature);
    seenSignatures.add(signature);

    if (isDuplicate) {
      duplicateRowsCount++;
      issues.push({
        rowNumber,
        severity: excludeDuplicates ? 'excluded' : 'warning',
        code: 'duplicate_record',
        message: excludeDuplicates
          ? `Exact duplicate expense entry (${dateStr}, ${category}, ${amount}) — excluded.`
          : `Possible duplicate expense entry (${dateStr}, ${category}, ${amount}).`,
      });
      if (excludeDuplicates) {
        excludedRowsCount++;
        return;
      }
    }

    records.push({
      rowNumber,
      date: dateStr,
      category,
      description,
      amount,
      isDuplicate,
    });
  });

  if (currencySymbols.size > 1) {
    issues.unshift({
      rowNumber: 1,
      severity: 'warning',
      code: 'inconsistent_currency',
      message: `Multiple currency symbols detected (${Array.from(currencySymbols).join(', ')}). Values are summed numerically without currency conversion.`,
    });
  }

  const sortedDates = records.map((r) => r.date).sort();
  return {
    records,
    report: {
      datasetType: 'expenses',
      fileName,
      totalRowsRead: rows.length,
      validRowsCount: records.length,
      excludedRowsCount,
      duplicateRowsCount,
      refundOrNegativeCount,
      detectedCurrencySymbols: Array.from(currencySymbols),
      missingColumns,
      issues,
      dateRange: sortedDates.length
        ? { min: sortedDates[0], max: sortedDates[sortedDates.length - 1] }
        : null,
    },
  };
}

function addDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function daysBetween(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = endIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(1, Math.round((t2 - t1) / 86400000) + 1);
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatAxisDate(isoDate: string, granularity: 'day' | 'week' | 'month'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (granularity === 'month') {
    return dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  }
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function getBucketKey(isoDate: string, granularity: 'day' | 'week' | 'month'): string {
  if (granularity === 'day') return isoDate;
  if (granularity === 'month') return `${isoDate.slice(0, 7)}-01`;
  // Week starting Monday
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diff = (day + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - diff);
  return dt.toISOString().slice(0, 10);
}

function buildComparison(
  currentValue: number,
  previousValue: number | null,
  previousExists: boolean,
  isPartial: boolean,
  previousPeriodLabel: string,
  earliestDate: string | null
): PeriodComparison {
  if (!previousExists || previousValue === null) {
    return {
      available: false,
      isPartial: false,
      previousPeriodLabel,
      currentValue,
      previousValue: null,
      changePercent: null,
      note: 'No earlier historical data available for comparison.',
    };
  }

  let changePercent: number | null = null;
  if (previousValue !== 0) {
    changePercent = ((currentValue - previousValue) / Math.abs(previousValue)) * 100;
  }

  return {
    available: true,
    isPartial,
    previousPeriodLabel,
    currentValue,
    previousValue,
    changePercent,
    note: isPartial && earliestDate
      ? `Partial prior period (records start ${formatShortDate(earliestDate)}).`
      : `Compared to ${previousPeriodLabel}.`,
  };
}

function isInventoryOrCogsCategory(category: string): boolean {
  return /inventory|cogs|cost of goods|stock purchase|merchandise|raw material|wholesale/i.test(
    category
  );
}

export function computeBusinessAnalytics(
  sales: NormalizedSaleRecord[],
  expenses: NormalizedExpenseRecord[],
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): ComputedAnalytics {
  const allDates = [...sales.map((s) => s.date), ...expenses.map((e) => e.date)].sort();
  const minDate = allDates.length ? allDates[0] : null;
  const maxDate = allDates.length ? allDates[allDates.length - 1] : null;

  let startDate = minDate ?? '2026-01-01';
  let endDate = maxDate ?? '2026-01-01';

  if (maxDate && minDate) {
    if (preset === '7d') {
      startDate = addDays(maxDate, -6);
      if (startDate < minDate) startDate = minDate;
    } else if (preset === '30d') {
      startDate = addDays(maxDate, -29);
      if (startDate < minDate) startDate = minDate;
    } else if (preset === '3m') {
      startDate = addDays(maxDate, -89);
      if (startDate < minDate) startDate = minDate;
    } else if (preset === '6m') {
      startDate = addDays(maxDate, -179);
      if (startDate < minDate) startDate = minDate;
    } else if (preset === 'custom' && customStart && customEnd) {
      startDate = customStart <= customEnd ? customStart : customEnd;
      endDate = customStart <= customEnd ? customEnd : customStart;
    } else {
      startDate = minDate;
      endDate = maxDate;
    }
  }

  const daysCount = daysBetween(startDate, endDate);
  const prevEndDate = addDays(startDate, -1);
  const prevStartDate = addDays(startDate, -daysCount);

  const currentSales = sales.filter((s) => s.date >= startDate && s.date <= endDate);
  const prevSales =
    preset === 'all' ? [] : sales.filter((s) => s.date >= prevStartDate && s.date <= prevEndDate);

  const currentExpenses = expenses.filter((e) => e.date >= startDate && e.date <= endDate);
  const prevExpenses =
    preset === 'all'
      ? []
      : expenses.filter((e) => e.date >= prevStartDate && e.date <= prevEndDate);

  const hasSales = sales.length > 0;
  const hasExpenses = expenses.length > 0;

  const salesMin = sales.length ? sales.map((s) => s.date).sort()[0] : null;
  const expMin = expenses.length ? expenses.map((e) => e.date).sort()[0] : null;

  const hasPrevSales = preset !== 'all' && prevSales.length > 0;
  const isSalesPrevPartial =
    hasPrevSales && salesMin !== null && salesMin > prevStartDate;

  const hasPrevExpenses = preset !== 'all' && prevExpenses.length > 0;
  const isExpensesPrevPartial =
    hasPrevExpenses && expMin !== null && expMin > prevStartDate;

  const totalRevenue = currentSales.reduce((sum, s) => sum + s.salesAmount, 0);
  const prevRevenue = hasPrevSales
    ? prevSales.reduce((sum, s) => sum + s.salesAmount, 0)
    : null;

  const refundsList = currentSales.filter((s) => s.isRefund);
  const refundsTotal = refundsList.reduce((sum, s) => sum + Math.abs(s.salesAmount), 0);

  // Order count: unique order IDs when available across current sales, else transaction count
  const salesWithOrderId = currentSales.filter((s) => s.orderId !== null);
  const useUniqueOrderIds = sales.some((s) => s.orderId !== null) && salesWithOrderId.length > 0;

  const countOrders = (list: NormalizedSaleRecord[]): number => {
    if (useUniqueOrderIds) {
      const ids = new Set(list.map((s) => s.orderId).filter((id): id is string => Boolean(id)));
      return ids.size;
    }
    return list.length;
  };

  const totalOrders = countOrders(currentSales);
  const prevOrders = hasPrevSales ? countOrders(prevSales) : null;

  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : null;
  const prevAov =
    prevOrders !== null && prevOrders > 0 && prevRevenue !== null
      ? prevRevenue / prevOrders
      : null;

  const totalExpenses = hasExpenses
    ? currentExpenses.reduce((sum, e) => sum + e.amount, 0)
    : null;
  const prevExpensesTotal =
    hasExpenses && hasPrevExpenses
      ? prevExpenses.reduce((sum, e) => sum + e.amount, 0)
      : null;

  const previousLabel = `${formatShortDate(prevStartDate)} – ${formatShortDate(prevEndDate)}`;

  // Profitability Engine (Strict Double-Count Prevention & Limitation Transparency)
  const salesWithCogs = currentSales.filter((s) => s.totalCost !== null);
  const cogsCoveragePercent =
    currentSales.length > 0 ? (salesWithCogs.length / currentSales.length) * 100 : 0;
  const hasCogsData = salesWithCogs.length > 0 && cogsCoveragePercent >= 50;

  let totalCogs: number | null = null;
  let grossProfit: number | null = null;
  let grossMarginPercent: number | null = null;

  if (hasCogsData) {
    totalCogs = salesWithCogs.reduce((sum, s) => sum + (s.totalCost ?? 0), 0);
    const coveredRevenue = salesWithCogs.reduce((sum, s) => sum + s.salesAmount, 0);
    grossProfit = coveredRevenue - totalCogs;
    grossMarginPercent = coveredRevenue > 0 ? (grossProfit / coveredRevenue) * 100 : null;
  }

  const revenueAfterRecordedExpenses =
    hasSales && hasExpenses && totalExpenses !== null ? totalRevenue - totalExpenses : null;

  let estimatedNetProfit: number | null = null;
  let netMarginPercent: number | null = null;
  let overlappingInventoryExpensesExcluded = 0;
  let methodologyNote = '';
  let limitationNote: string | null = null;

  if (!hasSales) {
    methodologyNote = 'Upload sales records to evaluate revenue and profitability.';
    limitationNote = 'Sales data is required before profitability can be computed.';
  } else if (hasCogsData && hasExpenses && totalExpenses !== null && grossProfit !== null) {
    // Prevent double counting inventory/COGS expense categories when unit-level COGS is already deducted
    const operatingExpenses = currentExpenses.reduce((sum, e) => {
      if (isInventoryOrCogsCategory(e.category)) {
        overlappingInventoryExpensesExcluded += e.amount;
        return sum;
      }
      return sum + e.amount;
    }, 0);

    estimatedNetProfit = grossProfit - operatingExpenses;
    netMarginPercent = totalRevenue > 0 ? (estimatedNetProfit / totalRevenue) * 100 : null;
    methodologyNote =
      overlappingInventoryExpensesExcluded > 0
        ? 'Estimated Net Profit = Gross Profit (Revenue − Unit COGS) − Operating Expenses. Inventory/COGS expense rows were excluded from Operating Expenses to avoid double counting.'
        : 'Estimated Net Profit = Gross Profit (Revenue − Unit COGS) − Recorded Operating Expenses.';
    if (cogsCoveragePercent < 100) {
      limitationNote = `Unit cost was available for ${cogsCoveragePercent.toFixed(0)}% of transactions; Gross Profit reflects those covered transactions.`;
    }
  } else if (hasCogsData && !hasExpenses) {
    methodologyNote = 'Gross Profit = Revenue − Unit COGS for transactions with unit cost.';
    limitationNote =
      'Operating expenses data is not uploaded, so Estimated Net Profit cannot be calculated.';
  } else if (!hasCogsData && hasExpenses) {
    methodologyNote =
      'Revenue After Recorded Expenses = Total Revenue − Total Recorded Expenses.';
    limitationNote =
      'Product cost (Unit Cost / COGS) is missing from the sales dataset. Revenue After Recorded Expenses is shown for transparency and is not necessarily actual net profit.';
  } else {
    methodologyNote = 'Only revenue data is currently available.';
    limitationNote =
      'Upload Unit Cost in your sales file and/or an Expenses spreadsheet to calculate Gross Profit or Estimated Net Profit.';
  }

  // Time Series
  const granularity: 'day' | 'week' | 'month' =
    daysCount > 120 ? 'month' : daysCount > 45 ? 'week' : 'day';

  const bucketMap = new Map<string, { revenue: number; expenses: number; ordersSet: Set<string>; txCount: number }>();

  const ensureBucket = (key: string) => {
    let entry = bucketMap.get(key);
    if (!entry) {
      entry = { revenue: 0, expenses: 0, ordersSet: new Set<string>(), txCount: 0 };
      bucketMap.set(key, entry);
    }
    return entry;
  };

  for (const s of currentSales) {
    const key = getBucketKey(s.date, granularity);
    const b = ensureBucket(key);
    b.revenue += s.salesAmount;
    b.txCount += 1;
    if (s.orderId) b.ordersSet.add(s.orderId);
  }

  for (const e of currentExpenses) {
    const key = getBucketKey(e.date, granularity);
    const b = ensureBucket(key);
    b.expenses += e.amount;
  }

  const timeSeries: TimeSeriesPoint[] = Array.from(bucketMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, b]) => ({
      dateKey,
      label: formatAxisDate(dateKey, granularity),
      revenue: b.revenue,
      expenses: b.expenses,
      orders: useUniqueOrderIds ? b.ordersSet.size : b.txCount,
    }));

  // Product Performance & Declining Products
  // Note: If no prior period exists (e.g. "All Time"), split current period into first half vs second half if >= 14 days for declining product signals
  const productMap = new Map<
    string,
    { category: string; revenue: number; units: number; orderIds: Set<string>; txCount: number }
  >();
  for (const s of currentSales) {
    const existing = productMap.get(s.product) ?? {
      category: s.category,
      revenue: 0,
      units: 0,
      orderIds: new Set<string>(),
      txCount: 0,
    };
    existing.revenue += s.salesAmount;
    existing.units += s.quantity ?? 1;
    existing.txCount += 1;
    if (s.orderId) existing.orderIds.add(s.orderId);
    productMap.set(s.product, existing);
  }

  const prevProductRevenueMap = new Map<string, number>();
  let productComparisonSource: NormalizedSaleRecord[] = prevSales;
  let currentProductHalfSource: NormalizedSaleRecord[] = currentSales;

  if (!hasPrevSales && daysCount >= 14) {
    const midDate = addDays(startDate, Math.floor(daysCount / 2));
    productComparisonSource = currentSales.filter((s) => s.date < midDate);
    currentProductHalfSource = currentSales.filter((s) => s.date >= midDate);
  }

  const canCompareProducts = productComparisonSource.length > 0;
  if (canCompareProducts) {
    for (const s of productComparisonSource) {
      prevProductRevenueMap.set(
        s.product,
        (prevProductRevenueMap.get(s.product) ?? 0) + s.salesAmount
      );
    }
  }

  const recentHalfProductMap = new Map<string, number>();
  if (!hasPrevSales && canCompareProducts) {
    for (const s of currentProductHalfSource) {
      recentHalfProductMap.set(
        s.product,
        (recentHalfProductMap.get(s.product) ?? 0) + s.salesAmount
      );
    }
  }

  const productsList: ProductPerformanceItem[] = Array.from(productMap.entries())
    .map(([name, info]) => {
      const prevRev = canCompareProducts ? prevProductRevenueMap.get(name) ?? 0 : null;
      const compareCurrentRev = !hasPrevSales && canCompareProducts
        ? recentHalfProductMap.get(name) ?? 0
        : info.revenue;

      let changePercent: number | null = null;
      if (prevRev !== null && prevRev > 0) {
        changePercent = ((compareCurrentRev - prevRev) / prevRev) * 100;
      }

      return {
        name,
        category: info.category,
        revenue: info.revenue,
        unitsSold: info.units,
        ordersCount: useUniqueOrderIds && info.orderIds.size > 0 ? info.orderIds.size : info.txCount,
        sharePercent: totalRevenue > 0 ? (info.revenue / totalRevenue) * 100 : 0,
        previousRevenue: prevRev,
        changePercent,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const decliningProducts = productsList
    .filter((p) => p.changePercent !== null && p.changePercent < -5 && (p.previousRevenue ?? 0) > 0)
    .sort((a, b) => (a.changePercent ?? 0) - (b.changePercent ?? 0))
    .slice(0, 6);

  // Category Breakdown
  const catMap = new Map<string, { revenue: number; orders: Set<string>; txCount: number }>();
  for (const s of currentSales) {
    const entry = catMap.get(s.category) ?? {
      revenue: 0,
      orders: new Set<string>(),
      txCount: 0,
    };
    entry.revenue += s.salesAmount;
    entry.txCount += 1;
    if (s.orderId) entry.orders.add(s.orderId);
    catMap.set(s.category, entry);
  }

  const categoryBreakdown: CategoryPerformanceItem[] = Array.from(catMap.entries())
    .map(([category, info]) => ({
      category,
      revenue: info.revenue,
      ordersCount: useUniqueOrderIds && info.orders.size > 0 ? info.orders.size : info.txCount,
      sharePercent: totalRevenue > 0 ? (info.revenue / totalRevenue) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Expense Breakdown & Significant Spending Changes
  const expCatMap = new Map<string, { amount: number; count: number }>();
  for (const e of currentExpenses) {
    const entry = expCatMap.get(e.category) ?? { amount: 0, count: 0 };
    entry.amount += e.amount;
    entry.count += 1;
    expCatMap.set(e.category, entry);
  }

  const prevExpCatMap = new Map<string, number>();
  if (hasPrevExpenses) {
    for (const e of prevExpenses) {
      prevExpCatMap.set(e.category, (prevExpCatMap.get(e.category) ?? 0) + e.amount);
    }
  }

  const expTotalSafe = totalExpenses ?? 0;
  const expenseBreakdown: ExpenseBreakdownItem[] = Array.from(expCatMap.entries())
    .map(([category, info]) => {
      const prevAmt = hasPrevExpenses ? prevExpCatMap.get(category) ?? 0 : null;
      const changePercent =
        prevAmt !== null && prevAmt > 0 ? ((info.amount - prevAmt) / prevAmt) * 100 : null;
      return {
        category,
        amount: info.amount,
        count: info.count,
        sharePercent: expTotalSafe > 0 ? (info.amount / expTotalSafe) * 100 : 0,
        previousAmount: prevAmt,
        changePercent,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const significantExpenseChanges = expenseBreakdown
    .filter((item) => item.changePercent !== null && Math.abs(item.changePercent) >= 10)
    .sort((a, b) => Math.abs(b.changePercent ?? 0) - Math.abs(a.changePercent ?? 0))
    .slice(0, 5);

  return {
    hasSales,
    hasExpenses,
    activeRange: {
      preset,
      startDate,
      endDate,
      label: `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`,
      daysCount,
    },
    datasetBounds: {
      minDate,
      maxDate,
    },
    kpis: {
      totalRevenue,
      revenueComparison: buildComparison(
        totalRevenue,
        prevRevenue,
        hasPrevSales,
        isSalesPrevPartial,
        previousLabel,
        salesMin
      ),
      totalExpenses,
      expensesComparison: hasExpenses
        ? buildComparison(
            totalExpenses ?? 0,
            prevExpensesTotal,
            hasPrevExpenses,
            isExpensesPrevPartial,
            previousLabel,
            expMin
          )
        : null,
      totalOrders,
      ordersLabel: useUniqueOrderIds ? 'Unique Orders' : 'Transactions',
      ordersComparison: buildComparison(
        totalOrders,
        prevOrders,
        hasPrevSales,
        isSalesPrevPartial,
        previousLabel,
        salesMin
      ),
      averageOrderValue,
      aovComparison:
        averageOrderValue !== null
          ? buildComparison(
              averageOrderValue,
              prevAov,
              hasPrevSales && prevOrders !== null && prevOrders > 0,
              isSalesPrevPartial,
              previousLabel,
              salesMin
            )
          : null,
      refundsTotal,
      refundsCount: refundsList.length,
    },
    profitability: {
      hasSalesData: hasSales,
      hasExpensesData: hasExpenses,
      hasCogsData,
      cogsCoveragePercent,
      totalCogs,
      grossProfit,
      grossMarginPercent,
      revenueAfterRecordedExpenses,
      estimatedNetProfit,
      netMarginPercent,
      overlappingInventoryExpensesExcluded,
      methodologyNote,
      limitationNote,
    },
    timeSeries,
    granularity,
    topProducts: productsList.slice(0, 10),
    decliningProducts,
    categoryBreakdown,
    expenseBreakdown,
    significantExpenseChanges,
  };
}
