import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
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
} from '../types';

function createDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function fetchOrCreateUserProfile(
  uid: string,
  defaults: {
    displayName: string;
    email: string;
    persona: PersonaType;
    language: AppLanguage;
    businessName: string;
    city: string;
  },
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const newProfile: UserProfile = {
      uid,
      displayName: defaults.displayName.slice(0, 100) || 'Paytm User',
      email: defaults.email.slice(0, 160),
      businessName: defaults.businessName.slice(0, 120),
      city: defaults.city.slice(0, 80),
      persona: defaults.persona,
      language: defaults.language,
      consentPaymentData: true,
      consentPosInventory: true,
      consentLoanEvaluation: true,
      consentVoiceAndDocs: true,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    await appendAuditLog(
      uid,
      'Account Created & DPDP Consent Recorded',
      'Onboarding & Identity',
      `Initial profile registered for persona ${defaults.persona}`,
    );
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'persona'
      | 'language'
      | 'businessName'
      | 'city'
      | 'displayName'
      | 'consentPaymentData'
      | 'consentPosInventory'
      | 'consentLoanEvaluation'
      | 'consentVoiceAndDocs'
    >
  >,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserWorkspaceData(uid: string): Promise<{
  transactions: TransactionRecord[];
  products: ProductItem[];
  goals: SavingsGoal[];
  loans: LoanApplication[];
  fraudChecks: FraudCheckRecord[];
  auditLogs: AuditLogEntry[];
}> {
  if (!auth.currentUser) {
    return { transactions: [], products: [], goals: [], loans: [], fraudChecks: [], auditLogs: [] };
  }

  const fetchCollection = async <T extends { id: string }>(colName: string, maxRows = 50): Promise<T[]> => {
    try {
      const q = query(collection(db, colName), where('ownerId', '==', uid), limit(maxRows));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id }) as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const [transactions, products, goals, loans, fraudChecks, auditLogs] = await Promise.all([
    fetchCollection<TransactionRecord>('transactions', 50),
    fetchCollection<ProductItem>('products', 40),
    fetchCollection<SavingsGoal>('goals', 30),
    fetchCollection<LoanApplication>('loanApplications', 25),
    fetchCollection<FraudCheckRecord>('fraudChecks', 25),
    fetchCollection<AuditLogEntry>('auditLogs', 30),
  ]);

  return { transactions, products, goals, loans, fraudChecks, auditLogs };
}

export async function addTransactionRecord(
  uid: string,
  input: Omit<TransactionRecord, 'id' | 'ownerId' | 'createdAt'>,
): Promise<void> {
  const id = createDocId('tx');
  const path = `transactions/${id}`;
  try {
    await setDoc(doc(db, 'transactions', id), {
      ownerId: uid,
      persona: input.persona,
      type: input.type,
      amount: Math.max(1, Number(input.amount)),
      category: input.category.slice(0, 60),
      outlet: input.outlet.slice(0, 80),
      paymentMode: input.paymentMode,
      note: input.note.slice(0, 180),
      dayLabel: input.dayLabel.slice(0, 32),
      hourBucket: Math.min(23, Math.max(0, Math.round(input.hourBucket))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTransactionRecord(txId: string): Promise<void> {
  const path = `transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addProductRecord(
  uid: string,
  input: Omit<ProductItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const id = createDocId('prod');
  const path = `products/${id}`;
  try {
    await setDoc(doc(db, 'products', id), {
      ownerId: uid,
      name: input.name.slice(0, 80),
      category: input.category.slice(0, 50),
      unitPrice: Math.max(0, Number(input.unitPrice)),
      unitsSoldWeek: Math.max(0, Number(input.unitsSoldWeek)),
      stockLeft: Math.max(0, Number(input.stockLeft)),
      velocity: input.velocity,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function restockProductRecord(productId: string, newStock: number): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      stockLeft: Math.max(0, Math.round(newStock)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addGoalRecord(
  uid: string,
  input: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const id = createDocId('goal');
  const path = `goals/${id}`;
  try {
    await setDoc(doc(db, 'goals', id), {
      ownerId: uid,
      persona: input.persona,
      title: input.title.slice(0, 80),
      category: input.category.slice(0, 50),
      targetAmount: Math.max(100, Number(input.targetAmount)),
      savedAmount: Math.max(0, Number(input.savedAmount)),
      monthlyLimit: Math.max(0, Number(input.monthlyLimit)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function contributeToGoal(goalId: string, newSavedAmount: number): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'goals', goalId), {
      savedAmount: Math.max(0, Math.round(newSavedAmount)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitLoanApplication(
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
): Promise<void> {
  const id = createDocId('loan');
  const path = `loanApplications/${id}`;
  try {
    await setDoc(doc(db, 'loanApplications', id), {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      uid,
      'Loan Application Submitted',
      'Loan Centre (RBI LSP Flow)',
      `Applied for ₹${input.requestedAmount.toLocaleString('en-IN')} ${input.loanType} loan via ${input.lenderName}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function advanceLoanStatus(
  appId: string,
  nextStatus: 'kyc_verified' | 'kfs_accepted' | 'disbursed' | 'withdrawn',
  kfsAccepted?: boolean,
): Promise<void> {
  const path = `loanApplications/${appId}`;
  try {
    const payload: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (typeof kfsAccepted === 'boolean') {
      payload.kfsAccepted = kfsAccepted;
    }
    await updateDoc(doc(db, 'loanApplications', appId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveFraudCheck(
  uid: string,
  inputText: string,
  riskLevel: 'low' | 'medium' | 'high',
  summary: string,
): Promise<void> {
  const id = createDocId('fraud');
  const path = `fraudChecks/${id}`;
  try {
    await setDoc(doc(db, 'fraudChecks', id), {
      ownerId: uid,
      inputText: inputText.slice(0, 600),
      riskLevel,
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function appendAuditLog(
  uid: string,
  action: string,
  purpose: string,
  details: string,
): Promise<void> {
  const id = createDocId('audit');
  const path = `auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      ownerId: uid,
      action: action.slice(0, 80),
      purpose: purpose.slice(0, 120),
      details: details.slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Explicit user-triggered demo seeding (<= 10 docs, guarded by demoSeeded flag)
export async function seedSampleSaarthiData(uid: string): Promise<void> {
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists() && (userSnap.data() as UserProfile).demoSeeded) {
      return;
    }

    const batch = writeBatch(db);

    const sampleTx: Array<Omit<TransactionRecord, 'id' | 'ownerId' | 'createdAt'>> = [
      {
        persona: 'small_merchant',
        type: 'sale',
        amount: 6420,
        category: 'Daily Groceries & FMCG',
        outlet: 'Main Kirana Counter',
        paymentMode: 'Paytm Soundbox',
        note: 'Evening rush UPI & QR settlements',
        dayLabel: 'Today',
        hourBucket: 19,
      },
      {
        persona: 'small_merchant',
        type: 'sale',
        amount: 5180,
        category: 'Daily Groceries & FMCG',
        outlet: 'Main Kirana Counter',
        paymentMode: 'UPI',
        note: 'Morning dairy & staples batch',
        dayLabel: 'Yesterday',
        hourBucket: 10,
      },
      {
        persona: 'small_merchant',
        type: 'expense',
        amount: 2150,
        category: 'Wholesale Stock Purchase',
        outlet: 'Main Kirana Counter',
        paymentMode: 'NetBanking',
        note: 'Distributor restock invoice #408',
        dayLabel: 'Yesterday',
        hourBucket: 14,
      },
      {
        persona: 'large_business',
        type: 'sale',
        amount: 42800,
        category: 'Retail Chain POS',
        outlet: 'South Delhi Flagship',
        paymentMode: 'Paytm Soundbox',
        note: 'Consolidated branch settlement',
        dayLabel: 'Today',
        hourBucket: 18,
      },
      {
        persona: 'large_business',
        type: 'sale',
        amount: 31500,
        category: 'Retail Chain POS',
        outlet: 'Noida Sec-18 Outlet',
        paymentMode: 'QR',
        note: 'Branch afternoon & evening batch',
        dayLabel: 'Today',
        hourBucket: 20,
      },
      {
        persona: 'large_business',
        type: 'expense',
        amount: 18900,
        category: 'Inventory COGS & Staff',
        outlet: 'South Delhi Flagship',
        paymentMode: 'NetBanking',
        note: 'Weekly supplier & shift payroll',
        dayLabel: 'Yesterday',
        hourBucket: 12,
      },
      {
        persona: 'consumer',
        type: 'expense',
        amount: 3450,
        category: 'Household Groceries',
        outlet: 'Local Mart',
        paymentMode: 'UPI',
        note: 'Weekly family rations & vegetables',
        dayLabel: 'Today',
        hourBucket: 17,
      },
      {
        persona: 'student',
        type: 'expense',
        amount: 1280,
        category: 'Hostel & Mess',
        outlet: 'Campus Canteen',
        paymentMode: 'QR',
        note: 'Monthly mess pass & study snacks',
        dayLabel: 'Today',
        hourBucket: 13,
      },
      {
        persona: 'student',
        type: 'expense',
        amount: 940,
        category: 'Books & Stationery',
        outlet: 'Campus Bookshop',
        paymentMode: 'UPI',
        note: 'Semester textbooks and lab prints',
        dayLabel: 'Yesterday',
        hourBucket: 16,
      },
      {
        persona: 'student',
        type: 'sale',
        amount: 8000,
        category: 'Monthly Allowance',
        outlet: 'Family UPI Transfer',
        paymentMode: 'UPI',
        note: 'Monthly hostel & study allowance',
        dayLabel: 'This Week',
        hourBucket: 10,
      },
    ];

    for (const tx of sampleTx) {
      const id = createDocId('seedtx');
      batch.set(doc(db, 'transactions', id), {
        ...tx,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }

    const sampleProducts: Array<Omit<ProductItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
      {
        name: 'Fortune Mustard Oil 1L',
        category: 'Cooking Essentials',
        unitPrice: 155,
        unitsSoldWeek: 64,
        stockLeft: 9,
        velocity: 'best_seller',
      },
      {
        name: 'Amul Taaza Milk 500ml',
        category: 'Dairy',
        unitPrice: 27,
        unitsSoldWeek: 210,
        stockLeft: 32,
        velocity: 'best_seller',
      },
      {
        name: 'Organic Quinoa Pack 500g',
        category: 'Specialty Grains',
        unitPrice: 280,
        unitsSoldWeek: 3,
        stockLeft: 26,
        velocity: 'slow_moving',
      },
    ];

    for (const prod of sampleProducts) {
      const id = createDocId('seedprod');
      batch.set(doc(db, 'products', id), {
        ...prod,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const sampleGoals: Array<Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
      {
        persona: 'consumer',
        title: 'Family Emergency Buffer (3 Months)',
        category: 'Emergency Fund',
        targetAmount: 60000,
        savedAmount: 24500,
        monthlyLimit: 18000,
      },
      {
        persona: 'student',
        title: 'Semester Exam & Laptop Fund',
        category: 'Education Savings',
        targetAmount: 35000,
        savedAmount: 14200,
        monthlyLimit: 6500,
      },
      {
        persona: 'student',
        title: 'Emergency Hostel Buffer',
        category: 'Student Fund',
        targetAmount: 10000,
        savedAmount: 4200,
        monthlyLimit: 3000,
      },
    ];

    for (const goal of sampleGoals) {
      const id = createDocId('seedgoal');
      batch.set(doc(db, 'goals', id), {
        ...goal,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(userRef, {
      demoSeeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await appendAuditLog(
      uid,
      'Sample Ledger Loaded',
      'Pilot Evaluation',
      'Loaded synthetic merchant, BI, consumer, and student records for workspace exploration',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
