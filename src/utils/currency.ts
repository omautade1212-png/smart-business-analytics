import { CurrencyCode } from '../types/analytics';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
}

export const CURRENCY_OPTIONS: CurrencyConfig[] = [
  { code: 'INR', symbol: '₹', label: 'INR (₹) — Indian Rupee', locale: 'en-IN' },
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar', locale: 'en-US' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro', locale: 'en-IE' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound', locale: 'en-GB' },
  { code: 'AED', symbol: 'AED ', label: 'AED — UAE Dirham', locale: 'en-AE' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$) — Singapore Dollar', locale: 'en-SG' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$) — Australian Dollar', locale: 'en-AU' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$) — Canadian Dollar', locale: 'en-CA' },
];

export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCY_OPTIONS.find((c) => c.code === code) ?? CURRENCY_OPTIONS[0];
}

export function formatCurrency(value: number | null | undefined, code: CurrencyCode = 'INR', compact = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }

  const config = getCurrencyConfig(code);

  if (compact && Math.abs(value) >= 1000) {
    if (code === 'INR') {
      const abs = Math.abs(value);
      const sign = value < 0 ? '-' : '';
      if (abs >= 10000000) {
        return `${sign}${config.symbol}${(abs / 10000000).toFixed(2)} Cr`;
      }
      if (abs >= 100000) {
        return `${sign}${config.symbol}${(abs / 100000).toFixed(2)} L`;
      }
      if (abs >= 1000) {
        return `${sign}${config.symbol}${(abs / 1000).toFixed(1)}K`;
      }
    }
    return new Intl.NumberFormat(config.locale, {
      style: 'currency',
      currency: config.code,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  }

  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.code,
    maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 2,
  }).format(value);
}

export function formatNumber(value: number | null | undefined, code: CurrencyCode = 'INR'): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const config = getCurrencyConfig(code);
  return new Intl.NumberFormat(config.locale, {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
