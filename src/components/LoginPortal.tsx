import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { PERSONA_LABELS } from '../lib/i18n';
import { PERSONA_IMAGE } from '../lib/mediaAssets';
import { FeatureImage } from './FeatureImage';
import type {
  AppLanguage,
  AuditLogEntry,
  FraudCheckRecord,
  LoanApplication,
  PersonaType,
  ProductItem,
  SavingsGoal,
  TransactionRecord,
  UserProfile,
} from '../types';

export interface LoginOnboardingConfig {
  persona: PersonaType;
  language: AppLanguage;
  businessName: string;
  city: string;
  consentPaymentData: boolean;
  consentPosInventory: boolean;
  consentLoanEvaluation: boolean;
  consentVoiceAndDocs: boolean;
}

export interface DemoWorkspacePayload {
  uid: string;
  email: string;
  profile: UserProfile;
  transactions: TransactionRecord[];
  products: ProductItem[];
  goals: SavingsGoal[];
  loans: LoanApplication[];
  fraudChecks: FraudCheckRecord[];
  auditLogs: AuditLogEntry[];
}

interface LoginPortalProps {
  initialPersona: PersonaType;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onBackToWebsite: () => void;
  onAuthenticated: (config: LoginOnboardingConfig) => Promise<void>;
  onDemoAuthenticated: (token: string, workspace: DemoWorkspacePayload) => void;
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  initialPersona,
  language,
  onLanguageChange,
  onBackToWebsite,
  onAuthenticated,
  onDemoAuthenticated,
}) => {
  const [persona, setPersona] = useState<PersonaType>(initialPersona);
  const [businessName, setBusinessName] = useState('Sharma Kirana & General Store');
  const [city, setCity] = useState('Jaipur');
  const [consentPaymentData, setConsentPaymentData] = useState(true);
  const [consentPosInventory, setConsentPosInventory] = useState(true);
  const [consentLoanEvaluation, setConsentLoanEvaluation] = useState(true);
  const [consentVoiceAndDocs, setConsentVoiceAndDocs] = useState(true);

  const [authTab, setAuthTab] = useState<'email' | 'google'>('email');
  const [emailMode, setEmailMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const personaOptions: Array<{
    id: PersonaType;
    icon: React.ComponentType<{ className?: string }>;
    defaultOrg: string;
  }> = [
    { id: 'small_merchant', icon: Store, defaultOrg: 'Sharma Kirana & General Store' },
    { id: 'large_business', icon: Building2, defaultOrg: 'Bharat Mart Retail Chain' },
    { id: 'consumer', icon: Wallet, defaultOrg: 'Personal & Family Account' },
    { id: 'student', icon: GraduationCap, defaultOrg: 'Delhi University Campus Account' },
  ];

  const handleSelectPersona = (next: PersonaType, defaultOrg: string) => {
    setPersona(next);
    setBusinessName(defaultOrg);
  };

  const isHi = language === 'hi';

  const handleGoogleLogin = async () => {
    if (!consentPaymentData) {
      setErrorMsg(
        isHi
          ? 'आगे बढ़ने के लिए कम से कम अधिकृत पेमेंट डेटा सहमति (DPDP Act) आवश्यक है।'
          : 'Authorized Payment Data consent under the DPDP Act is required to initialize your workspace.',
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
      await onAuthenticated({
        persona,
        language,
        businessName: businessName.trim() || 'Paytm Saarthi Account',
        city: city.trim() || 'India',
        consentPaymentData,
        consentPosInventory,
        consentLoanEvaluation,
        consentVoiceAndDocs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : isHi ? 'साइन-इन पूरा नहीं हो सका।' : 'Sign-in could not be completed.';
      setErrorMsg(
        msg.includes('popup-closed-by-user')
          ? isHi
            ? 'लॉगिन पूरा होने से पहले Google साइन-इन पॉपअप बंद हो गया। कृपया पुनः प्रयास करें।'
            : 'Google sign-in popup was closed before completing login. Please try again.'
          : msg,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentPaymentData) {
      setErrorMsg(
        isHi
          ? 'आगे बढ़ने के लिए कम से कम अधिकृत पेमेंट डेटा सहमति (DPDP Act) आवश्यक है।'
          : 'Authorized Payment Data consent under the DPDP Act is required to initialize your workspace.',
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: emailMode,
          email: email.trim(),
          password,
          persona,
          language,
          businessName: businessName.trim() || 'Paytm Saarthi Demo Account',
          city: city.trim() || 'Jaipur',
          consentPaymentData,
          consentPosInventory,
          consentLoanEvaluation,
          consentVoiceAndDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || (isHi ? 'ईमेल साइन-इन विफल रहा।' : 'Email sign-in failed.'));
      }
      onDemoAuthenticated(data.token as string, data.workspace as DemoWorkspacePayload);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isHi
            ? 'ईमेल और पासवर्ड से प्रमाणीकरण नहीं हो सका।'
            : 'Unable to authenticate with email and password.',
      );
    } finally {
      setLoading(false);
    }
  };

  const activePhoto = PERSONA_IMAGE[persona];

  return (
    <div className="min-h-screen bg-[#F5F9FC] flex flex-col">
      {/* Minimal Portal Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <button type="button" onClick={onBackToWebsite} className="btn-paytm-outline px-3.5 py-2 text-xs">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{language === 'hi' ? 'वेबसाइट पर वापस जाएं' : 'Back to Website'}</span>
        </button>

        <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-xl">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
              language === 'en' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('hi')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
              language === 'hi' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1140px] w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Authority & Identity Panel */}
        <div className="lg:col-span-5 bg-[#002970] text-white rounded-2xl overflow-hidden flex flex-col justify-between">
          <div>
            <FeatureImage
              src={activePhoto.src}
              alt={activePhoto.alt}
              aspectClassName="aspect-[16/9] w-full"
              overlayGradient="bg-gradient-to-t from-[#002970] via-[#002970]/30 to-transparent"
            />
            <div className="p-8 pt-4">
              <div className="flex items-center gap-2.5 mb-5">
                <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <rect width="28" height="28" rx="7" fill="#00BAF2" />
                  <path
                    d="M7 15.5L12 10.5L15.5 14L21 8.5"
                    stroke="#002970"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path d="M7 20H21" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="font-display text-lg font-extrabold tracking-tight">
                  {isHi ? 'Paytm सारथी AI पोर्टल' : 'Paytm Saarthi AI Portal'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold leading-tight mb-3" style={{ textWrap: 'balance' }}>
                {isHi
                  ? 'टेस्ट ईमेल व पासवर्ड या Google से सुरक्षित साइन इन करें'
                  : 'Sign in with Test Email & Password or Google'}
              </h1>
              <p className="text-xs text-slate-200 leading-relaxed mb-6">
                {isHi
                  ? 'टेस्ट ईमेल/पासवर्ड खाता बनाएं या Google से साइन इन करें। प्रत्येक खाते में अपना खाता बही, POS आइटम, लक्ष्य और लोन आवेदन सुरक्षित रहते हैं।'
                  : 'Create a test email & password account or sign in with Google. Each account stores its own persisted ledger, POS items, goals, and loan applications.'}
              </p>

              <div className="space-y-3.5">
                {[
                  {
                    title: isHi ? 'पृथक खाता डेटा संग्रहण' : 'Isolated Account Persistence',
                    desc: isHi
                      ? 'पासवर्ड सर्वर पर सुरक्षित रूप से हैश किए जाते हैं और रीलोड के बाद भी आपका डेटा सेव रहता है।'
                      : 'Credentials are hashed on the server and workspace records stay saved across reloads.',
                  },
                  {
                    title: isHi ? 'उद्देश्य-सीमित सहमति (DPDP Act)' : 'Purpose-Limited Consent (DPDP Act)',
                    desc: isHi
                      ? 'प्रत्येक एनालिटिक्स, इन्वेंटरी और लोन जांच का ऑडिट लॉग बनता है और आप कभी भी सहमति वापस ले सकते हैं।'
                      : 'Every analytics, inventory, and loan check is logged and revocable inside your workspace.',
                  },
                  {
                    title: isHi ? 'RBI डिजिटल लेंडिंग दिशानिर्देश, 2025' : 'RBI Digital Lending Directions, 2025',
                    desc: isHi
                      ? 'विनियमित लेंडर की पहचान, APR, KFS और कूलिंग-ऑफ़ अवधि हमेशा स्पष्ट रूप से दिखाई जाती है।'
                      : 'Regulated lender identity, APR, KFS, and cooling-off period are always disclosed.',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#00BAF2] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-white">{item.title}</div>
                      <div className="text-xs text-slate-300 leading-relaxed">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="px-8 py-5 border-t border-white/15 flex items-center gap-2 text-xs text-slate-300">
            <Lock className="w-4 h-4 text-[#00BAF2] shrink-0" />
            <span>
              {isHi
                ? 'सॉल्टेड पासवर्ड हैशिंग और Firebase Google प्रमाणीकरण'
                : 'Salted password hashing & Firebase Google Authentication'}
            </span>
          </div>
        </div>

        {/* Right Login & Persona Setup Form */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#002970]">
                  {isHi ? 'खाता और व्यक्ति चुनें' : 'Configure Persona & Sign In'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isHi
                    ? 'साइन इन के बाद आप चारों सारथी डैशबोर्ड के बीच कभी भी स्विच कर सकते हैं।'
                    : 'Switch across all four Saarthi dashboards anytime after signing in.'}
                </p>
              </div>

              {/* Auth Method Switcher */}
              <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('email');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                    authTab === 'email' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {isHi ? 'टेस्ट ईमेल और पासवर्ड' : 'Test Email & Password'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('google');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                    authTab === 'google' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {isHi ? 'Google साइन-इन' : 'Google Sign-In'}
                </button>
              </div>
            </div>

            {/* 4 Persona Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              {personaOptions.map((opt) => {
                const Icon = opt.icon;
                const label = PERSONA_LABELS[opt.id];
                const isSelected = persona === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectPersona(opt.id, opt.defaultOrg)}
                    className={`text-left p-3.5 rounded-xl border transition-all active:translate-y-[1px] ${
                      isSelected
                        ? 'bg-[#EEF6FC] border-[#00BAF2] shadow-[0_4px_12px_-4px_rgba(0,186,242,0.28)]'
                        : 'bg-white border-slate-200 hover:border-[#00BAF2]/50 hover:bg-[#F5F9FC]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-[#00BAF2]' : 'text-slate-500'}`} />
                      {isSelected && (
                        <span className="text-[11px] font-bold text-[#002970]">{isHi ? 'चयनित' : 'Selected'}</span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-[#002970]">{isHi ? label.hi : label.en}</div>
                    <div className="text-xs text-slate-600">{isHi ? label.subtitleHi : label.subtitleEn}</div>
                  </button>
                );
              })}
            </div>

            {/* Business / Account Name & City */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {persona === 'small_merchant' || persona === 'large_business'
                    ? isHi
                      ? 'दुकान / व्यवसाय का नाम'
                      : 'Store / Business Name'
                    : isHi
                      ? 'खाता नाम'
                      : 'Account Label'}
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#00BAF2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isHi ? 'शहर (पायलट क्षेत्र)' : 'City'}
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={60}
                  required
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#00BAF2]"
                />
              </div>
            </div>

            {/* DPDP Purpose-Specific Consent */}
            <div className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-4 mb-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#002970] mb-2.5">
                <ShieldCheck className="w-4 h-4 text-[#00BAF2]" />
                <span>{isHi ? 'DPDP अधिनियम उद्देश्य-विशिष्ट सहमति' : 'DPDP Act Purpose-Specific Consent'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentPaymentData}
                    onChange={(e) => setConsentPaymentData(e.target.checked)}
                    className="mt-0.5 accent-[#00BAF2]"
                  />
                  <span>{isHi ? 'पेमेंट और खाता बही इनसाइट्स (आवश्यक)' : 'Payment & Ledger Insights (Required)'}</span>
                </label>
                {persona !== 'student' && persona !== 'consumer' && (
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentPosInventory}
                      onChange={(e) => setConsentPosInventory(e.target.checked)}
                      className="mt-0.5 accent-[#00BAF2]"
                    />
                    <span>{isHi ? 'POS और इन्वेंटरी एनालिटिक्स' : 'POS & Inventory Analytics'}</span>
                  </label>
                )}
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentLoanEvaluation}
                    onChange={(e) => setConsentLoanEvaluation(e.target.checked)}
                    className="mt-0.5 accent-[#00BAF2]"
                  />
                  <span>{isHi ? 'लोन सेंटर किफ़ायत मूल्यांकन' : 'Loan Centre Affordability Flow'}</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentVoiceAndDocs}
                    onChange={(e) => setConsentVoiceAndDocs(e.target.checked)}
                    className="mt-0.5 accent-[#00BAF2]"
                  />
                  <span>{isHi ? 'हिन्दी/अंग्रेज़ी वॉयस और दस्तावेज़' : 'Hindi/English Voice & Docs'}</span>
                </label>
              </div>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {errorMsg}
              </div>
            )}

            {authTab === 'email' ? (
              <form onSubmit={handleEmailAuth} className="space-y-4 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEmailMode('register')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md ${
                        emailMode === 'register' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {isHi ? 'नया खाता बनाएं' : 'Create Account'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailMode('login')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md ${
                        emailMode === 'login' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {isHi ? 'साइन इन करें' : 'Sign In'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEmail('demo.merchant@paytm-test.in');
                      setPassword('demo1234');
                    }}
                    className="btn-paytm-ghost px-3 py-1.5 text-xs"
                  >
                    {isHi ? 'सैंपल टेस्ट ईमेल भरें' : 'Fill Sample Test Email'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isHi ? 'टेस्ट / डेमो ईमेल' : 'Test / Demo Email'}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="demo.merchant@paytm-test.in"
                        required
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#00BAF2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isHi ? 'पासवर्ड (न्यूनतम 4 अक्षर)' : 'Password (min 4 chars)'}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isHi ? 'पासवर्ड दर्ज करें' : 'Enter password'}
                        minLength={4}
                        required
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#00BAF2]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button type="submit" disabled={loading} className="btn-paytm-cyan flex-1 py-3 text-sm">
                    <span>
                      {loading
                        ? isHi
                          ? 'साइन इन हो रहा है...'
                          : 'Signing In...'
                        : emailMode === 'register'
                          ? isHi
                            ? 'टेस्ट खाता बनाएं और वर्कस्पेस खोलें'
                            : 'Create Test Account & Enter Workspace'
                          : isHi
                            ? 'साइन इन करें और सेव डेटा लोड करें'
                            : 'Sign In & Load Saved Data'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleGoogleLogin()}
                    className="btn-paytm-navy px-5 py-3 text-sm"
                  >
                    <span>{isHi ? 'या Google साइन-इन' : 'Or Google Sign-In'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="border-t border-slate-100 pt-5 space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGoogleLogin()}
                  className="btn-paytm-cyan w-full py-3.5 text-sm"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2.1 3v2.5h3.4c2-1.8 3-4.5 3-7.3z"
                      fill="#FFFFFF"
                    />
                    <path
                      d="M12 22c2.7 0 5-.9 6.7-2.5l-3.4-2.5c-.9.6-2.1 1-3.3 1-2.5 0-4.7-1.7-5.5-4H3v2.6C4.7 19.9 8.1 22 12 22z"
                      fill="#FFFFFF"
                      fillOpacity="0.9"
                    />
                    <path
                      d="M6.5 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3C2.4 8.8 2 10.4 2 12s.4 3.2 1 4.6L6.5 14z"
                      fill="#FFFFFF"
                      fillOpacity="0.8"
                    />
                    <path
                      d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.1 3 7.4L6.5 10C7.3 7.7 9.5 6 12 6z"
                      fill="#FFFFFF"
                      fillOpacity="0.95"
                    />
                  </svg>
                  <span>
                    {loading
                      ? isHi
                        ? 'साइन इन हो रहा है...'
                        : 'Authenticating Paytm Saarthi Account...'
                      : isHi
                        ? 'Google के साथ सुरक्षित लॉगिन करें'
                        : 'Continue with Google Sign-In'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                  {isHi
                    ? 'Google साइन-इन सीधे Firebase Authentication और Firestore के साथ सिंक होता है।'
                    : 'Google Sign-In syncs directly with Firebase Authentication & Firestore.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
