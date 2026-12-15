import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppLanguage,
  AuditLogEntry,
  FraudCheckRecord,
  LoanApplication,
  LoanType,
  PersonaType,
  ProductItem,
  SavingsGoal,
  TransactionRecord,
  UserProfile,
} from '../src/types';

export interface DemoAccountRecord {
  uid: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  profile: UserProfile;
  transactions: TransactionRecord[];
  products: ProductItem[];
  goals: SavingsGoal[];
  loans: LoanApplication[];
  fraudChecks: FraudCheckRecord[];
  auditLogs: AuditLogEntry[];
}

interface StorePayload {
  accounts: Record<string, DemoAccountRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), '.saarthi-data');
const STORE_FILE = path.join(DATA_DIR, 'demo-accounts.json');
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function ensureStoreFile(): StorePayload {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StorePayload = { accounts: {} };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StorePayload;
    return parsed && typeof parsed.accounts === 'object' ? parsed : { accounts: {} };
  } catch {
    return { accounts: {} };
  }
}

function saveStore(store: StorePayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function createSessionToken(uid: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid,
      email,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(authHeader: string | undefined): { uid: string; email: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      email?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.email || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

export function registerOrLoginDemoAccount(input: {
  mode: 'register' | 'login';
  email: string;
  password: string;
  persona: PersonaType;
  language: AppLanguage;
  businessName: string;
  city: string;
  consentPaymentData: boolean;
  consentPosInventory: boolean;
  consentLoanEvaluation: boolean;
  consentVoiceAndDocs: boolean;
}): { token: string; account: DemoAccountRecord } {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new Error('Please enter a valid email address format (e.g., demo@paytm-test.in).');
  }
  if (input.password.length < 4 || input.password.length > 128) {
    throw new Error('Password must be between 4 and 128 characters.');
  }

  const store = ensureStoreFile();
  const existing = Object.values(store.accounts).find((acc) => acc.email === email);

  if (input.mode === 'login') {
    if (!existing) {
      throw new Error('No account found for this email. Switch to "Create Account" to register this test email.');
    }
    if (!verifyPassword(input.password, existing.passwordSalt, existing.passwordHash)) {
      throw new Error('Incorrect password for this email account.');
    }
    existing.profile = {
      ...existing.profile,
      persona: input.persona,
      language: input.language,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    return { token: createSessionToken(existing.uid, existing.email), account: existing };
  }

  // Register mode: if email already exists, verify password and sign in cleanly rather than overwriting
  if (existing) {
    if (!verifyPassword(input.password, existing.passwordSalt, existing.passwordHash)) {
      throw new Error('This email is already registered with a different password. Use "Sign In" or another email.');
    }
    return { token: createSessionToken(existing.uid, existing.email), account: existing };
  }

  const uid = 'demo_' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 16);
  const salt = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const displayName = email.split('@')[0].slice(0, 40) || 'Demo User';

  const account: DemoAccountRecord = {
    uid,
    email,
    passwordSalt: salt,
    passwordHash: hashPassword(input.password, salt),
    profile: {
      uid,
      displayName,
      email,
      businessName: input.businessName.trim().slice(0, 120) || 'Paytm Saarthi Demo Account',
      city: input.city.trim().slice(0, 80) || 'Jaipur',
      persona: input.persona,
      language: input.language,
      consentPaymentData: input.consentPaymentData,
      consentPosInventory: input.consentPosInventory,
      consentLoanEvaluation: input.consentLoanEvaluation,
      consentVoiceAndDocs: input.consentVoiceAndDocs,
      demoSeeded: false,
      createdAt: now,
      updatedAt: now,
    },
    transactions: [],
    products: [],
    goals: [],
    loans: [],
    fraudChecks: [],
    auditLogs: [
      {
        id: `audit_${Date.now()}`,
        ownerId: uid,
        action: 'Test Account Registered & DPDP Consent Recorded',
        purpose: 'Onboarding & Identity',
        details: `Registered ${email} for persona ${input.persona} (hashed password stored safely on server)`,
        createdAt: now,
      },
    ],
  };

  store.accounts[uid] = account;
  saveStore(store);
  return { token: createSessionToken(uid, email), account };
}

export function getAccountWorkspace(uid: string): Omit<DemoAccountRecord, 'passwordSalt' | 'passwordHash'> | null {
  const store = ensureStoreFile();
  const acc = store.accounts[uid];
  if (!acc) return null;
  return {
    uid: acc.uid,
    email: acc.email,
    profile: acc.profile,
    transactions: acc.transactions,
    products: acc.products,
    goals: acc.goals,
    loans: acc.loans,
    fraudChecks: acc.fraudChecks,
    auditLogs: acc.auditLogs,
  };
}

export function mutateAccountWorkspace(
  uid: string,
  mutator: (acc: DemoAccountRecord) => void,
): Omit<DemoAccountRecord, 'passwordSalt' | 'passwordHash'> {
  const store = ensureStoreFile();
  const acc = store.accounts[uid];
  if (!acc) {
    throw new Error('Account session not found.');
  }
  mutator(acc);
  saveStore(store);
  return {
    uid: acc.uid,
    email: acc.email,
    profile: acc.profile,
    transactions: acc.transactions,
    products: acc.products,
    goals: acc.goals,
    loans: acc.loans,
    fraudChecks: acc.fraudChecks,
    auditLogs: acc.auditLogs,
  };
}

export function seedDemoAccountData(acc: DemoAccountRecord): void {
  if (acc.profile.demoSeeded) return;
  const now = new Date().toISOString();
  const uid = acc.uid;

  acc.transactions.push(
    {
      id: `seedtx_${Date.now()}_1`,
      ownerId: uid,
      persona: 'small_merchant',
      type: 'sale',
      amount: 6420,
      category: 'Daily Groceries & FMCG',
      outlet: 'Main Kirana Counter',
      paymentMode: 'Paytm Soundbox',
      note: 'Evening rush UPI & QR settlements',
      dayLabel: 'Today',
      hourBucket: 19,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_2`,
      ownerId: uid,
      persona: 'small_merchant',
      type: 'sale',
      amount: 5180,
      category: 'Daily Groceries & FMCG',
      outlet: 'Main Kirana Counter',
      paymentMode: 'UPI',
      note: 'Morning dairy & staples batch',
      dayLabel: 'Yesterday',
      hourBucket: 10,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_3`,
      ownerId: uid,
      persona: 'small_merchant',
      type: 'expense',
      amount: 2150,
      category: 'Wholesale Stock Purchase',
      outlet: 'Main Kirana Counter',
      paymentMode: 'NetBanking',
      note: 'Distributor restock invoice #408',
      dayLabel: 'Yesterday',
      hourBucket: 14,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_4`,
      ownerId: uid,
      persona: 'large_business',
      type: 'sale',
      amount: 42800,
      category: 'Retail Chain POS',
      outlet: 'South Delhi Flagship',
      paymentMode: 'Paytm Soundbox',
      note: 'Consolidated branch settlement',
      dayLabel: 'Today',
      hourBucket: 18,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_5`,
      ownerId: uid,
      persona: 'large_business',
      type: 'sale',
      amount: 31500,
      category: 'Retail Chain POS',
      outlet: 'Noida Sec-18 Outlet',
      paymentMode: 'QR',
      note: 'Branch afternoon & evening batch',
      dayLabel: 'Today',
      hourBucket: 20,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_6`,
      ownerId: uid,
      persona: 'large_business',
      type: 'expense',
      amount: 18900,
      category: 'Inventory COGS & Staff',
      outlet: 'South Delhi Flagship',
      paymentMode: 'NetBanking',
      note: 'Weekly supplier & shift payroll',
      dayLabel: 'Yesterday',
      hourBucket: 12,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_7`,
      ownerId: uid,
      persona: 'consumer',
      type: 'expense',
      amount: 3450,
      category: 'Household Groceries',
      outlet: 'Local Mart',
      paymentMode: 'UPI',
      note: 'Weekly family rations & vegetables',
      dayLabel: 'Today',
      hourBucket: 17,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_8`,
      ownerId: uid,
      persona: 'student',
      type: 'expense',
      amount: 1280,
      category: 'Hostel & Mess',
      outlet: 'Campus Canteen',
      paymentMode: 'QR',
      note: 'Monthly mess pass & study snacks',
      dayLabel: 'Today',
      hourBucket: 13,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_9`,
      ownerId: uid,
      persona: 'student',
      type: 'expense',
      amount: 940,
      category: 'Books & Stationery',
      outlet: 'Campus Bookshop',
      paymentMode: 'UPI',
      note: 'Semester textbooks and lab prints',
      dayLabel: 'Yesterday',
      hourBucket: 16,
      createdAt: now,
    },
    {
      id: `seedtx_${Date.now()}_10`,
      ownerId: uid,
      persona: 'student',
      type: 'sale',
      amount: 8000,
      category: 'Monthly Allowance',
      outlet: 'Family UPI Transfer',
      paymentMode: 'UPI',
      note: 'Monthly hostel & study allowance',
      dayLabel: 'This Week',
      hourBucket: 10,
      createdAt: now,
    },
  );

  acc.products.push(
    {
      id: `seedprod_${Date.now()}_1`,
      ownerId: uid,
      name: 'Fortune Mustard Oil 1L',
      category: 'Cooking Essentials',
      unitPrice: 155,
      unitsSoldWeek: 64,
      stockLeft: 9,
      velocity: 'best_seller',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `seedprod_${Date.now()}_2`,
      ownerId: uid,
      name: 'Amul Taaza Milk 500ml',
      category: 'Dairy',
      unitPrice: 27,
      unitsSoldWeek: 210,
      stockLeft: 32,
      velocity: 'best_seller',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `seedprod_${Date.now()}_3`,
      ownerId: uid,
      name: 'Organic Quinoa Pack 500g',
      category: 'Specialty Grains',
      unitPrice: 280,
      unitsSoldWeek: 3,
      stockLeft: 26,
      velocity: 'slow_moving',
      createdAt: now,
      updatedAt: now,
    },
  );

  acc.goals.push(
    {
      id: `seedgoal_${Date.now()}_1`,
      ownerId: uid,
      persona: 'consumer',
      title: 'Family Emergency Buffer (3 Months)',
      category: 'Emergency Fund',
      targetAmount: 60000,
      savedAmount: 24500,
      monthlyLimit: 18000,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `seedgoal_${Date.now()}_2`,
      ownerId: uid,
      persona: 'student',
      title: 'Semester Exam & Laptop Fund',
      category: 'Education Savings',
      targetAmount: 35000,
      savedAmount: 14200,
      monthlyLimit: 6500,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `seedgoal_${Date.now()}_3`,
      ownerId: uid,
      persona: 'student',
      title: 'Emergency Hostel Buffer',
      category: 'Student Fund',
      targetAmount: 10000,
      savedAmount: 4200,
      monthlyLimit: 3000,
      createdAt: now,
      updatedAt: now,
    },
  );

  acc.profile.demoSeeded = true;
  acc.profile.updatedAt = now;
  acc.auditLogs.unshift({
    id: `audit_${Date.now()}`,
    ownerId: uid,
    action: 'Sample Ledger Loaded',
    purpose: 'Pilot Evaluation',
    details: 'Loaded synthetic merchant, BI, consumer, and student records',
    createdAt: now,
  });
}

export function createLoanRecord(
  uid: string,
  input: {
    loanType: LoanType;
    lenderName: string;
    lenderRegId: string;
    requestedAmount: number;
    tenureMonths: number;
    aprPercent: number;
    estimatedEmi: number;
    processingFee: number;
    purpose: string;
    coolingOffDays: number;
  },
): LoanApplication {
  const now = new Date().toISOString();
  return {
    id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ownerId: uid,
    loanType: input.loanType,
    lenderName: input.lenderName.slice(0, 100),
    lenderRegId: input.lenderRegId.slice(0, 60),
    requestedAmount: Math.max(1000, Math.round(input.requestedAmount)),
    tenureMonths: Math.max(3, Math.round(input.tenureMonths)),
    aprPercent: Number(input.aprPercent),
    estimatedEmi: Math.max(1, Math.round(input.estimatedEmi)),
    processingFee: Math.max(0, Math.round(input.processingFee)),
    purpose: input.purpose.slice(0, 160),
    status: 'submitted',
    kfsAccepted: false,
    coolingOffDays: Math.max(1, Math.round(input.coolingOffDays)),
    createdAt: now,
    updatedAt: now,
  };
}
