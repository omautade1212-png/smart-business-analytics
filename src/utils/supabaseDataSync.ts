import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import {
  ComputedAnalytics,
  CurrencyCode,
  DataQualityReport,
  DateRangePreset,
  HistoricalReportRecord,
  NormalizedExpenseRecord,
  NormalizedSaleRecord,
} from '../types/analytics';
import type { PersistedWorkspace } from './storage';

interface BusinessReportRow {
  id: string;
  user_id: string;
  name: string;
  is_demo: boolean;
  currency: CurrencyCode;
  date_preset: DateRangePreset;
  custom_start: string | null;
  custom_end: string | null;
  sales_file_name: string | null;
  expenses_file_name: string | null;
  sales_valid_rows: number;
  expenses_valid_rows: number;
  sales_report_summary: DataQualityReport | null;
  expenses_report_summary: DataQualityReport | null;
  analytics: ComputedAnalytics;
  created_at: string;
  updated_at: string;
}

interface UserWorkspaceRow {
  user_id: string;
  currency: CurrencyCode;
  date_preset: DateRangePreset;
  custom_start: string | null;
  custom_end: string | null;
  sales: NormalizedSaleRecord[];
  expenses: NormalizedExpenseRecord[];
  sales_report: DataQualityReport | null;
  expenses_report: DataQualityReport | null;
  active_history_report_id: string | null;
  updated_at: string;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const message = (error.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    message.includes('could not find the table') ||
    message.includes('does not exist')
  );
}

/**
 * Always derives ownership from the active authenticated Supabase session
 * rather than trusting an arbitrary user_id supplied by UI code.
 */
async function getVerifiedSessionUser(expectedUserId?: string): Promise<User | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user?.id) return null;
    if (expectedUserId && data.user.id !== expectedUserId) return null;
    return data.user;
  } catch {
    return null;
  }
}

function getUserFullName(user: User): string {
  return typeof user.user_metadata?.full_name === 'string'
    ? user.user_metadata.full_name.trim()
    : typeof user.user_metadata?.name === 'string'
      ? user.user_metadata.name.trim()
      : '';
}

/**
 * Saves/updates the authenticated user's profile in `public.profiles` and records
 * sign-up / sign-in activity in `public.login_events` when those tables exist.
 */
export async function syncUserProfileAndEvent(
  user: User,
  eventType: 'sign_up' | 'sign_in' | 'session_resume'
): Promise<{ synced: boolean; missingTable?: boolean }> {
  if (!supabase || !user?.id) {
    return { synced: false };
  }

  const verifiedUser = await getVerifiedSessionUser(user.id);
  if (!verifiedUser) {
    return { synced: false };
  }

  const nowIso = new Date().toISOString();
  const fullName = getUserFullName(verifiedUser);
  const email = verifiedUser.email ?? '';

  try {
    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        id: verifiedUser.id,
        email,
        full_name: fullName,
        last_sign_in_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );

    if (profileError) {
      if (isMissingTableError(profileError)) {
        return { synced: false, missingTable: true };
      }
      return { synced: false };
    }

    if (eventType === 'sign_up' || eventType === 'sign_in') {
      const { error: eventError } = await supabase.from('login_events').insert({
        user_id: verifiedUser.id,
        email,
        full_name: fullName,
        event_type: eventType,
        created_at: nowIso,
      });

      if (eventError && isMissingTableError(eventError)) {
        return { synced: true, missingTable: true };
      }
    }

    return { synced: true };
  } catch {
    return { synced: false };
  }
}

function rowToReport(row: BusinessReportRow): HistoricalReportRecord {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isDemo: Boolean(row.is_demo),
    currency: row.currency,
    datePreset: row.date_preset,
    customStart: row.custom_start ?? undefined,
    customEnd: row.custom_end ?? undefined,
    salesFileName: row.sales_file_name,
    expensesFileName: row.expenses_file_name,
    salesValidRows: row.sales_valid_rows ?? 0,
    expensesValidRows: row.expenses_valid_rows ?? 0,
    salesReportSummary: row.sales_report_summary,
    expensesReportSummary: row.expenses_report_summary,
    analytics: row.analytics,
    insights: [],
    insightsModel: null,
    insightsLatencyMs: null,
    insightsGeneratedAt: null,
  };
}

function reportToRow(userId: string, record: HistoricalReportRecord): BusinessReportRow {
  return {
    id: record.id,
    user_id: userId,
    name: record.name,
    is_demo: Boolean(record.isDemo),
    currency: record.currency,
    date_preset: record.datePreset,
    custom_start: record.customStart ?? null,
    custom_end: record.customEnd ?? null,
    sales_file_name: record.salesFileName,
    expenses_file_name: record.expensesFileName,
    sales_valid_rows: record.salesValidRows,
    expenses_valid_rows: record.expensesValidRows,
    sales_report_summary: record.salesReportSummary,
    expenses_report_summary: record.expensesReportSummary,
    analytics: record.analytics,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

export async function loadCloudHistoryReports(
  expectedUserId?: string
): Promise<HistoricalReportRecord[] | null> {
  if (!supabase) return null;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return null;

  try {
    const { data, error } = await supabase
      .from('business_reports')
      .select('*')
      .eq('user_id', verifiedUser.id)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) {
      return null;
    }

    return (data as BusinessReportRow[]).map(rowToReport);
  } catch {
    return null;
  }
}

export async function upsertCloudHistoryReport(
  record: HistoricalReportRecord,
  expectedUserId?: string
): Promise<boolean> {
  if (!supabase) return false;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return false;

  try {
    const { error } = await supabase
      .from('business_reports')
      .upsert(reportToRow(verifiedUser.id, record), { onConflict: 'user_id,id' });
    return !error;
  } catch {
    return false;
  }
}

export async function renameCloudHistoryReport(
  reportId: string,
  newName: string,
  expectedUserId?: string
): Promise<boolean> {
  if (!supabase || !newName.trim()) return false;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return false;

  try {
    const { error } = await supabase
      .from('business_reports')
      .update({
        name: newName.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', verifiedUser.id)
      .eq('id', reportId);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCloudHistoryReport(
  reportId: string,
  expectedUserId?: string
): Promise<boolean> {
  if (!supabase) return false;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return false;

  try {
    const { error } = await supabase
      .from('business_reports')
      .delete()
      .eq('user_id', verifiedUser.id)
      .eq('id', reportId);
    return !error;
  } catch {
    return false;
  }
}

export async function clearCloudHistoryReports(expectedUserId?: string): Promise<boolean> {
  if (!supabase) return false;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return false;

  try {
    const { error } = await supabase
      .from('business_reports')
      .delete()
      .eq('user_id', verifiedUser.id);
    return !error;
  } catch {
    return false;
  }
}

export async function loadCloudWorkspace(
  expectedUserId?: string
): Promise<PersistedWorkspace | null> {
  if (!supabase) return null;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return null;

  try {
    const { data, error } = await supabase
      .from('user_workspaces')
      .select('*')
      .eq('user_id', verifiedUser.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const row = data as UserWorkspaceRow;
    return {
      ownerUserId: verifiedUser.id,
      currency: row.currency ?? 'INR',
      datePreset: row.date_preset ?? '30d',
      customStart: row.custom_start ?? undefined,
      customEnd: row.custom_end ?? undefined,
      sales: Array.isArray(row.sales) ? row.sales : [],
      expenses: Array.isArray(row.expenses) ? row.expenses : [],
      salesReport: row.sales_report ?? null,
      expensesReport: row.expenses_report ?? null,
      activeHistoryReportId: row.active_history_report_id ?? null,
    };
  } catch {
    return null;
  }
}

export async function saveCloudWorkspace(
  workspace: PersistedWorkspace,
  expectedUserId?: string
): Promise<boolean> {
  if (!supabase) return false;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return false;

  try {
    const { error } = await supabase.from('user_workspaces').upsert(
      {
        user_id: verifiedUser.id,
        currency: workspace.currency,
        date_preset: workspace.datePreset,
        custom_start: workspace.customStart ?? null,
        custom_end: workspace.customEnd ?? null,
        sales: workspace.sales,
        expenses: workspace.expenses,
        sales_report: workspace.salesReport,
        expenses_report: workspace.expensesReport,
        active_history_report_id: workspace.activeHistoryReportId ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function clearCloudWorkspace(expectedUserId?: string): Promise<boolean> {
  if (!supabase) return false;
  const verifiedUser = await getVerifiedSessionUser(expectedUserId);
  if (!verifiedUser) return false;

  try {
    const { error } = await supabase
      .from('user_workspaces')
      .delete()
      .eq('user_id', verifiedUser.id);
    return !error;
  } catch {
    return false;
  }
}
