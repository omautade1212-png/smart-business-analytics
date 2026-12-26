import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  ExpenseColumnMapping,
  ExpenseFieldKey,
  ParsedSheetData,
  SalesColumnMapping,
  SalesFieldKey,
} from '../types/analytics';

const SALES_HEADER_SYNONYMS: Record<SalesFieldKey, string[]> = {
  date: [
    'transaction date',
    'sale date',
    'sales date',
    'order date',
    'date',
    'invoice date',
    'bill date',
    'created at',
    'txn date',
    'timestamp',
  ],
  orderId: [
    'order id',
    'order_id',
    'orderid',
    'invoice id',
    'invoice no',
    'invoice number',
    'bill no',
    'receipt no',
    'transaction id',
    'txn id',
    'order no',
    'order number',
  ],
  product: [
    'product or service name',
    'product name',
    'service name',
    'product',
    'service',
    'item name',
    'item',
    'product/service',
    'sku name',
    'item description',
  ],
  category: [
    'category',
    'product category',
    'service category',
    'department',
    'group',
    'segment',
    'product type',
  ],
  quantity: ['quantity', 'qty', 'units', 'units sold', 'items sold', 'count', 'nos'],
  unitPrice: [
    'unit price',
    'selling price',
    'price',
    'rate',
    'price per unit',
    'item price',
    'unit rate',
    'mrp',
  ],
  salesAmount: [
    'sales amount',
    'total amount',
    'revenue',
    'sales',
    'amount',
    'total',
    'net sales',
    'gross sales',
    'sale amount',
    'line total',
    'total price',
    'subtotal',
  ],
  unitCost: [
    'unit cost',
    'cost price',
    'cost per unit',
    'cogs',
    'cost',
    'purchase price',
    'buying price',
    'unit_cost',
  ],
};

const EXPENSE_HEADER_SYNONYMS: Record<ExpenseFieldKey, string[]> = {
  date: [
    'expense date',
    'date',
    'transaction date',
    'payment date',
    'bill date',
    'paid date',
    'created at',
  ],
  category: [
    'expense category',
    'category',
    'expense type',
    'head',
    'account',
    'department',
    'type',
  ],
  description: [
    'expense description',
    'description',
    'particulars',
    'notes',
    'memo',
    'details',
    'vendor',
    'payee',
    'narration',
  ],
  amount: [
    'expense amount',
    'amount',
    'total amount',
    'total',
    'spent',
    'cost',
    'debit',
    'payment',
    'value',
  ],
};

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9\s/]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchBestHeader(headers: string[], synonyms: string[], alreadyUsed: Set<string>): string {
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeHeader(h),
  }));

  // Exact synonym match in priority order
  for (const synonym of synonyms) {
    const found = normalizedHeaders.find(
      (h) => !alreadyUsed.has(h.raw) && h.norm === synonym
    );
    if (found) return found.raw;
  }

  // Partial contains match
  for (const synonym of synonyms) {
    if (synonym.length < 4) continue;
    const found = normalizedHeaders.find(
      (h) => !alreadyUsed.has(h.raw) && (h.norm.includes(synonym) || synonym.includes(h.norm))
    );
    if (found && found.norm.length >= 3) return found.raw;
  }

  return '';
}

export function autoDetectSalesMapping(headers: string[]): SalesColumnMapping {
  const used = new Set<string>();
  const mapping: SalesColumnMapping = {
    date: '',
    orderId: '',
    product: '',
    category: '',
    quantity: '',
    unitPrice: '',
    salesAmount: '',
    unitCost: '',
  };

  const priorityOrder: SalesFieldKey[] = [
    'date',
    'salesAmount',
    'orderId',
    'product',
    'category',
    'quantity',
    'unitPrice',
    'unitCost',
  ];

  for (const field of priorityOrder) {
    const matched = matchBestHeader(headers, SALES_HEADER_SYNONYMS[field], used);
    if (matched) {
      mapping[field] = matched;
      used.add(matched);
    }
  }

  return mapping;
}

export function autoDetectExpenseMapping(headers: string[]): ExpenseColumnMapping {
  const used = new Set<string>();
  const mapping: ExpenseColumnMapping = {
    date: '',
    category: '',
    description: '',
    amount: '',
  };

  const priorityOrder: ExpenseFieldKey[] = ['date', 'amount', 'category', 'description'];

  for (const field of priorityOrder) {
    const matched = matchBestHeader(headers, EXPENSE_HEADER_SYNONYMS[field], used);
    if (matched) {
      mapping[field] = matched;
      used.add(matched);
    }
  }

  return mapping;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSheetData> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (extension === 'csv') {
    return new Promise((resolve, reject) => {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: (h) => h.trim(),
        complete: (results) => {
          const headers = (results.meta.fields ?? []).filter((h) => h.length > 0);
          const rows = results.data ?? [];
          if (headers.length === 0 || rows.length === 0) {
            reject(new Error('This CSV file appears to be empty or has no recognizable column headers.'));
            return;
          }
          resolve({
            fileName: file.name,
            fileSize: file.size,
            sheetNames: ['CSV Data'],
            selectedSheet: 'CSV Data',
            headers,
            rows,
          });
        },
        error: (err) => {
          reject(new Error(`Unable to read CSV file: ${err.message}`));
        },
      });
    });
  }

  if (extension === 'xlsx' || extension === 'xls') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    if (!workbook.SheetNames.length) {
      throw new Error('This Excel workbook contains no sheets.');
    }

    const allSheets: Record<string, { headers: string[]; rows: Record<string, unknown>[] }> = {};
    const validSheetNames: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      if (!matrix.length) continue;

      // Find first non-empty row as header
      let headerRowIndex = 0;
      while (
        headerRowIndex < matrix.length &&
        matrix[headerRowIndex].every((cell) => String(cell ?? '').trim() === '')
      ) {
        headerRowIndex++;
      }

      if (headerRowIndex >= matrix.length) continue;

      const rawHeaders = matrix[headerRowIndex].map((cell, idx) => {
        const text = String(cell ?? '').trim();
        return text || `Column_${idx + 1}`;
      });

      const rows: Record<string, unknown>[] = [];
      for (let i = headerRowIndex + 1; i < matrix.length; i++) {
        const rowArr = matrix[i];
        if (!rowArr || rowArr.every((cell) => String(cell ?? '').trim() === '')) {
          continue;
        }
        const obj: Record<string, unknown> = {};
        rawHeaders.forEach((h, idx) => {
          obj[h] = rowArr[idx] ?? '';
        });
        rows.push(obj);
      }

      if (rows.length > 0) {
        validSheetNames.push(sheetName);
        allSheets[sheetName] = { headers: rawHeaders, rows };
      }
    }

    if (validSheetNames.length === 0) {
      throw new Error('All sheets in this Excel file appear to be empty.');
    }

    const firstSheet = validSheetNames[0];
    return {
      fileName: file.name,
      fileSize: file.size,
      sheetNames: validSheetNames,
      selectedSheet: firstSheet,
      headers: allSheets[firstSheet].headers,
      rows: allSheets[firstSheet].rows,
      allSheets,
    };
  }

  throw new Error('Unsupported file format. Please upload a .csv or .xlsx spreadsheet.');
}

export function switchParsedSheet(parsed: ParsedSheetData, sheetName: string): ParsedSheetData {
  if (!parsed.allSheets || !parsed.allSheets[sheetName]) {
    return parsed;
  }
  return {
    ...parsed,
    selectedSheet: sheetName,
    headers: parsed.allSheets[sheetName].headers,
    rows: parsed.allSheets[sheetName].rows,
  };
}

export function generateSalesTemplateCsv(): string {
  return [
    'Transaction Date,Order ID,Product or Service Name,Category,Quantity,Unit Price,Sales Amount,Unit Cost',
    '2026-10-01,ORD-1001,Artisan Coffee Blend 500g,Beverages,2,650,1300,320',
    '2026-10-01,ORD-1002,Ceramic Pour-Over Dripper,Kitchenware,1,1450,1450,740',
    '2026-10-02,ORD-1003,Matcha Ceremonial Tin,Beverages,3,890,2670,450',
    '2026-10-03,ORD-1004,Stainless Thermal Flask,Accessories,1,1200,1200,580',
    '2026-10-04,ORD-1005,Cold Brew Bottle Pack,Beverages,4,320,1280,150',
  ].join('\n');
}

export function generateExpensesTemplateCsv(): string {
  return [
    'Expense Date,Expense Category,Expense Description,Expense Amount',
    '2026-10-01,Store Rent,Monthly retail shop lease,28000',
    '2026-10-03,Utilities,Electricity and broadband bill,4200',
    '2026-10-05,Marketing,Instagram local promotion campaign,6500',
    '2026-10-10,Packaging & Supplies,Eco kraft bags and shipping boxes,3400',
    '2026-10-15,Staff Wages,Part-time counter assistant wages,18000',
  ].join('\n');
}

export function downloadCsvTemplate(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
