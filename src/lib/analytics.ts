import type {
  ProductItem,
  SavingsGoal,
  TransactionRecord,
  LoanApplication,
  VerifiedMetricsSummary,
  PersonaType,
} from '../types';

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function computeVerifiedMetrics(
  transactions: TransactionRecord[],
  products: ProductItem[],
  goals: SavingsGoal[],
  loans: LoanApplication[],
  persona: PersonaType,
): VerifiedMetricsSummary {
  const relevantTx = transactions.filter((t) =>
    persona === 'large_business'
      ? t.persona === 'large_business' || t.persona === 'small_merchant'
      : t.persona === persona,
  );

  let totalSales = 0;
  let totalExpenses = 0;
  let totalRefunds = 0;
  let todaySales = 0;
  let yesterdaySales = 0;

  const hourBuckets = new Map<number, number>();
  const categoryMap = new Map<string, { total: number; type: string }>();
  const outletMap = new Map<string, { sales: number; expenses: number; txCount: number }>();

  for (const tx of relevantTx) {
    if (tx.type === 'sale') {
      totalSales += tx.amount;
      if (tx.dayLabel === 'Today') todaySales += tx.amount;
      if (tx.dayLabel === 'Yesterday') yesterdaySales += tx.amount;
      hourBuckets.set(tx.hourBucket, (hourBuckets.get(tx.hourBucket) ?? 0) + tx.amount);
    } else if (tx.type === 'expense') {
      totalExpenses += tx.amount;
    } else if (tx.type === 'refund') {
      totalRefunds += tx.amount;
    }

    const catKey = `${tx.type}:${tx.category}`;
    const existingCat = categoryMap.get(catKey) ?? { total: 0, type: tx.type };
    existingCat.total += tx.amount;
    categoryMap.set(catKey, existingCat);

    const existingOutlet = outletMap.get(tx.outlet) ?? { sales: 0, expenses: 0, txCount: 0 };
    if (tx.type === 'sale') existingOutlet.sales += tx.amount;
    if (tx.type === 'expense') existingOutlet.expenses += tx.amount;
    existingOutlet.txCount += 1;
    outletMap.set(tx.outlet, existingOutlet);
  }

  let peakHour = 18;
  let peakVal = -1;
  for (const [hour, val] of hourBuckets.entries()) {
    if (val > peakVal) {
      peakVal = val;
      peakHour = hour;
    }
  }
  const formatHour = (h: number) => {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:00 ${suffix}`;
  };
  const peakHourRange =
    peakVal > 0 ? `${formatHour(peakHour)} – ${formatHour((peakHour + 2) % 24)}` : '6:00 PM – 8:00 PM';

  const salesDeltaPercent =
    yesterdaySales > 0 ? Math.round(((todaySales - yesterdaySales) / yesterdaySales) * 1000) / 10 : 0;

  const sortedCategories = Array.from(categoryMap.entries())
    .map(([key, val]) => ({
      category: key.split(':')[1] ?? key,
      total: val.total,
      type: val.type,
    }))
    .sort((a, b) => b.total - a.total);

  const isMerchantOrBusiness = persona === 'small_merchant' || persona === 'large_business';
  const sortedProducts = isMerchantOrBusiness ? [...products].sort((a, b) => b.unitsSoldWeek - a.unitsSoldWeek) : [];
  const topProduct = isMerchantOrBusiness
    ? sortedProducts[0]?.name ?? 'No POS item logged yet'
    : 'Not applicable';
  const slowMovingProducts = isMerchantOrBusiness
    ? products.filter((p) => p.velocity === 'slow_moving').map((p) => p.name)
    : [];
  const lowStockProducts = isMerchantOrBusiness
    ? products.filter((p) => p.stockLeft <= 12).map((p) => p.name)
    : [];
  const relevantGoals = goals.filter((g) => (persona === 'student' ? g.persona === 'student' : g.persona === 'consumer'));

  return {
    totalSales,
    totalExpenses,
    totalRefunds,
    netCashflow: totalSales - totalExpenses - totalRefunds,
    transactionCount: relevantTx.length,
    todaySales,
    yesterdaySales,
    salesDeltaPercent,
    peakHourRange,
    topCategory: sortedCategories[0]?.category ?? 'General',
    topProduct,
    slowMovingProducts,
    lowStockProducts,
    outletBreakdown: Array.from(outletMap.entries()).map(([outlet, data]) => ({
      outlet,
      ...data,
    })),
    categoryBreakdown: sortedCategories.slice(0, 6),
    goalsSummary: relevantGoals.map((g) => ({
      title: g.title,
      saved: g.savedAmount,
      target: g.targetAmount,
      monthlyLimit: g.monthlyLimit,
    })),
    activeLoanCount: loans.filter((l) => l.status !== 'withdrawn').length,
  };
}

export function calculateEmi(principal: number, annualRatePercent: number, tenureMonths: number): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const monthlyRate = annualRatePercent / 12 / 100;
  if (monthlyRate === 0) return Math.round(principal / tenureMonths);
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  return Math.round((principal * monthlyRate * factor) / (factor - 1));
}
