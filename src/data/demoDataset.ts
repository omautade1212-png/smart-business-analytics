import {
  DataQualityReport,
  NormalizedExpenseRecord,
  NormalizedSaleRecord,
} from '../types/analytics';

interface DemoSeedProduct {
  name: string;
  category: string;
  unitPrice: number;
  unitCost: number;
  earlyWeight: number;
  recentWeight: number;
}

const DEMO_PRODUCTS: DemoSeedProduct[] = [
  {
    name: 'Artisan Espresso Roast 500g',
    category: 'Coffee & Tea',
    unitPrice: 680,
    unitCost: 310,
    earlyWeight: 3,
    recentWeight: 5,
  },
  {
    name: 'Ceramic Pour-Over Set',
    category: 'Brewing Gear',
    unitPrice: 1850,
    unitCost: 920,
    earlyWeight: 2,
    recentWeight: 3,
  },
  {
    name: 'Single-Origin Matcha Tin',
    category: 'Coffee & Tea',
    unitPrice: 950,
    unitCost: 440,
    earlyWeight: 2,
    recentWeight: 4,
  },
  {
    name: 'Insulated Travel Tumbler',
    category: 'Accessories',
    unitPrice: 1150,
    unitCost: 520,
    earlyWeight: 3,
    recentWeight: 1, // Intentionally declining in recent 30 days
  },
  {
    name: 'French Press Carafe 800ml',
    category: 'Brewing Gear',
    unitPrice: 1450,
    unitCost: 710,
    earlyWeight: 2,
    recentWeight: 1, // Intentionally declining in recent 30 days
  },
  {
    name: 'Cold Brew Concentrate Pack',
    category: 'Ready to Drink',
    unitPrice: 420,
    unitCost: 185,
    earlyWeight: 3,
    recentWeight: 5,
  },
];

function formatDateOffset(baseDateIso: string, offsetDays: number): string {
  const [y, m, d] = baseDateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export function buildDemoDataset(): {
  sales: NormalizedSaleRecord[];
  expenses: NormalizedExpenseRecord[];
  salesReport: DataQualityReport;
  expensesReport: DataQualityReport;
} {
  const endDate = '2026-11-25';
  const totalDays = 90;
  const sales: NormalizedSaleRecord[] = [];
  const expenses: NormalizedExpenseRecord[] = [];

  let orderCounter = 2401;
  let saleRow = 2;

  for (let dayIdx = totalDays - 1; dayIdx >= 0; dayIdx--) {
    const date = formatDateOffset(endDate, -dayIdx);
    const isRecent30 = dayIdx < 30;
    const isWeekend = (dayIdx % 7 === 1) || (dayIdx % 7 === 2);

    // Deterministic pseudo-variation per day
    const dailyOrders = isRecent30 ? (isWeekend ? 4 : 3) : isWeekend ? 3 : 2;

    for (let o = 0; o < dailyOrders; o++) {
      const orderId = `ORD-${orderCounter++}`;
      let productIndex = (dayIdx * 3 + o * 5) % DEMO_PRODUCTS.length;
      // Shift demand away from hardware accessories in the latest 30 days so declining products surface clearly
      if (isRecent30 && (productIndex === 3 || productIndex === 4) && (dayIdx + o) % 2 === 0) {
        productIndex = productIndex === 3 ? 0 : 2;
      }
      const prod = DEMO_PRODUCTS[productIndex];

      // Bias quantity cleanly based on recent vs early product momentum
      const weight = isRecent30 ? prod.recentWeight : prod.earlyWeight;
      const qty =
        isRecent30 && (productIndex === 3 || productIndex === 4)
          ? 1
          : Math.max(1, ((dayIdx + o + weight) % 3) + (weight >= 4 ? 1 : 0));
      const salesAmount = qty * prod.unitPrice;
      const totalCost = qty * prod.unitCost;

      sales.push({
        rowNumber: saleRow++,
        date,
        orderId,
        product: prod.name,
        category: prod.category,
        quantity: qty,
        unitPrice: prod.unitPrice,
        salesAmount,
        unitCost: prod.unitCost,
        totalCost,
        isRefund: false,
        isDuplicate: false,
      });
    }

    // Add one clean refund record on day 12 for realistic validation demonstration
    if (dayIdx === 12) {
      sales.push({
        rowNumber: saleRow++,
        date,
        orderId: 'ORD-REF-104',
        product: 'Insulated Travel Tumbler',
        category: 'Accessories',
        quantity: -1,
        unitPrice: 1150,
        salesAmount: -1150,
        unitCost: 520,
        totalCost: 520,
        isRefund: true,
        isDuplicate: false,
      });
    }
  }

  // Monthly + weekly operating expenses over the 90-day period
  let expRow = 2;
  const monthAnchors = [
    { offset: -85, monthLabel: 'Sep' },
    { offset: -55, monthLabel: 'Oct' },
    { offset: -25, monthLabel: 'Nov' },
  ];

  monthAnchors.forEach((m, idx) => {
    expenses.push(
      {
        rowNumber: expRow++,
        date: formatDateOffset(endDate, m.offset),
        category: 'Store Rent',
        description: `${m.monthLabel} retail shop lease`,
        amount: 32000,
        isDuplicate: false,
      },
      {
        rowNumber: expRow++,
        date: formatDateOffset(endDate, m.offset + 2),
        category: 'Staff Wages',
        description: `${m.monthLabel} store & barista payroll`,
        amount: idx === 2 ? 44000 : 40000,
        isDuplicate: false,
      },
      {
        rowNumber: expRow++,
        date: formatDateOffset(endDate, m.offset + 5),
        category: 'Utilities & Internet',
        description: `${m.monthLabel} electricity, water, fiber`,
        amount: 5800 + idx * 450,
        isDuplicate: false,
      },
      {
        rowNumber: expRow++,
        date: formatDateOffset(endDate, m.offset + 8),
        category: 'Marketing & Ads',
        description: `${m.monthLabel} local search & social campaigns`,
        amount: idx === 2 ? 18500 : 11000,
        isDuplicate: false,
      },
      {
        rowNumber: expRow++,
        date: formatDateOffset(endDate, m.offset + 14),
        category: 'Packaging & Shipping',
        description: `${m.monthLabel} kraft boxes and courier dispatch`,
        amount: 7200 + idx * 1400,
        isDuplicate: false,
      }
    );
  });

  const sortedSaleDates = sales.map((s) => s.date).sort();
  const sortedExpDates = expenses.map((e) => e.date).sort();

  const salesReport: DataQualityReport = {
    datasetType: 'sales',
    fileName: 'demo_roastery_sales_90d.csv',
    totalRowsRead: sales.length,
    validRowsCount: sales.length,
    excludedRowsCount: 0,
    duplicateRowsCount: 0,
    refundOrNegativeCount: 1,
    detectedCurrencySymbols: ['₹'],
    missingColumns: [],
    issues: [
      {
        rowNumber: sales.find((s) => s.isRefund)?.rowNumber ?? 2,
        severity: 'warning',
        code: 'negative_or_refund',
        message: 'Negative sales amount (-1150) recorded as a customer return/refund.',
      },
    ],
    dateRange: {
      min: sortedSaleDates[0],
      max: sortedSaleDates[sortedSaleDates.length - 1],
    },
  };

  const expensesReport: DataQualityReport = {
    datasetType: 'expenses',
    fileName: 'demo_roastery_expenses_90d.csv',
    totalRowsRead: expenses.length,
    validRowsCount: expenses.length,
    excludedRowsCount: 0,
    duplicateRowsCount: 0,
    refundOrNegativeCount: 0,
    detectedCurrencySymbols: ['₹'],
    missingColumns: [],
    issues: [],
    dateRange: {
      min: sortedExpDates[0],
      max: sortedExpDates[sortedExpDates.length - 1],
    },
  };

  return {
    sales,
    expenses,
    salesReport,
    expensesReport,
  };
}
