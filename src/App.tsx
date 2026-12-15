import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPortal, type DemoWorkspacePayload, type LoginOnboardingConfig } from './components/LoginPortal';
import { PaytmWebsite } from './components/PaytmWebsite';
import { SaarthiAppWorkspace } from './components/SaarthiAppWorkspace';
import { auth } from './lib/firebase';
import {
  addGoalRecord,
  addProductRecord,
  addTransactionRecord,
  advanceLoanStatus,
  appendAuditLog,
  contributeToGoal,
  deleteTransactionRecord,
  fetchOrCreateUserProfile,
  loadUserWorkspaceData,
  restockProductRecord,
  saveFraudCheck,
  seedSampleSaarthiData,
  submitLoanApplication,
  updateUserProfileFields,
} from './lib/firestoreData';
import type {
  ActiveView,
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
} from './types';

function PaytmSaarthiRoot() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('website');
  const [preselectedPersona, setPreselectedPersona] = useState<PersonaType>('small_merchant');
  const [language, setLanguage] = useState<AppLanguage>('en');

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loans, setLoans] = useState<LoanApplication[]>([]);
  const [fraudChecks, setFraudChecks] = useState<FraudCheckRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const applyDemoWorkspace = (ws: DemoWorkspacePayload) => {
    setProfile(ws.profile);
    setLanguage(ws.profile.language);
    setTransactions(ws.transactions);
    setProducts(ws.products);
    setGoals(ws.goals);
    setLoans(ws.loans);
    setFraudChecks(ws.fraudChecks);
    setAuditLogs(ws.auditLogs);
  };

  const callDemoWorkspaceApi = async (url: string, method = 'GET', body?: unknown) => {
    if (!demoToken) throw new Error('Session expired. Please sign in again.');
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${demoToken}`,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Workspace request failed.');
    applyDemoWorkspace(data as DemoWorkspacePayload);
  };

  const refreshFirebaseWorkspace = async (uid: string) => {
    const data = await loadUserWorkspaceData(uid);
    setTransactions(data.transactions);
    setProducts(data.products);
    setGoals(data.goals);
    setLoans(data.loans);
    setFraudChecks(data.fraudChecks);
    setAuditLogs(data.auditLogs);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setDemoToken(null);
        try {
          const loaded = await fetchOrCreateUserProfile(user.uid, {
            displayName: user.displayName || 'Paytm Saarthi User',
            email: user.email || 'user@paytm-saarthi.local',
            persona: preselectedPersona,
            language,
            businessName: 'Sharma Kirana & General Store',
            city: 'Jaipur',
          });
          setProfile(loaded);
          setLanguage(loaded.language);
          await refreshFirebaseWorkspace(user.uid);
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else if (!demoToken) {
        setProfile(null);
        setTransactions([]);
        setProducts([]);
        setGoals([]);
        setLoans([]);
        setFraudChecks([]);
        setAuditLogs([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const handleLanguageChange = async (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    if (profile) {
      setProfile({ ...profile, language: nextLang });
    }
    if (demoToken) {
      await callDemoWorkspaceApi('/api/workspace/profile', 'PATCH', { language: nextLang });
    } else if (firebaseUser && profile) {
      await updateUserProfileFields(firebaseUser.uid, { language: nextLang });
    }
  };

  const handleAuthenticatedOnboarding = async (config: LoginOnboardingConfig) => {
    const current = auth.currentUser;
    if (!current) return;
    setDemoToken(null);
    const loaded = await fetchOrCreateUserProfile(current.uid, {
      displayName: current.displayName || 'Paytm Saarthi User',
      email: current.email || 'user@paytm-saarthi.local',
      persona: config.persona,
      language: config.language,
      businessName: config.businessName,
      city: config.city,
    });
    await updateUserProfileFields(current.uid, {
      persona: config.persona,
      language: config.language,
      businessName: config.businessName,
      city: config.city,
      consentPaymentData: config.consentPaymentData,
      consentPosInventory: config.consentPosInventory,
      consentLoanEvaluation: config.consentLoanEvaluation,
      consentVoiceAndDocs: config.consentVoiceAndDocs,
    });
    const updatedProfile: UserProfile = {
      ...loaded,
      persona: config.persona,
      language: config.language,
      businessName: config.businessName,
      city: config.city,
      consentPaymentData: config.consentPaymentData,
      consentPosInventory: config.consentPosInventory,
      consentLoanEvaluation: config.consentLoanEvaluation,
      consentVoiceAndDocs: config.consentVoiceAndDocs,
    };
    setProfile(updatedProfile);
    setLanguage(config.language);
    await refreshFirebaseWorkspace(current.uid);
    setActiveView('app');
  };

  const handleDemoAuthenticated = (token: string, workspace: DemoWorkspacePayload) => {
    setDemoToken(token);
    applyDemoWorkspace(workspace);
    setActiveView('app');
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setDemoToken(null);
    setProfile(null);
    setTransactions([]);
    setProducts([]);
    setGoals([]);
    setLoans([]);
    setFraudChecks([]);
    setAuditLogs([]);
    setActiveView('website');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F9FC] flex items-center justify-center">
        <div className="text-sm font-semibold text-[#002970]">Loading Paytm Saarthi AI...</div>
      </div>
    );
  }

  if (activeView === 'login') {
    return (
      <LoginPortal
        initialPersona={preselectedPersona}
        language={language}
        onLanguageChange={(l) => void handleLanguageChange(l)}
        onBackToWebsite={() => setActiveView('website')}
        onAuthenticated={handleAuthenticatedOnboarding}
        onDemoAuthenticated={handleDemoAuthenticated}
      />
    );
  }

  if (activeView === 'app' && profile && (firebaseUser || demoToken)) {
    return (
      <SaarthiAppWorkspace
        profile={profile}
        language={language}
        onLanguageChange={(l) => void handleLanguageChange(l)}
        onSwitchPersona={async (nextPersona) => {
          setProfile({ ...profile, persona: nextPersona });
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/profile', 'PATCH', { persona: nextPersona });
          } else if (firebaseUser) {
            await updateUserProfileFields(firebaseUser.uid, { persona: nextPersona });
          }
        }}
        onGoToWebsite={() => setActiveView('website')}
        onSignOut={handleSignOut}
        transactions={transactions}
        products={products}
        goals={goals}
        loans={loans}
        fraudChecks={fraudChecks}
        auditLogs={auditLogs}
        onSeedDemo={async () => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/seed', 'POST');
          } else if (firebaseUser) {
            await seedSampleSaarthiData(firebaseUser.uid);
            setProfile({ ...profile, demoSeeded: true });
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onAddTransaction={async (tx) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/transactions', 'POST', tx);
          } else if (firebaseUser) {
            await addTransactionRecord(firebaseUser.uid, tx);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onDeleteTransaction={async (txId) => {
          if (demoToken) {
            await callDemoWorkspaceApi(`/api/workspace/transactions/${encodeURIComponent(txId)}`, 'DELETE');
          } else if (firebaseUser) {
            await deleteTransactionRecord(txId);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onAddProduct={async (item) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/products', 'POST', item);
          } else if (firebaseUser) {
            await addProductRecord(firebaseUser.uid, item);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onRestockProduct={async (productId, newStock) => {
          if (demoToken) {
            await callDemoWorkspaceApi(`/api/workspace/products/${encodeURIComponent(productId)}`, 'PATCH', {
              stockLeft: newStock,
            });
          } else if (firebaseUser) {
            await restockProductRecord(productId, newStock);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onAddGoal={async (goal) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/goals', 'POST', goal);
          } else if (firebaseUser) {
            await addGoalRecord(firebaseUser.uid, goal);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onContributeGoal={async (goalId, nextAmount) => {
          if (demoToken) {
            await callDemoWorkspaceApi(`/api/workspace/goals/${encodeURIComponent(goalId)}`, 'PATCH', {
              savedAmount: nextAmount,
            });
          } else if (firebaseUser) {
            await contributeToGoal(goalId, nextAmount);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onSubmitLoan={async (input: {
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
        }) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/loans', 'POST', input);
          } else if (firebaseUser) {
            await submitLoanApplication(firebaseUser.uid, input);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onAdvanceLoan={async (appId, nextStatus, kfsAccepted) => {
          if (demoToken) {
            await callDemoWorkspaceApi(`/api/workspace/loans/${encodeURIComponent(appId)}`, 'PATCH', {
              status: nextStatus,
              kfsAccepted,
            });
          } else if (firebaseUser) {
            await advanceLoanStatus(appId, nextStatus, kfsAccepted);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onSaveFraudCheck={async (inputText, riskLevel, summary) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/fraud-checks', 'POST', {
              inputText,
              riskLevel,
              summary,
            });
          } else if (firebaseUser) {
            await saveFraudCheck(firebaseUser.uid, inputText, riskLevel, summary);
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onUpdateConsents={async (updates) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/profile', 'PATCH', updates);
            await callDemoWorkspaceApi('/api/workspace/audit-logs', 'POST', {
              action: 'DPDP Consent Updated',
              purpose: 'Privacy & Governance',
              details: `Payment=${updates.consentPaymentData}, POS=${updates.consentPosInventory}, Loan=${updates.consentLoanEvaluation}, Voice=${updates.consentVoiceAndDocs}`,
            });
          } else if (firebaseUser) {
            await updateUserProfileFields(firebaseUser.uid, updates);
            setProfile({ ...profile, ...updates });
            await appendAuditLog(
              firebaseUser.uid,
              'DPDP Consent Updated',
              'Privacy & Governance',
              `Payment=${updates.consentPaymentData}, POS=${updates.consentPosInventory}, Loan=${updates.consentLoanEvaluation}, Voice=${updates.consentVoiceAndDocs}`,
            );
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
        onLogQuery={async (question) => {
          if (demoToken) {
            await callDemoWorkspaceApi('/api/workspace/audit-logs', 'POST', {
              action: 'AI Query Answered',
              purpose: `Grounded Assistant (${profile.persona})`,
              details: question.slice(0, 200),
            });
          } else if (firebaseUser) {
            await appendAuditLog(
              firebaseUser.uid,
              'AI Query Answered',
              `Grounded Assistant (${profile.persona})`,
              question.slice(0, 200),
            );
            await refreshFirebaseWorkspace(firebaseUser.uid);
          }
        }}
      />
    );
  }

  return (
    <PaytmWebsite
      language={language}
      onLanguageChange={(l) => void handleLanguageChange(l)}
      onOpenLogin={(persona) => {
        if (persona) setPreselectedPersona(persona);
        setActiveView('login');
      }}
      onOpenWorkspace={() => setActiveView('app')}
      currentUserProfile={profile}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PaytmSaarthiRoot />
    </ErrorBoundary>
  );
}
