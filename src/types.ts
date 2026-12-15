export type PersonaType = 'small_merchant' | 'large_business' | 'consumer' | 'student';
export type AppLanguage = 'en' | 'hi';
export type ActiveView = 'website' | 'login' | 'app';
export type AppSection =
  | 'overview'
  | 'assistant'
  | 'products'
  | 'fraud'
  | 'bi'
  | 'loans'
  | 'consent';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  businessName: string;
  city: string;
  persona: PersonaType;
  language: AppLanguage;
  consentPaymentData: boolean;
  consentPosInventory: boolean;
  consentLoanEvaluation: boolean;
  consentVoiceAndDocs: boolean;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  persona: PersonaType;
  type: 'sale' | 'expense' | 'refund';
  amount: number;
  category: string;
  outlet: string;
  paymentMode: 'UPI' | 'Paytm Soundbox' | 'QR' | 'Card' | 'NetBanking' | 'Cash';
  note: string;
  dayLabel: string;
  hourBucket: number;
  createdAt?: unknown;
}

export interface ProductItem {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  unitPrice: number;
  unitsSoldWeek: number;
  stockLeft: number;
  velocity: 'best_seller' | 'steady' | 'slow_moving';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  persona: 'consumer' | 'student';
  title: string;
  category: string;
  targetAmount: number;
  savedAmount: number;
  monthlyLimit: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LoanType = 'personal' | 'health' | 'education' | 'business';

export interface LoanApplication {
  id: string;
  ownerId: string;
  loanType: LoanType;
  lenderName: string;
  lenderRegId: string;
  requestedAmount: number;
  tenureMonths: number;
  aprPercent: number;
  estimatedEmi: number;
  processingFee: number;
  purpose: string;
  status: 'submitted' | 'kyc_verified' | 'kfs_accepted' | 'disbursed' | 'withdrawn';
  kfsAccepted: boolean;
  coolingOffDays: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FraudCheckRecord {
  id: string;
  ownerId: string;
  inputText: string;
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  action: string;
  purpose: string;
  details: string;
  createdAt?: unknown;
}

export interface VerifiedMetricsSummary {
  totalSales: number;
  totalExpenses: number;
  totalRefunds: number;
  netCashflow: number;
  transactionCount: number;
  todaySales: number;
  yesterdaySales: number;
  salesDeltaPercent: number;
  peakHourRange: string;
  topCategory: string;
  topProduct: string;
  slowMovingProducts: string[];
  lowStockProducts: string[];
  outletBreakdown: Array<{ outlet: string; sales: number; expenses: number; txCount: number }>;
  categoryBreakdown: Array<{ category: string; total: number; type: string }>;
  goalsSummary: Array<{ title: string; saved: number; target: number; monthlyLimit: number }>;
  activeLoanCount: number;
}

export interface LoanOffer {
  id: string;
  lenderName: string;
  lenderRegId: string;
  loanType: LoanType;
  aprPercent: number;
  processingFee: number;
  minAmount: number;
  maxAmount: number;
  minTenure: number;
  maxTenure: number;
  coolingOffDays: number;
  estimatedEmi: number;
  totalInterest: number;
  totalRepayment: number;
  grievanceOfficer: string;
  kfsHighlights: string[];
}
