import {
  BusinessInsight,
  ComputedAnalytics,
  CurrencyCode,
  DataQualityReport,
  DateRangePreset,
  HistoricalReportRecord,
} from '../types/analytics';

// Legacy global database name (preserved untouched — never read or exposed to any user)
export const LEGACY_HISTORY_DB_NAME = 'sbap_business_history_db';

// Per-user isolated IndexedDB database prefix
const USER_DB_PREFIX = 'sbap_business_history_v2_';
const DB_VERSION = 1;
const STORE_NAME = 'reports';

interface OwnedHistoricalReportRecord extends HistoricalReportRecord {
  ownerUserId?: string;
}

export class HistoryStorageError extends Error {
  code: 'UNAVAILABLE' | 'QUOTA_EXCEEDED' | 'OPERATION_FAILED' | 'UNAUTHENTICATED';

  constructor(
    code: 'UNAVAILABLE' | 'QUOTA_EXCEEDED' | 'OPERATION_FAILED' | 'UNAUTHENTICATED',
    message: string
  ) {
    super(message);
    this.name = 'HistoryStorageError';
    this.code = code;
  }
}

function getUserDbName(userId: string): string {
  const cleaned = userId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!cleaned) {
    throw new HistoryStorageError(
      'UNAUTHENTICATED',
      'You must be signed in to access business analysis history.'
    );
  }
  return `${USER_DB_PREFIX}${cleaned}`;
}

function classifyIndexedDbError(err: unknown, fallbackAction: string): HistoryStorageError {
  if (err instanceof HistoryStorageError) return err;
  const domErr = err as { name?: string; message?: string } | undefined;
  const name = domErr?.name ?? '';
  const msg = domErr?.message ?? '';

  if (name === 'QuotaExceededError' || /quota|storage.*full|exceeded/i.test(msg)) {
    return new HistoryStorageError(
      'QUOTA_EXCEEDED',
      'Browser storage is full. Please delete older history reports or clear browser storage space to save new analyses.'
    );
  }

  if (
    name === 'SecurityError' ||
    name === 'InvalidStateError' ||
    /indexeddb.*not.*available|denied|private/i.test(msg)
  ) {
    return new HistoryStorageError(
      'UNAVAILABLE',
      'Browser IndexedDB storage is restricted or unavailable in this browsing session.'
    );
  }

  return new HistoryStorageError(
    'OPERATION_FAILED',
    `Unable to ${fallbackAction} in browser storage right now.`
  );
}

function openHistoryDb(userId: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
      reject(
        new HistoryStorageError(
          'UNAVAILABLE',
          'IndexedDB is not supported in this browser environment.'
        )
      );
      return;
    }

    let dbName: string;
    try {
      dbName = getUserDbName(userId);
    } catch (err) {
      reject(err);
      return;
    }

    try {
      const request = window.indexedDB.open(dbName, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('ownerUserId', 'ownerUserId', { unique: false });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(classifyIndexedDbError(request.error, 'open analysis history storage'));
      };

      request.onblocked = () => {
        reject(
          new HistoryStorageError(
            'OPERATION_FAILED',
            'Analysis history database is blocked by another open tab.'
          )
        );
      };
    } catch (err) {
      reject(classifyIndexedDbError(err, 'open analysis history storage'));
    }
  });
}

function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.(csv|xlsx|xls)$/i, '').trim();
}

export function generateReportId(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `REP-${stamp}-${rand}`;
}

export function buildDefaultReportName(
  salesFileName: string | null,
  expensesFileName: string | null
): string {
  if (salesFileName && expensesFileName) {
    return `${stripFileExtension(salesFileName)} & ${stripFileExtension(expensesFileName)}`;
  }
  if (salesFileName) {
    return `${stripFileExtension(salesFileName)} Analysis`;
  }
  if (expensesFileName) {
    return `${stripFileExtension(expensesFileName)} Expenses Analysis`;
  }
  return 'Business Analysis Report';
}

export function sanitizeQualityReportForHistory(
  report: DataQualityReport | null
): DataQualityReport | null {
  if (!report) return null;
  // Store quality counts & date range only—omit raw row previews to stay lean and avoid sensitive data
  return {
    datasetType: report.datasetType,
    fileName: report.fileName,
    totalRowsRead: report.totalRowsRead,
    validRowsCount: report.validRowsCount,
    excludedRowsCount: report.excludedRowsCount,
    duplicateRowsCount: report.duplicateRowsCount,
    refundOrNegativeCount: report.refundOrNegativeCount,
    detectedCurrencySymbols: [...report.detectedCurrencySymbols],
    missingColumns: [...report.missingColumns],
    issues: [],
    dateRange: report.dateRange ? { ...report.dateRange } : null,
  };
}

export function buildHistoricalReportRecord(params: {
  id: string;
  existing?: HistoricalReportRecord;
  isDemo?: boolean;
  currency: CurrencyCode;
  datePreset: DateRangePreset;
  customStart?: string;
  customEnd?: string;
  salesReport: DataQualityReport | null;
  expensesReport: DataQualityReport | null;
  analytics: ComputedAnalytics;
  insights?: BusinessInsight[];
  insightsModel?: string | null;
  insightsLatencyMs?: number | null;
  insightsGeneratedAt?: string | null;
}): HistoricalReportRecord {
  const nowIso = new Date().toISOString();
  const salesFileName = params.salesReport?.fileName ?? null;
  const expensesFileName = params.expensesReport?.fileName ?? null;

  const existingCustomName =
    params.existing &&
    params.existing.name !==
      buildDefaultReportName(params.existing.salesFileName, params.existing.expensesFileName)
      ? params.existing.name
      : null;

  return {
    id: params.id,
    name: existingCustomName ?? buildDefaultReportName(salesFileName, expensesFileName),
    createdAt: params.existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    isDemo: params.isDemo ?? params.existing?.isDemo ?? false,
    currency: params.currency,
    datePreset: params.datePreset,
    customStart: params.customStart,
    customEnd: params.customEnd,
    salesFileName,
    expensesFileName,
    salesValidRows: params.salesReport?.validRowsCount ?? 0,
    expensesValidRows: params.expensesReport?.validRowsCount ?? 0,
    salesReportSummary: sanitizeQualityReportForHistory(params.salesReport),
    expensesReportSummary: sanitizeQualityReportForHistory(params.expensesReport),
    analytics: JSON.parse(JSON.stringify(params.analytics)) as ComputedAnalytics,
    insights: params.insights
      ? (JSON.parse(JSON.stringify(params.insights)) as BusinessInsight[])
      : params.existing?.insights ?? [],
    insightsModel:
      params.insightsModel !== undefined
        ? params.insightsModel
        : params.existing?.insightsModel ?? null,
    insightsLatencyMs:
      params.insightsLatencyMs !== undefined
        ? params.insightsLatencyMs
        : params.existing?.insightsLatencyMs ?? null,
    insightsGeneratedAt:
      params.insightsGeneratedAt !== undefined
        ? params.insightsGeneratedAt
        : params.existing?.insightsGeneratedAt ?? null,
  };
}

export async function loadHistoryReports(userId: string): Promise<HistoricalReportRecord[]> {
  if (!userId?.trim()) return [];
  const db = await openHistoryDb(userId);
  try {
    return await new Promise<HistoricalReportRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const list = Array.isArray(req.result)
          ? (req.result as OwnedHistoricalReportRecord[])
          : [];
        const ownedOnly = list.filter(
          (item) => !item.ownerUserId || item.ownerUserId === userId
        );
        ownedOnly.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(ownedOnly);
      };

      req.onerror = () => {
        reject(classifyIndexedDbError(req.error, 'load saved reports'));
      };

      tx.onerror = () => {
        reject(classifyIndexedDbError(tx.error, 'load saved reports'));
      };
    });
  } finally {
    db.close();
  }
}

export async function saveHistoryReport(
  userId: string,
  record: HistoricalReportRecord
): Promise<void> {
  if (!userId?.trim()) return;
  const db = await openHistoryDb(userId);
  try {
    const ownedRecord: OwnedHistoricalReportRecord = {
      ...record,
      ownerUserId: userId,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(ownedRecord);

      req.onerror = () => {
        reject(classifyIndexedDbError(req.error, 'save this analysis report'));
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        reject(classifyIndexedDbError(tx.error, 'save this analysis report'));
      };
      tx.onabort = () => {
        reject(classifyIndexedDbError(tx.error, 'save this analysis report'));
      };
    });
  } finally {
    db.close();
  }
}

export async function getHistoryReportById(
  userId: string,
  id: string
): Promise<HistoricalReportRecord | null> {
  if (!userId?.trim()) return null;
  const db = await openHistoryDb(userId);
  try {
    return await new Promise<HistoricalReportRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        const result = (req.result as OwnedHistoricalReportRecord | undefined) ?? null;
        if (result && result.ownerUserId && result.ownerUserId !== userId) {
          resolve(null);
          return;
        }
        resolve(result);
      };
      req.onerror = () => {
        reject(classifyIndexedDbError(req.error, 'read saved report'));
      };
    });
  } finally {
    db.close();
  }
}

export async function renameHistoryReport(
  userId: string,
  id: string,
  newName: string
): Promise<HistoricalReportRecord | null> {
  if (!userId?.trim()) return null;
  const trimmed = newName.trim();
  if (!trimmed) return null;

  const existing = await getHistoryReportById(userId, id);
  if (!existing) return null;

  const updated: HistoricalReportRecord = {
    ...existing,
    name: trimmed,
    updatedAt: new Date().toISOString(),
  };
  await saveHistoryReport(userId, updated);
  return updated;
}

export async function deleteHistoryReport(userId: string, id: string): Promise<void> {
  if (!userId?.trim()) return;
  const db = await openHistoryDb(userId);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);

      req.onerror = () => {
        reject(classifyIndexedDbError(req.error, 'delete report'));
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        reject(classifyIndexedDbError(tx.error, 'delete report'));
      };
    });
  } finally {
    db.close();
  }
}

export async function clearAllHistoryReports(userId: string): Promise<void> {
  if (!userId?.trim()) return;
  const db = await openHistoryDb(userId);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();

      req.onerror = () => {
        reject(classifyIndexedDbError(req.error, 'clear analysis history'));
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        reject(classifyIndexedDbError(tx.error, 'clear analysis history'));
      };
    });
  } finally {
    db.close();
  }
}
