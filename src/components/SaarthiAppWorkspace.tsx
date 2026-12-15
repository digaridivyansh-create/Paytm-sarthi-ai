import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Globe,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  ShieldAlert,
  ShieldCheck,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { computeVerifiedMetrics } from '../lib/analytics';
import { PERSONA_LABELS, UI_COPY } from '../lib/i18n';
import type {
  AppLanguage,
  AppSection,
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
import { ConsentSection } from './workspace/ConsentSection';
import { FraudShieldSection } from './workspace/FraudShieldSection';
import { LoanCentreSection } from './workspace/LoanCentreSection';
import { OverviewSection } from './workspace/OverviewSection';
import { ProductsAndBiSection } from './workspace/ProductsAndBiSection';
import { SaarthiAssistantPanel } from './workspace/SaarthiAssistantPanel';
import { StudentInsightsSection } from './workspace/StudentInsightsSection';

interface SaarthiAppWorkspaceProps {
  profile: UserProfile;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onSwitchPersona: (persona: PersonaType) => Promise<void>;
  onGoToWebsite: () => void;
  onSignOut: () => Promise<void>;
  transactions: TransactionRecord[];
  products: ProductItem[];
  goals: SavingsGoal[];
  loans: LoanApplication[];
  fraudChecks: FraudCheckRecord[];
  auditLogs: AuditLogEntry[];
  onSeedDemo: () => Promise<void>;
  onAddTransaction: (tx: Omit<TransactionRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
  onAddProduct: (item: Omit<ProductItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRestockProduct: (productId: string, newStock: number) => Promise<void>;
  onAddGoal: (goal: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onContributeGoal: (goalId: string, nextAmount: number) => Promise<void>;
  onSubmitLoan: (input: {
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
  }) => Promise<void>;
  onAdvanceLoan: (
    appId: string,
    nextStatus: 'kyc_verified' | 'kfs_accepted' | 'disbursed' | 'withdrawn',
    kfsAccepted?: boolean,
  ) => Promise<void>;
  onSaveFraudCheck: (inputText: string, riskLevel: 'low' | 'medium' | 'high', summary: string) => Promise<void>;
  onUpdateConsents: (updates: {
    businessName: string;
    city: string;
    consentPaymentData: boolean;
    consentPosInventory: boolean;
    consentLoanEvaluation: boolean;
    consentVoiceAndDocs: boolean;
  }) => Promise<void>;
  onLogQuery: (question: string) => Promise<void>;
}

export const SaarthiAppWorkspace: React.FC<SaarthiAppWorkspaceProps> = ({
  profile,
  language,
  onLanguageChange,
  onSwitchPersona,
  onGoToWebsite,
  onSignOut,
  transactions,
  products,
  goals,
  loans,
  fraudChecks,
  auditLogs,
  onSeedDemo,
  onAddTransaction,
  onDeleteTransaction,
  onAddProduct,
  onRestockProduct,
  onAddGoal,
  onContributeGoal,
  onSubmitLoan,
  onAdvanceLoan,
  onSaveFraudCheck,
  onUpdateConsents,
  onLogQuery,
}) => {
  const copy = UI_COPY[language];
  const [section, setSection] = useState<AppSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const metrics = useMemo(
    () => computeVerifiedMetrics(transactions, products, goals, loans, profile.persona),
    [transactions, products, goals, loans, profile.persona],
  );

  const isStudent = profile.persona === 'student';
  const isConsumer = profile.persona === 'consumer';
  const hidePosProducts = isStudent || isConsumer;

  useEffect(() => {
    if (hidePosProducts && section === 'products') {
      setSection('overview');
    }
  }, [hidePosProducts, section]);

  const navItems: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: language === 'hi' ? 'डैशबोर्ड एवं लेजर' : 'Dashboard & Ledger', icon: LayoutDashboard },
    { id: 'assistant', label: language === 'hi' ? 'सारथी AI सहायक' : 'Saarthi AI Assistant', icon: MessageSquareText },
    ...(!hidePosProducts
      ? [{ id: 'products' as AppSection, label: language === 'hi' ? 'POS प्रोडक्ट प्रदर्शन' : 'POS Product Insights', icon: Package }]
      : []),
    {
      id: 'bi',
      label: isStudent
        ? language === 'hi'
          ? 'स्टूडेंट इनसाइट्स'
          : 'Student Insights'
        : isConsumer
          ? language === 'hi'
            ? 'कस्टमर इनसाइट्स'
            : 'Customer Insights'
          : language === 'hi'
            ? 'बिज़नेस इंटेलिजेंस'
            : 'Business Intelligence',
      icon: BarChart3,
    },
    { id: 'fraud', label: language === 'hi' ? 'फ्रॉड सुरक्षा स्कैनर' : 'Fraud Risk Shield', icon: ShieldAlert },
    { id: 'loans', label: language === 'hi' ? 'इंटीग्रेटेड लोन सेंटर' : 'Integrated Loan Centre', icon: Landmark },
    { id: 'consent', label: language === 'hi' ? 'DPDP सहमति एवं लॉग' : 'DPDP Consent & Audit', icon: ShieldCheck },
  ];

  const personaButtons: Array<{ id: PersonaType; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'small_merchant', icon: Store },
    { id: 'large_business', icon: Building2 },
    { id: 'consumer', icon: Wallet },
    { id: 'student', icon: GraduationCap },
  ];

  const activePersonaLabel = PERSONA_LABELS[profile.persona];
  const activeSectionLabel = navItems.find((n) => n.id === section)?.label ?? 'Dashboard';

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#002970] text-white p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect width="28" height="28" rx="7" fill="#00BAF2" />
              <path d="M7 15.5L12 10.5L15.5 14L21 8.5" stroke="#002970" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M7 20H21" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-display font-extrabold text-base tracking-tight">Paytm Saarthi AI</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1 text-slate-300 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Persona Switcher */}
        <div>
          <div className="text-[11px] font-semibold text-slate-300 mb-2">
            {language === 'hi' ? 'सक्रिय ग्राहक वर्ग' : 'Active Customer Persona'}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {personaButtons.map((pb) => {
              const Icon = pb.icon;
              const isSelected = profile.persona === pb.id;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => void onSwitchPersona(pb.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold transition-colors text-left ${
                    isSelected ? 'bg-[#00BAF2] text-white' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {pb.id === 'small_merchant'
                      ? language === 'hi'
                        ? 'मर्चेंट'
                        : 'Merchant'
                      : pb.id === 'large_business'
                        ? language === 'hi'
                          ? 'बिज़नेस BI'
                          : 'Business BI'
                        : pb.id === 'consumer'
                          ? language === 'hi'
                            ? 'कंज्यूमर'
                            : 'Consumer'
                          : language === 'hi'
                            ? 'स्टूडेंट'
                            : 'Student'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                  isActive ? 'bg-white text-[#002970]' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#00BAF2]' : 'text-slate-300'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile & Website Link */}
      <div className="pt-5 border-t border-white/15 space-y-2.5">
        <div className="text-xs">
          <div className="font-bold text-white truncate">{profile.businessName}</div>
          <div className="text-[11px] text-slate-300 truncate">
            {profile.displayName} · {profile.city}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToWebsite}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/15 rounded-lg text-xs font-medium"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'वेबसाइट' : 'Website'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-red-500/80 rounded-lg text-xs font-medium"
            title={copy.signOut}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'बाहर' : 'Exit'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F9FC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] h-full">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#002970]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm font-semibold text-slate-500 truncate">
              <span className="text-[#002970] font-bold">
                {language === 'hi' ? activePersonaLabel.hi : activePersonaLabel.en}
              </span>
              <span className="mx-2">/</span>
              <span>{activeSectionLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                  language === 'en' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('hi')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                  language === 'hi' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-[1180px] w-full mx-auto p-6 space-y-6">
          {section === 'overview' && (
            <>
              <SaarthiAssistantPanel
                language={language}
                persona={profile.persona}
                verifiedMetrics={metrics}
                consentVoiceAndDocs={profile.consentVoiceAndDocs}
                onLogQuery={onLogQuery}
              />
              <OverviewSection
                language={language}
                persona={profile.persona}
                demoSeeded={profile.demoSeeded}
                metrics={metrics}
                transactions={transactions}
                goals={goals}
                onSeedDemo={onSeedDemo}
                onAddTransaction={onAddTransaction}
                onDeleteTransaction={onDeleteTransaction}
                onAddGoal={onAddGoal}
                onContributeGoal={onContributeGoal}
              />
            </>
          )}

          {section === 'assistant' && (
            <SaarthiAssistantPanel
              language={language}
              persona={profile.persona}
              verifiedMetrics={metrics}
              consentVoiceAndDocs={profile.consentVoiceAndDocs}
              onLogQuery={onLogQuery}
            />
          )}

          {section === 'products' && !hidePosProducts && (
            <ProductsAndBiSection
              mode="products"
              language={language}
              products={products}
              metrics={metrics}
              onAddProduct={onAddProduct}
              onRestockProduct={onRestockProduct}
            />
          )}

          {section === 'bi' &&
            (isStudent || isConsumer ? (
              <StudentInsightsSection
                persona={isConsumer ? 'consumer' : 'student'}
                language={language}
                demoSeeded={profile.demoSeeded}
                transactions={transactions}
                goals={goals}
                metrics={metrics}
                onSeedDemo={onSeedDemo}
                onContributeGoal={onContributeGoal}
                onGoToOverview={() => setSection('overview')}
                onLogQuery={onLogQuery}
              />
            ) : (
              <ProductsAndBiSection
                mode="bi"
                language={language}
                products={products}
                metrics={metrics}
                onAddProduct={onAddProduct}
                onRestockProduct={onRestockProduct}
              />
            ))}

          {section === 'fraud' && (
            <FraudShieldSection language={language} history={fraudChecks} onSaveCheck={onSaveFraudCheck} />
          )}

          {section === 'loans' && (
            <LoanCentreSection
              language={language}
              consentLoanEvaluation={profile.consentLoanEvaluation}
              applications={loans}
              onSubmitLoan={onSubmitLoan}
              onAdvanceLoan={onAdvanceLoan}
            />
          )}

          {section === 'consent' && (
            <ConsentSection language={language} profile={profile} auditLogs={auditLogs} onUpdateConsents={onUpdateConsents} />
          )}
        </main>
      </div>
    </div>
  );
};
