import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DragEvent, useRef, useState } from 'react';
import {
  CurrencyCode,
  DataQualityReport,
  ExpenseColumnMapping,
  ExpenseFieldKey,
  NormalizedExpenseRecord,
  NormalizedSaleRecord,
  ParsedSheetData,
  SalesColumnMapping,
  SalesFieldKey,
} from '../types/analytics';
import {
  validateAndNormalizeExpenses,
  validateAndNormalizeSales,
} from '../utils/analyticsEngine';
import { CURRENCY_OPTIONS, formatFileSize } from '../utils/currency';
import {
  autoDetectExpenseMapping,
  autoDetectSalesMapping,
  downloadCsvTemplate,
  generateExpensesTemplateCsv,
  generateSalesTemplateCsv,
  parseSpreadsheetFile,
  switchParsedSheet,
} from '../utils/spreadsheetParser';
import { useGsapScrollScope } from './MotionPrimitives';

interface UploadDataPageProps {
  isDemoMode: boolean;
  currency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  existingSalesReport: DataQualityReport | null;
  existingExpensesReport: DataQualityReport | null;
  onCommitSales: (records: NormalizedSaleRecord[], report: DataQualityReport) => void;
  onCommitExpenses: (records: NormalizedExpenseRecord[], report: DataQualityReport) => void;
  onClearData: () => void;
  onTryDemo: () => void;
  onGoToDashboard: () => void;
}

interface PendingFileMeta {
  name: string;
  size: number;
  typeLabel: string;
}

function getFileTypeLabel(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx')) return 'Excel (.xlsx)';
  if (lower.endsWith('.xls')) return 'Excel (.xls)';
  if (lower.endsWith('.csv')) return 'CSV (.csv)';
  return 'Spreadsheet';
}

const SALES_FIELDS: Array<{ key: SalesFieldKey; label: string; required?: boolean; hint: string }> = [
  { key: 'date', label: 'Transaction Date', required: true, hint: 'Required to build trends and date filters' },
  { key: 'salesAmount', label: 'Sales Amount', hint: 'Required unless Quantity + Unit Price are mapped' },
  { key: 'orderId', label: 'Order ID', hint: 'Optional — enables unique order count & AOV' },
  { key: 'product', label: 'Product / Service Name', hint: 'Optional — enables top & declining products' },
  { key: 'category', label: 'Category', hint: 'Optional — enables category breakdown' },
  { key: 'quantity', label: 'Quantity', hint: 'Optional — used if Sales Amount is missing' },
  { key: 'unitPrice', label: 'Unit Price', hint: 'Optional — used if Sales Amount is missing' },
  { key: 'unitCost', label: 'Unit Cost (COGS)', hint: 'Optional — unlocks Gross & Net Profit' },
];

const EXPENSE_FIELDS: Array<{ key: ExpenseFieldKey; label: string; required?: boolean; hint: string }> = [
  { key: 'date', label: 'Expense Date', required: true, hint: 'Required to track spending over time' },
  { key: 'amount', label: 'Expense Amount', required: true, hint: 'Required spending amount' },
  { key: 'category', label: 'Expense Category', hint: 'Optional — groups spending by category' },
  { key: 'description', label: 'Expense Description', hint: 'Optional — notes or vendor memo' },
];

interface QualityReportCardProps {
  report: DataQualityReport;
}

function QualityReportCard({ report }: QualityReportCardProps) {
  const [expanded, setExpanded] = useState(false);
  const issuePreview = report.issues.slice(0, 50);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-display text-sm font-semibold text-slate-950">
            Data Quality Report · {report.fileName}
          </h4>
          <p className="mt-0.5 text-xs text-slate-500">
            {report.dateRange
              ? `Valid date span: ${report.dateRange.min} to ${report.dateRange.max}`
              : 'No valid dated records found'}
          </p>
        </div>

        {report.issues.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/40 cursor-pointer"
          >
            {expanded ? 'Hide Issues' : `Inspect ${report.issues.length} Flagged Items`}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs text-slate-500">Rows Read</p>
          <p className="mt-1 font-mono text-base font-semibold text-slate-950 tabular-nums">
            {report.totalRowsRead}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs text-slate-500">Valid Accepted</p>
          <p className="mt-1 font-mono text-base font-semibold text-emerald-700 tabular-nums">
            {report.validRowsCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs text-slate-500">Excluded Rows</p>
          <p
            className={`mt-1 font-mono text-base font-semibold tabular-nums ${
              report.excludedRowsCount > 0 ? 'text-rose-700' : 'text-slate-950'
            }`}
          >
            {report.excludedRowsCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs text-slate-500">Duplicates / Refunds</p>
          <p className="mt-1 font-mono text-base font-semibold text-amber-700 tabular-nums">
            {report.duplicateRowsCount} / {report.refundOrNegativeCount}
          </p>
        </div>
      </div>

      {report.issues.length === 0 && (
        <div className="mt-3.5 flex items-center gap-2 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>All rows passed validation with no formatting errors or missing fields.</span>
        </div>
      )}

      <AnimatePresence initial={false}>
        {expanded && report.issues.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="mt-4 overflow-hidden"
          >
            <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Row</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issuePreview.map((issue, idx) => (
                    <tr key={`${issue.rowNumber}-${idx}`} className="hover:bg-indigo-50/35">
                      <td className="px-3.5 py-2 font-mono text-slate-600 tabular-nums">
                        #{issue.rowNumber}
                      </td>
                      <td className="px-3.5 py-2">
                        <span
                          className={`font-medium ${
                            issue.severity === 'excluded' ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {issue.severity === 'excluded' ? 'Excluded' : 'Warning'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 text-slate-700">{issue.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.issues.length > 50 && (
                <p className="border-t border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-500">
                  Showing first 50 of {report.issues.length} flagged records.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function UploadDataPage({
  isDemoMode,
  currency,
  onCurrencyChange,
  existingSalesReport,
  existingExpensesReport,
  onCommitSales,
  onCommitExpenses,
  onClearData,
  onTryDemo,
  onGoToDashboard,
}: UploadDataPageProps) {
  const [activeTab, setActiveTab] = useState<'sales' | 'expenses'>('sales');
  const scopeRef = useRef<HTMLDivElement | null>(null);
  useGsapScrollScope(scopeRef, []);

  // Sales staging state
  const [salesParsed, setSalesParsed] = useState<ParsedSheetData | null>(null);
  const [salesMapping, setSalesMapping] = useState<SalesColumnMapping | null>(null);
  const [salesError, setSalesError] = useState<string | null>(null);
  const [salesExcludeDups, setSalesExcludeDups] = useState(false);
  const [salesDragging, setSalesDragging] = useState(false);
  const [salesParsingFile, setSalesParsingFile] = useState<PendingFileMeta | null>(null);

  // Expenses staging state
  const [expParsed, setExpParsed] = useState<ParsedSheetData | null>(null);
  const [expMapping, setExpMapping] = useState<ExpenseColumnMapping | null>(null);
  const [expError, setExpError] = useState<string | null>(null);
  const [expExcludeDups, setExpExcludeDups] = useState(false);
  const [expDragging, setExpDragging] = useState(false);
  const [expParsingFile, setExpParsingFile] = useState<PendingFileMeta | null>(null);

  // Demo replacement confirmation state
  const [pendingAction, setPendingAction] = useState<{
    type: 'sales' | 'expenses';
  } | null>(null);

  const salesInputRef = useRef<HTMLInputElement | null>(null);
  const expInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelected = async (file: File, type: 'sales' | 'expenses') => {
    const meta: PendingFileMeta = {
      name: file.name,
      size: file.size,
      typeLabel: getFileTypeLabel(file.name),
    };

    if (type === 'sales') {
      setSalesError(null);
      setSalesParsingFile(meta);
      try {
        const parsed = await parseSpreadsheetFile(file);
        setSalesParsed(parsed);
        setSalesMapping(autoDetectSalesMapping(parsed.headers));
      } catch (err) {
        setSalesParsed(null);
        setSalesMapping(null);
        setSalesError(err instanceof Error ? err.message : 'Unable to parse spreadsheet.');
      } finally {
        setSalesParsingFile(null);
      }
    } else {
      setExpError(null);
      setExpParsingFile(meta);
      try {
        const parsed = await parseSpreadsheetFile(file);
        setExpParsed(parsed);
        setExpMapping(autoDetectExpenseMapping(parsed.headers));
      } catch (err) {
        setExpParsed(null);
        setExpMapping(null);
        setExpError(err instanceof Error ? err.message : 'Unable to parse spreadsheet.');
      } finally {
        setExpParsingFile(null);
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, type: 'sales' | 'expenses') => {
    e.preventDefault();
    if (type === 'sales') setSalesDragging(false);
    else setExpDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileSelected(file, type);
  };

  const executeCommit = (type: 'sales' | 'expenses') => {
    if (type === 'sales' && salesParsed && salesMapping) {
      if (!salesMapping.date) {
        setSalesError('Please map a Transaction Date column before processing.');
        return;
      }
      if (!salesMapping.salesAmount && !(salesMapping.quantity && salesMapping.unitPrice)) {
        setSalesError(
          'Please map a Sales Amount column, or map both Quantity and Unit Price.'
        );
        return;
      }
      setSalesError(null);
      const { records, report } = validateAndNormalizeSales(
        salesParsed.rows,
        salesMapping,
        salesParsed.fileName,
        salesExcludeDups
      );
      onCommitSales(records, report);
      setSalesParsed(null);
      setSalesMapping(null);
    }

    if (type === 'expenses' && expParsed && expMapping) {
      if (!expMapping.date || !expMapping.amount) {
        setExpError('Please map both Expense Date and Expense Amount columns before processing.');
        return;
      }
      setExpError(null);
      const { records, report } = validateAndNormalizeExpenses(
        expParsed.rows,
        expMapping,
        expParsed.fileName,
        expExcludeDups
      );
      onCommitExpenses(records, report);
      setExpParsed(null);
      setExpMapping(null);
    }
  };

  const handleConfirmMapping = (type: 'sales' | 'expenses') => {
    if (isDemoMode) {
      setPendingAction({ type });
      return;
    }
    executeCommit(type);
  };

  const handleSheetChange = (sheetName: string, type: 'sales' | 'expenses') => {
    if (type === 'sales' && salesParsed) {
      const updated = switchParsedSheet(salesParsed, sheetName);
      setSalesParsed(updated);
      setSalesMapping(autoDetectSalesMapping(updated.headers));
    } else if (type === 'expenses' && expParsed) {
      const updated = switchParsedSheet(expParsed, sheetName);
      setExpParsed(updated);
      setExpMapping(autoDetectExpenseMapping(updated.headers));
    }
  };

  const hasAnyUploaded = Boolean(existingSalesReport || existingExpensesReport);

  return (
    <div ref={scopeRef} className="mx-auto max-w-[1240px] px-6 py-10">
      {/* Page Header & Utility Controls */}
      <div className="flex flex-col gap-6 border-b border-slate-200/85 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-indigo-600">
            Spreadsheet Ingestion & Validation
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Upload Business Data
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Import your Sales CSV or Excel workbook first, then optionally add your Expenses sheet.
            Spreadsheets stay in your browser and are never permanently stored on external servers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="upload-currency" className="sr-only">
              Display Currency
            </label>
            <select
              id="upload-currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-xs focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onTryDemo}
            className="rounded-xl border border-indigo-200 bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Demo Dataset
          </button>

          {(hasAnyUploaded || isDemoMode) && (
            <button
              type="button"
              onClick={onClearData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Business Data
            </button>
          )}
        </div>
      </div>

      {/* Demo Banner */}
      {isDemoMode && (
        <div className="mt-6 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm text-amber-950">
            <Info className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong className="font-semibold">DEMO DATA – Illustrative Business Information</strong>
              {' · '}
              Uploading your own file below will ask to replace this demo dataset.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToDashboard}
            className="text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Demo Dashboard →
          </button>
        </div>
      )}

      {/* Demo Replacement Confirmation Banner */}
      <AnimatePresence>
        {pendingAction && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="mt-6 rounded-2xl border border-indigo-200 bg-[#EEF2FF]/90 p-5 shadow-xs"
          >
            <h3 className="font-display text-sm font-semibold text-slate-950">
              Replace Demonstration Dataset With Your Real Data?
            </h3>
            <p className="mt-1 text-sm text-slate-700">
              You are currently viewing illustrative demo data. Confirming will clear all demo
              records so your uploaded business numbers never mix with sample figures.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = pendingAction.type;
                  setPendingAction(null);
                  executeCommit(target);
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Replace Demo & Process My Data
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Workspace Status Strip */}
      <AnimatePresence>
        {hasAnyUploaded && !isDemoMode && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-5 py-4"
          >
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-800">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Active Workspace Ready</span>
              </div>
              {existingSalesReport && (
                <span className="text-xs text-slate-600 tabular-nums">
                  Sales: <strong className="text-slate-900">{existingSalesReport.validRowsCount}</strong> valid rows
                </span>
              )}
              {existingExpensesReport && (
                <span className="text-xs text-slate-600 tabular-nums">
                  Expenses: <strong className="text-slate-900">{existingExpensesReport.validRowsCount}</strong> valid rows
                </span>
              )}
            </div>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onGoToDashboard}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Business Dashboard →
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dataset Switcher Tabs + Templates */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1">
          {(
            [
              { id: 'sales', label: '1. Sales Data (Primary)' },
              { id: 'expenses', label: '2. Expenses Data (Optional)' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-slate-950 font-semibold' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="upload-dataset-tab"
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

        {/* Sample CSV Templates */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadCsvTemplate('sample_sales_template.csv', generateSalesTemplateCsv())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600" />
            Sales Template (.csv)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsvTemplate('sample_expenses_template.csv', generateExpensesTemplateCsv())
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600" />
            Expenses Template (.csv)
          </button>
        </div>
      </div>

      {/* SALES & EXPENSES WORKFLOW */}
      <AnimatePresence mode="wait">
        {activeTab === 'sales' && (
          <motion.div
            key="upload-sales-panel"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card mt-6 rounded-2xl p-6 sm:p-8"
          >
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-slate-950">
                Upload Sales Spreadsheet
              </h2>
              <p className="text-sm text-slate-600">
                Supported columns: Transaction Date, Order ID, Product or Service, Category, Quantity,
                Unit Price, Sales Amount, and optional Unit Cost.
              </p>
            </div>

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setSalesDragging(true);
              }}
              onDragLeave={() => setSalesDragging(false)}
              onDrop={(e) => handleDrop(e, 'sales')}
              className={`mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-11 text-center transition-all duration-200 ${
                salesDragging
                  ? 'border-indigo-500 bg-[#EEF2FF]/75 shadow-[0_0_0_4px_rgba(99,102,241,0.12)]'
                  : 'border-slate-300 bg-slate-50/70 hover:border-indigo-300 hover:bg-[#EEF2FF]/30'
              }`}
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border bg-white shadow-xs transition-colors ${
                  salesDragging
                    ? 'border-indigo-300 text-indigo-700'
                    : 'border-indigo-100 text-indigo-600'
                }`}
              >
                {salesParsingFile ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Upload className="h-5 w-5" />
                )}
              </div>

              {salesParsingFile ? (
                <div className="mt-3.5 space-y-1">
                  <p className="text-sm font-semibold text-indigo-700">
                    Reading {salesParsingFile.name}…
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {salesParsingFile.typeLabel} · {formatFileSize(salesParsingFile.size)}
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-3.5 text-sm font-semibold text-slate-900">
                    Drag and drop your Sales CSV or Excel (.xlsx) file here
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Any column naming convention is supported—you can review mappings before processing.
                  </p>
                </>
              )}

              <input
                ref={salesInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file, 'sales');
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={Boolean(salesParsingFile)}
                onClick={() => salesInputRef.current?.click()}
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                Browse Files
              </button>
            </div>

            {salesError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{salesError}</span>
              </div>
            )}

            {/* Parsed Sales Preview & Column Mapping */}
            <AnimatePresence>
              {salesParsed && salesMapping && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="mt-8 border-t border-slate-200 pt-7"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-indigo-100 bg-[#EEF2FF]/50 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-indigo-600 border border-indigo-100 shadow-xs">
                        <FileSpreadsheet className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-950">{salesParsed.fileName}</p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {getFileTypeLabel(salesParsed.fileName)} · {formatFileSize(salesParsed.fileSize)} ·{' '}
                          {salesParsed.rows.length} rows detected
                        </p>
                      </div>
                    </div>

                    {salesParsed.sheetNames.length > 1 && (
                      <div className="flex items-center gap-2">
                        <label htmlFor="sales-sheet-select" className="text-xs font-medium text-slate-700">
                          Select Worksheet:
                        </label>
                        <select
                          id="sales-sheet-select"
                          value={salesParsed.selectedSheet}
                          onChange={(e) => handleSheetChange(e.target.value, 'sales')}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          {salesParsed.sheetNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Column Mapping Grid */}
                  <div className="mt-6">
                    <h3 className="font-display text-sm font-semibold text-slate-950">
                      Confirm Detected Column Mappings
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      We matched your headers automatically. Adjust any dropdown if your spreadsheet uses
                      different column names.
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {SALES_FIELDS.map((field) => (
                        <div
                          key={field.key}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition-colors hover:border-indigo-200"
                        >
                          <label
                            htmlFor={`sales-map-${field.key}`}
                            className="block text-xs font-semibold text-slate-900"
                          >
                            {field.label}
                            {field.required && <span className="text-rose-600"> *</span>}
                          </label>
                          <select
                            id={`sales-map-${field.key}`}
                            value={salesMapping[field.key]}
                            onChange={(e) =>
                              setSalesMapping((prev) =>
                                prev ? { ...prev, [field.key]: e.target.value } : prev
                              )
                            }
                            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          >
                            <option value="">— Not Mapped —</option>
                            {salesParsed.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                          <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{field.hint}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Data Preview Table with Sticky Header */}
                  <div className="mt-6">
                    <h3 className="font-display text-sm font-semibold text-slate-950">
                      Spreadsheet Preview (First {Math.min(8, salesParsed.rows.length)} Rows)
                    </h3>
                    <div className="mt-3 max-h-[340px] overflow-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-slate-600">
                          <tr>
                            {salesParsed.headers.map((h) => (
                              <th key={h} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {salesParsed.rows.slice(0, 8).map((row, idx) => (
                            <tr key={idx} className="transition-colors hover:bg-indigo-50/35">
                              {salesParsed.headers.map((h) => (
                                <td
                                  key={h}
                                  className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap tabular-nums max-w-[200px] truncate"
                                >
                                  {row[h] instanceof Date
                                    ? row[h].toISOString().slice(0, 10)
                                    : String(row[h] ?? '')}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Validation Options & Confirm Button */}
                  <div className="mt-6 flex flex-col gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={salesExcludeDups}
                        onChange={(e) => setSalesExcludeDups(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                      />
                      <span>Exclude exact duplicate rows automatically (flagged in Data Quality Report)</span>
                    </label>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleConfirmMapping('sales')}
                      className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Confirm Mapping & Process Sales Data
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Existing Sales Quality Report */}
            {existingSalesReport && !isDemoMode && <QualityReportCard report={existingSalesReport} />}
          </motion.div>
        )}

        {activeTab === 'expenses' && (
          <motion.div
            key="upload-expenses-panel"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="saas-card mt-6 rounded-2xl p-6 sm:p-8"
          >
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-slate-950">
                Upload Expenses Spreadsheet (Optional)
              </h2>
              <p className="text-sm text-slate-600">
                Add recorded business expenses (rent, wages, utilities, marketing, supplies) to view
                expense trends, category breakdowns, and net cash analysis.
              </p>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setExpDragging(true);
              }}
              onDragLeave={() => setExpDragging(false)}
              onDrop={(e) => handleDrop(e, 'expenses')}
              className={`mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-11 text-center transition-all duration-200 ${
                expDragging
                  ? 'border-indigo-500 bg-[#EEF2FF]/75 shadow-[0_0_0_4px_rgba(99,102,241,0.12)]'
                  : 'border-slate-300 bg-slate-50/70 hover:border-indigo-300 hover:bg-[#EEF2FF]/30'
              }`}
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border bg-white shadow-xs transition-colors ${
                  expDragging
                    ? 'border-indigo-300 text-indigo-700'
                    : 'border-indigo-100 text-indigo-600'
                }`}
              >
                {expParsingFile ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Upload className="h-5 w-5" />
                )}
              </div>

              {expParsingFile ? (
                <div className="mt-3.5 space-y-1">
                  <p className="text-sm font-semibold text-indigo-700">
                    Reading {expParsingFile.name}…
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {expParsingFile.typeLabel} · {formatFileSize(expParsingFile.size)}
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-3.5 text-sm font-semibold text-slate-900">
                    Drag and drop your Expenses CSV or Excel (.xlsx) file here
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Works alongside your sales spreadsheet without mixing unrelated rows.
                  </p>
                </>
              )}

              <input
                ref={expInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file, 'expenses');
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={Boolean(expParsingFile)}
                onClick={() => expInputRef.current?.click()}
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                Browse Files
              </button>
            </div>

            {expError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{expError}</span>
              </div>
            )}

            <AnimatePresence>
              {expParsed && expMapping && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="mt-8 border-t border-slate-200 pt-7"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-indigo-100 bg-[#EEF2FF]/50 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-indigo-600 border border-indigo-100 shadow-xs">
                        <FileSpreadsheet className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-950">{expParsed.fileName}</p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {getFileTypeLabel(expParsed.fileName)} · {formatFileSize(expParsed.fileSize)} ·{' '}
                          {expParsed.rows.length} rows detected
                        </p>
                      </div>
                    </div>

                    {expParsed.sheetNames.length > 1 && (
                      <div className="flex items-center gap-2">
                        <label htmlFor="exp-sheet-select" className="text-xs font-medium text-slate-700">
                          Select Worksheet:
                        </label>
                        <select
                          id="exp-sheet-select"
                          value={expParsed.selectedSheet}
                          onChange={(e) => handleSheetChange(e.target.value, 'expenses')}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          {expParsed.sheetNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="mt-6">
                    <h3 className="font-display text-sm font-semibold text-slate-950">
                      Confirm Detected Expense Columns
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {EXPENSE_FIELDS.map((field) => (
                        <div
                          key={field.key}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition-colors hover:border-indigo-200"
                        >
                          <label
                            htmlFor={`exp-map-${field.key}`}
                            className="block text-xs font-semibold text-slate-900"
                          >
                            {field.label}
                            {field.required && <span className="text-rose-600"> *</span>}
                          </label>
                          <select
                            id={`exp-map-${field.key}`}
                            value={expMapping[field.key]}
                            onChange={(e) =>
                              setExpMapping((prev) =>
                                prev ? { ...prev, [field.key]: e.target.value } : prev
                              )
                            }
                            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          >
                            <option value="">— Not Mapped —</option>
                            {expParsed.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                          <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{field.hint}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6">
                    <h3 className="font-display text-sm font-semibold text-slate-950">
                      Spreadsheet Preview (First {Math.min(8, expParsed.rows.length)} Rows)
                    </h3>
                    <div className="mt-3 max-h-[340px] overflow-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-slate-600">
                          <tr>
                            {expParsed.headers.map((h) => (
                              <th key={h} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {expParsed.rows.slice(0, 8).map((row, idx) => (
                            <tr key={idx} className="transition-colors hover:bg-indigo-50/35">
                              {expParsed.headers.map((h) => (
                                <td
                                  key={h}
                                  className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap tabular-nums max-w-[200px] truncate"
                                >
                                  {row[h] instanceof Date
                                    ? row[h].toISOString().slice(0, 10)
                                    : String(row[h] ?? '')}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={expExcludeDups}
                        onChange={(e) => setExpExcludeDups(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                      />
                      <span>Exclude exact duplicate rows automatically (flagged in Data Quality Report)</span>
                    </label>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleConfirmMapping('expenses')}
                      className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Confirm Mapping & Process Expenses Data
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {existingExpensesReport && !isDemoMode && (
              <QualityReportCard report={existingExpensesReport} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
