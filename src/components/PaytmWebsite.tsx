import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Compass,
  Cpu,
  GraduationCap,
  Landmark,
  Layers,
  LayoutGrid,
  Mic,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { UI_COPY } from '../lib/i18n';
import { MEDIA_ASSETS, PERSONA_IMAGE } from '../lib/mediaAssets';
import { FeatureImage } from './FeatureImage';
import type { AppLanguage, PersonaType, UserProfile } from '../types';

interface PaytmWebsiteProps {
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onOpenLogin: (preselectedPersona?: PersonaType) => void;
  onOpenWorkspace: () => void;
  currentUserProfile: UserProfile | null;
}

const SAMPLE_PROMPTS_BY_LANG: Record<
  AppLanguage,
  Array<{
    id: string;
    personaLabel: string;
    query: string;
    evidence: string[];
    response: string;
    suggestion: string;
  }>
> = {
  en: [
    {
      id: 'merchant_hi',
      personaLabel: 'Merchant · Hinglish',
      query: 'Aaj meri dukaan ki sale kaisi rahi?',
      evidence: ['Today UPI & Soundbox Sales: ₹6,420', 'Yesterday Sales: ₹5,180 (+23.9%)', 'Peak Hour: 7:00 PM – 9:00 PM'],
      response:
        'Aaj aapki dukaan ki kul bikri ₹6,420 rahi — jo kal (₹5,180) se 23.9% zyada hai. Sabse zyada UPI payments shaam 7 se 9 baje ke beech aaye.',
      suggestion: 'Evening rush se pehle top-selling oil aur dairy stock check karein.',
    },
    {
      id: 'bi_en',
      personaLabel: 'Business BI · English',
      query: 'Compare my outlets and highlight margin risks.',
      evidence: ['South Delhi Flagship: ₹42,800 sales', 'Noida Sec-18 Outlet: ₹31,500 sales', 'Connected Expenses: ₹18,900'],
      response:
        'Consolidated outlet revenue stands at ₹74,300 against ₹18,900 in connected supplier & shift expenses. South Delhi leads volume by 35.9% over Noida Sec-18.',
      suggestion: 'Export the weekly outlet CSV and verify Noida afternoon shift conversion.',
    },
    {
      id: 'consumer_en',
      personaLabel: 'Consumer · Safety',
      query: 'Is this SMS asking for KYC PIN update safe?',
      evidence: ['Risk Indicator: Requests confidential PIN/OTP', 'Contains shortened external URL', 'Urgent 24-hour block threat'],
      response:
        'High Risk Indicator detected. Official banks and Paytm never ask for UPI PIN, OTP, or KYC verification via shortened SMS links.',
      suggestion: 'Do not click the link. Report suspicious messages on 1930 or Chakshu portal.',
    },
    {
      id: 'student_hi',
      personaLabel: 'Student · Hindi',
      query: 'Education loan mein moratorium kya hota hai?',
      evidence: ['Course Period + 6–12 Months Grace', 'Simple Interest vs Compounding Option', 'RBI Regulated Partner KFS'],
      response:
        'Moratorium woh samay hota hai jab aapki padhai chal rahi hoti hai aur EMI chukana shuru nahi hota. Is dauran simple interest bharne par aage ki EMI kam rehti hai.',
      suggestion: 'Loan lene se pehle Key Facts Statement (KFS) mein APR aur cooling-off zaroor padhein.',
    },
  ],
  hi: [
    {
      id: 'merchant_hi',
      personaLabel: 'मर्चेंट · हिन्दी',
      query: 'आज मेरी दुकान की बिक्री कैसी रही?',
      evidence: ['आज की UPI व साउंडबॉक्स बिक्री: ₹6,420', 'कल की बिक्री: ₹5,180 (+23.9%)', 'पीक समय: शाम 7:00 – रात 9:00 बजे'],
      response:
        'आज आपकी दुकान की कुल बिक्री ₹6,420 रही — जो कल (₹5,180) से 23.9% अधिक है। सबसे ज़्यादा UPI भुगतान शाम 7 से 9 बजे के बीच हुए।',
      suggestion: 'शाम की भीड़ से पहले सबसे ज़्यादा बिकने वाले तेल और डेयरी स्टॉक की जांच करें।',
    },
    {
      id: 'bi_en',
      personaLabel: 'बिज़नेस BI · विश्लेषण',
      query: 'मेरे आउटलेट्स की तुलना करें और मार्जिन जोखिम बताएं।',
      evidence: ['साउथ दिल्ली फ्लैगशिप: ₹42,800 बिक्री', 'नोएडा सेक्टर-18 आउटलेट: ₹31,500 बिक्री', 'कनेक्टेड खर्च: ₹18,900'],
      response:
        'संयुक्त आउटलेट राजस्व ₹74,300 है, जबकि कनेक्टेड सप्लायर और शिफ्ट खर्च ₹18,900 हैं। साउथ दिल्ली की बिक्री नोएडा सेक्टर-18 से 35.9% अधिक है।',
      suggestion: 'साप्ताहिक आउटलेट CSV डाउनलोड करें और नोएडा की दोपहर शिफ्ट की बिक्री जांचें।',
    },
    {
      id: 'consumer_en',
      personaLabel: 'कंज्यूमर · सुरक्षा',
      query: 'क्या KYC पिन अपडेट मांगने वाला यह SMS सुरक्षित है?',
      evidence: ['जोखिम संकेत: गोपनीय PIN/OTP की मांग', 'छोटा बाहरी URL लिंक मौजूद', '24 घंटे में खाता बंद करने की धमकी'],
      response:
        'उच्च जोखिम संकेतक मिला। आधिकारिक बैंक और Paytm कभी भी छोटे SMS लिंक से UPI PIN, OTP या KYC सत्यापन नहीं मांगते।',
      suggestion: 'लिंक पर क्लिक न करें। संदिग्ध संदेशों की रिपोर्ट 1930 या चक्षु पोर्टल पर करें।',
    },
    {
      id: 'student_hi',
      personaLabel: 'स्टूडेंट · हिन्दी',
      query: 'एजुकेशन लोन में मोराटोरियम क्या होता है?',
      evidence: ['कोर्स अवधि + 6–12 माह की छूट', 'साधारण ब्याज बनाम चक्रवृद्धि विकल्प', 'RBI विनियमित पार्टनर KFS'],
      response:
        'मोराटोरियम वह समय होता है जब आपकी पढ़ाई चल रही होती है और EMI शुरू नहीं होती। इस दौरान साधारण ब्याज भरने से आगे की EMI का बोझ कम रहता है।',
      suggestion: 'लोन लेने से पहले Key Facts Statement (KFS) में APR और कूलिंग-ऑफ़ अवधि ज़रूर पढ़ें।',
    },
  ],
};

export const PaytmWebsite: React.FC<PaytmWebsiteProps> = ({
  language,
  onLanguageChange,
  onOpenLogin,
  onOpenWorkspace,
  currentUserProfile,
}) => {
  const isHi = language === 'hi';
  const copy = UI_COPY[language];
  const samplePrompts = SAMPLE_PROMPTS_BY_LANG[language];
  const [activeSampleId, setActiveSampleId] = useState(samplePrompts[0].id);
  const [selectedExperience, setSelectedExperience] = useState<PersonaType>('small_merchant');
  const [activeNav, setActiveNav] = useState<'ecosystem' | 'architecture' | 'loan-centre' | 'compliance'>('ecosystem');
  const [archViewMode, setArchViewMode] = useState<'all' | 'layers' | 'stack'>('all');
  const [selectedArchLayer, setSelectedArchLayer] = useState<string>('01');

  const activeSample = samplePrompts.find((s) => s.id === activeSampleId) ?? samplePrompts[0];

  const experiences: Record<
    PersonaType,
    {
      index: string;
      title: string;
      subtitle: string;
      customers: string[];
      capabilities: string[];
      guardrail: string;
    }
  > = {
    small_merchant: {
      index: '01',
      title: isHi ? 'मर्चेंट सारथी (छोटे व्यापारी)' : 'Merchant Saarthi',
      subtitle: isHi
        ? 'किराना, कैफे, मेडिकल और लोकल दुकानों के लिए वॉइस-फर्स्ट एआई बिजनेस पार्टनर'
        : 'Voice-first AI business assistant for Kirana stores, cafés, pharmacies, and Tier 2/3 retailers.',
      customers: isHi
        ? ['किराना स्टोर', 'रेस्तरां और कैफे', 'मेडिकल स्टोर', 'टियर 2 और टियर 3 रिटेलर']
        : ['Kirana Stores', 'Restaurants & Cafés', 'Medical Stores', 'Tier 2 & Tier 3 Retailers'],
      capabilities: isHi
        ? [
            'हिन्दी, अंग्रेज़ी और हिंग्लिश में बोलकर या लिखकर सवाल ("आज कितनी बिक्री हुई?")',
            'पीक बिक्री समय के साथ दैनिक, साप्ताहिक और मासिक UPI/साउंडबॉक्स तुलना',
            'POS आइटम-स्तरीय बेस्ट सेलर बनाम धीमी गति वाले स्टॉक के अलर्ट',
            'देखे गए प्रमाण व्यावहारिक रीस्टॉक सुझावों से स्पष्ट रूप से अलग',
          ]
        : [
            'Hindi, English & Hinglish voice or text queries ("Aaj kitni sale hui?")',
            'Daily, weekly & monthly authorized UPI/Soundbox comparisons with peak sales hours',
            'POS item-level best sellers vs. slow-moving stock alerts',
            'Observed evidence strictly separated from practical restock suggestions',
          ],
      guardrail: isHi
        ? 'प्रोडक्ट-स्तरीय इनसाइट्स तभी सक्रिय होते हैं जब POS/इन्वेंटरी आइटम डेटा जुड़ा हो।'
        : 'Product-level insights activate only when POS/inventory item data is connected.',
    },
    large_business: {
      index: '02',
      title: isHi ? 'बिज़नेस इंटेलिजेंस (मल्टी-आउटलेट)' : 'Business Intelligence',
      subtitle: isHi
        ? 'रिटेल चेन और होलसेलर्स के लिए एकीकृत रेवेन्यू, पी एंड एल और रिस्क अलर्ट'
        : 'Consolidated multi-outlet revenue, profit-and-loss visibility, and configurable anomaly alerts.',
      customers: isHi
        ? ['रिटेल चेन', 'मल्टी-आउटलेट ब्रांड', 'थोक विक्रेता और डिस्ट्रीब्यूटर', 'बड़े उद्यम']
        : ['Retail Chains', 'Multi-Outlet Brands', 'Wholesalers & Distributors', 'High-Volume Enterprises'],
      capabilities: isHi
        ? [
            'शहरों और आउटलेट्स के बीच ब्रांच प्रदर्शन की तुलना',
            'खर्च, COGS और अकाउंटिंग फ़ीड जुड़ने पर लाभ-हानि (P&L) रिपोर्टिंग',
            'असामान्य रिफंड उछाल या सेटलमेंट गिरावट के लिए कॉन्फ़िगरेबल अलर्ट',
            'अकाउंटिंग और ऑडिट के लिए एक-क्लिक CSV रिपोर्ट निर्यात',
          ]
        : [
            'Outlet and branch performance comparisons across cities',
            'Profit-and-loss reporting when expense, COGS, and accounting feeds are connected',
            'Configurable anomaly alerts for unusual refund spikes or settlement drops',
            'One-click CSV exportable reports for accounting and audits',
          ],
      guardrail: isHi
        ? 'स्पष्ट P&L गणना के लिए पेमेंट के साथ कनेक्टेड खर्च, इन्वेंटरी और अकाउंटिंग डेटा आवश्यक है।'
        : 'P&L clarity requires connected expense, inventory, and accounting data alongside payments.',
    },
    consumer: {
      index: '03',
      title: isHi ? 'कंज्यूमर सारथी (व्यक्तिगत वित्त)' : 'Consumer Saarthi',
      subtitle: isHi
        ? 'सैलरीड, सेल्फ-एम्प्लॉयड और परिवारों के लिए बजट, बचत और फ्रॉड सुरक्षा'
        : 'Understandable spending summaries, budgeting, savings goals, and fraud risk awareness for households.',
      customers: isHi
        ? ['वेतनभोगी व्यक्ति', 'स्व-रोज़गार आय अर्जितकर्ता', 'परिवार', 'डिजिटल बचतकर्ता']
        : ['Salaried Individuals', 'Self-Employed Earners', 'Families', 'Digital-First Savers'],
      capabilities: isHi
        ? [
            'श्रेणी-आधारित खर्च सारांश और मासिक बजट सीमाएं',
            'प्रगति लक्ष्य माइलस्टोन के साथ इंटरैक्टिव बचत लक्ष्य ट्रैकर',
            '1930 आधिकारिक रिपोर्टिंग चरणों के साथ संदिग्ध SMS/URL जोखिम स्कैनर',
            'सरल हिन्दी और अंग्रेज़ी में वित्तीय शब्दों की आसान व्याख्या',
          ]
        : [
            'Category-level spending summaries and monthly budget guardrails',
            'Interactive savings goal tracker with progress milestones',
            'Suspicious SMS/URL risk indicator scanner with official 1930 reporting steps',
            'Plain-language Hindi & English explanations of financial terms',
          ],
      guardrail: isHi
        ? 'AI अलर्ट स्पष्ट कारणों के साथ जोखिम संकेतक दिखाते हैं — कभी बिना आधार आरोप नहीं लगाते।'
        : 'AI alerts act as risk indicators with clear reasons — never unsupported accusations.',
    },
    student: {
      index: '04',
      title: isHi ? 'स्टूडेंट सारथी (छात्र वित्तीय शिक्षा)' : 'Student Saarthi',
      subtitle: isHi
        ? 'कॉलेज छात्रों के लिए खर्च योजना, एजुकेशन लोन गाइडेंस और कैंपस ऑफर'
        : 'Financial literacy, hostel expense planning, responsible borrowing, and verified education finance guidance.',
      customers: isHi
        ? ['कॉलेज और विश्वविद्यालय छात्र', 'हॉस्टल निवासी', 'एजुकेशन लोन आकांक्षी', 'पहली बार कमाने वाले युवा']
        : ['College & University Students', 'Hostel Residents', 'Education Loan Seekers', 'First-Time Earners'],
      capabilities: isHi
        ? [
            'खर्च और बचत के इंटरैक्टिव चार्ट के साथ स्टूडेंट इनसाइट्स',
            'मासिक पॉकेट मनी और मेस/हॉस्टल खर्च प्लानर',
            'एजुकेशन लोन की शब्दावली की सरल व्याख्या (मोराटोरियम, APR, को-एप्लीकेंट)',
            'लैपटॉप, परीक्षा और इमरजेंसी फंड के लिए लक्ष्य-आधारित छात्र बचत',
          ]
        : [
            'Student Insights with interactive expense and savings charts',
            'Monthly allowance & mess/hostel expense planner',
            'Education loan terminology decoded (Moratorium, APR, Co-applicant, Collateral)',
            'Goal-based student savings for laptops, exams, and emergency buffers',
          ],
      guardrail: isHi
        ? 'कोई छिपा हुआ उधार दबाव नहीं; हर वर्कफ़्लो की शुरुआत जिम्मेदार वित्तीय साक्षरता से होती है।'
        : 'No hidden borrowing pressure; responsible financial literacy leads every workflow.',
    },
  };

  const activeExp = experiences[selectedExperience];
  const activeExpImage = PERSONA_IMAGE[selectedExperience];

  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#002970] whitespace-nowrap shrink-0"
          >
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect width="28" height="28" rx="7" fill="#002970" />
              <path d="M7 15.5L12 10.5L15.5 14L21 8.5" stroke="#00BAF2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="21" cy="8.5" r="2" fill="#00BAF2" />
              <path d="M7 20H21" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.85" />
            </svg>
            <span>{copy.brand}</span>
          </a>

          <nav
            aria-label={isHi ? 'मुख्य नेविगेशन' : 'Primary Navigation'}
            className="hidden lg:flex items-center gap-1 p-1 bg-[#F5F9FC] border border-slate-200/90 rounded-xl"
          >
            {(
              [
                { id: 'ecosystem', href: '#ecosystem', label: copy.navSolutions, icon: Compass },
                { id: 'architecture', href: '#architecture', label: copy.navArchitecture, icon: Layers },
                { id: 'loan-centre', href: '#loan-centre', label: copy.navLoanCentre, icon: Landmark },
                { id: 'compliance', href: '#compliance', label: copy.navCompliance, icon: ShieldCheck },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveNav(item.id)}
                  className={isActive ? 'btn-paytm-nav-active' : 'btn-paytm-nav'}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#00BAF2]' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {currentUserProfile ? (
              <button type="button" onClick={onOpenWorkspace} className="btn-paytm-cyan px-4 py-2 text-sm">
                {copy.openApp}
              </button>
            ) : (
              <button type="button" onClick={() => onOpenLogin()} className="btn-paytm-navy px-4 py-2 text-sm">
                {copy.loginPortal}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="bg-gradient-to-b from-[#F5F9FC] to-white border-b border-slate-200/80">
        <div className="max-w-[1200px] mx-auto px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          {/* Language & Concept Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <p className="text-xs font-medium text-slate-500">
              {isHi
                ? 'प्रस्तावित वित्तीय और व्यावसायिक इकोसिस्टम · अंग्रेज़ी / हिन्दी / हिंग्लिश'
                : 'Proposed Financial & Business Ecosystem · English / हिन्दी / Hinglish'}
            </p>
            <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-xl">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-white text-[#002970] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('hi')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  language === 'hi'
                    ? 'bg-white text-[#002970] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          {/* 2-Column Split Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <h1
                  className="font-display font-extrabold tracking-tight text-[#002970] leading-[1.08] mb-5"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
                >
                  {copy.heroHeadline}
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-7">
                  {copy.heroSubhead}
                </p>

                <div className="flex flex-wrap items-center gap-3 mb-8">
                  <button
                    type="button"
                    onClick={() => (currentUserProfile ? onOpenWorkspace() : onOpenLogin())}
                    className="btn-paytm-cyan px-6 py-3.5 text-sm"
                  >
                    <span>{currentUserProfile ? copy.openApp : copy.heroPrimaryCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#ecosystem"
                    onClick={() => setActiveNav('ecosystem')}
                    className="btn-paytm-outline px-4 py-3.5 text-sm group"
                  >
                    <Compass className="w-4 h-4 text-[#00BAF2] group-hover:scale-105 transition-transform" />
                    <span>{copy.heroEcosystemCta}</span>
                  </a>
                  <a
                    href="#architecture"
                    onClick={() => setActiveNav('architecture')}
                    className="btn-paytm-outline px-4 py-3.5 text-sm group"
                  >
                    <Layers className="w-4 h-4 text-[#002970] group-hover:text-[#00BAF2] transition-colors" />
                    <span>{copy.heroSecondaryCta}</span>
                  </a>
                </div>
              </div>

              {/* Front Page Visual Anchor Photo */}
              <div className="group rounded-2xl overflow-hidden border border-slate-200 mb-5">
                <FeatureImage
                  src={MEDIA_ASSETS.heroEcosystem}
                  alt={isHi ? 'Paytm QR साउंडबॉक्स और सारथी AI बिज़नेस टैबलेट का उपयोग करता भारतीय रिटेल काउंटर' : 'Indian retail counter using Paytm QR Soundbox and Saarthi AI business tablet'}
                  aspectClassName="aspect-[16/9]"
                  overlayGradient="bg-gradient-to-t from-[#002970]/75 via-[#002970]/15 to-transparent"
                >
                  <div className="absolute bottom-0 inset-x-0 p-4 flex items-end justify-between text-white">
                    <div>
                      <div className="text-[11px] font-semibold text-[#00BAF2]">
                        {isHi ? 'दैनिक व्यापार और इनसाइट्स' : 'Everyday Commerce & Insights'}
                      </div>
                      <div className="text-sm font-bold">
                        {isHi ? 'Paytm साउंडबॉक्स + सत्यापित AI साथी' : 'Paytm Soundbox + Grounded AI Companion'}
                      </div>
                    </div>
                  </div>
                </FeatureImage>
              </div>

              <div className="text-xs text-slate-500 leading-relaxed">{copy.conceptNotice}</div>
            </div>

            {/* Interactive Grounded AI Preview Frame */}
            <div className="lg:col-span-6 flex">
              <div className="w-full bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#00BAF2]">
                        {isHi ? 'सत्यापित अनुरोध प्रवाह' : 'Grounded Request Flow'}
                      </p>
                      <h2 className="text-base font-bold text-[#002970]">
                        {isHi ? 'सत्यापित डेटा पर आधारित उत्तर' : 'Validated Calculations + AI Explanation'}
                      </h2>
                    </div>
                    <Mic className="w-5 h-5 text-[#002970] shrink-0" aria-hidden="true" />
                  </div>

                  {/* Interactive Prompt Selector */}
                  <div className="flex flex-wrap gap-2 mb-5">
                    {samplePrompts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveSampleId(item.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap active:translate-y-[1px] ${
                          activeSampleId === item.id
                            ? 'bg-gradient-to-b from-[#05358A] to-[#002361] text-white border-[#001A4A] shadow-xs'
                            : 'bg-[#F5F9FC] text-slate-700 border-slate-200 hover:border-[#00BAF2] hover:bg-[#EEF6FC]'
                        }`}
                      >
                        {item.personaLabel}
                      </button>
                    ))}
                  </div>

                  <div className="bg-[#F5F9FC] border border-slate-200/80 rounded-xl p-4 mb-4">
                    <p className="text-xs text-slate-500 mb-1">{isHi ? 'उपयोगकर्ता का प्रश्न' : 'User Query'}</p>
                    <p className="text-sm font-semibold text-[#002970]">“{activeSample.query}”</p>
                  </div>

                  <div className="mb-4">
                    <p className="text-xs font-semibold text-slate-500 mb-2">
                      {isHi ? 'सत्यापित स्रोत आंकड़े (AI द्वारा गढ़े नहीं गए)' : 'Verified Source Figures (Never Invented by AI)'}
                    </p>
                    <ul className="space-y-1.5">
                      {activeSample.evidence.map((ev) => (
                        <li key={ev} className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                          <span>{ev}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#EEF6FC] rounded-xl p-4">
                    <p className="text-xs font-semibold text-[#002970] mb-1">
                      {isHi ? 'सारथी AI व्याख्या' : 'Saarthi Explanation'}
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed mb-2">{activeSample.response}</p>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-[#002970]">{isHi ? 'सुझाव: ' : 'Suggestion: '}</span>
                      {activeSample.suggestion}
                    </p>
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-slate-100 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500">
                    {isHi ? 'क्या आप अपने डेटा पर आज़माने के लिए तैयार हैं?' : 'Ready to test on your own ledger?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenLogin()}
                    className="btn-paytm-ghost px-3.5 py-2 text-xs"
                  >
                    <span>{isHi ? 'ऐप में आज़माएं' : 'Try in App'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Feature Image Strip Below Hero */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12">
            {(
              [
                {
                  key: 'small_merchant',
                  icon: Store,
                  title: isHi ? 'छोटे व्यापारी (Merchant)' : 'Small Merchants',
                  detail: isHi
                    ? 'हिन्दी/अंग्रेज़ी वॉयस बिक्री, पीक घंटे और POS स्टॉक इनसाइट्स'
                    : 'Hindi/English voice sales, peak hours & POS stock insights',
                },
                {
                  key: 'large_business',
                  icon: Building2,
                  title: isHi ? 'बड़े व्यवसाय (Business BI)' : 'Large Businesses',
                  detail: isHi
                    ? 'मल्टी-आउटलेट तुलना, कनेक्टेड P&L और CSV निर्यात'
                    : 'Multi-outlet comparisons, connected P&L & CSV exports',
                },
                {
                  key: 'consumer',
                  icon: Wallet,
                  title: isHi ? 'उपभोक्ता (Consumer)' : 'Consumers',
                  detail: isHi
                    ? 'खर्च की स्पष्टता, परिवार बजट और SMS/URL फ्रॉड सुरक्षा'
                    : 'Spending clarity, family budgets & SMS/URL fraud risk shield',
                },
                {
                  key: 'student',
                  icon: GraduationCap,
                  title: isHi ? 'छात्र (Student)' : 'Students',
                  detail: isHi
                    ? 'पॉकेट मनी योजना, छात्र इनसाइट्स चार्ट और एजुकेशन लोन'
                    : 'Allowance planning, financial literacy & education loans',
                },
              ] as const
            ).map((card) => {
              const Icon = card.icon;
              const img = PERSONA_IMAGE[card.key];
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => onOpenLogin(card.key)}
                  className="group text-left bg-white border border-slate-200 hover:border-[#00BAF2] hover:shadow-[0_10px_24px_-8px_rgba(0,41,112,0.12)] rounded-2xl overflow-hidden transition-all duration-200 active:translate-y-[1px] flex flex-col"
                >
                  <FeatureImage src={img.src} alt={img.alt} aspectClassName="aspect-[4/3] w-full" />
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Icon className="w-4 h-4 text-[#00BAF2]" />
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#002970] group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <h3 className="text-sm font-bold text-[#002970] mb-1">{card.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{card.detail}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 01. Four Connected Experiences */}
      <section id="ecosystem" className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold text-[#00BAF2] mb-2">
              {isHi ? '01. जुड़ा हुआ इकोसिस्टम' : '01. Connected Ecosystem'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#002970] tracking-tight">
              {isHi
                ? 'चार उपयोगकर्ता वर्ग, एक एकीकृत पेटीएम अनुभव'
                : 'Four customer experiences inside one consistent account'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F5F9FC] border border-slate-200 rounded-xl shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]">
            {(
              [
                { id: 'small_merchant', label: isHi ? 'मर्चेंट' : 'Merchant', icon: Store },
                { id: 'large_business', label: isHi ? 'बिज़नेस BI' : 'Business BI', icon: Building2 },
                { id: 'consumer', label: isHi ? 'कंज्यूमर' : 'Consumer', icon: Wallet },
                { id: 'student', label: isHi ? 'स्टूडेंट' : 'Student', icon: GraduationCap },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedExperience === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedExperience(tab.id)}
                  className={isSelected ? 'btn-paytm-tab-active' : 'btn-paytm-tab'}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#00BAF2]' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-[#F5F9FC] border border-slate-200 rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono text-slate-500 mb-2">
                {isHi ? `अनुभव ${activeExp.index}` : `Experience ${activeExp.index}`}
              </div>
              <h3 className="font-display text-2xl font-bold text-[#002970] mb-3">{activeExp.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">{activeExp.subtitle}</p>

              <ul className="space-y-3 mb-8">
                {activeExp.capabilities.map((cap) => (
                  <li key={cap} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-[#00BAF2] shrink-0 mt-0.5" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-slate-200">
              <p className="text-xs text-slate-500 max-w-sm">{activeExp.guardrail}</p>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="#architecture"
                  onClick={() => setActiveNav('architecture')}
                  className="btn-paytm-outline px-3.5 py-2.5 text-xs"
                >
                  <Layers className="w-3.5 h-3.5 text-[#00BAF2]" />
                  <span>{copy.navArchitecture}</span>
                </a>
                <button
                  type="button"
                  onClick={() => onOpenLogin(selectedExperience)}
                  className="btn-paytm-navy px-4 py-2.5 text-xs"
                >
                  <span>{isHi ? `${activeExp.title} खोलें` : `Open ${activeExp.title}`}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between">
            <FeatureImage
              src={activeExpImage.src}
              alt={activeExpImage.alt}
              aspectClassName="aspect-[16/10] w-full"
            />
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#002970] mb-3">
                  {isHi ? 'लक्षित ग्राहक वर्ग' : 'Target Customer Segments'}
                </h4>
                <div className="divide-y divide-slate-100 mb-5">
                  {activeExp.customers.map((c, idx) => (
                    <div key={c} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800">{c}</span>
                      <span className="font-mono text-xs text-slate-400">0{idx + 1}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#002970] text-white rounded-xl p-4">
                <p className="text-xs text-[#00BAF2] font-semibold mb-1">{isHi ? 'विकास चक्र (Growth Loop)' : 'Growth Loop'}</p>
                <p className="text-xs leading-relaxed text-slate-200">
                  {isHi
                    ? 'उपयोगी सेवाएं → नियमित उपयोग → अधिक विश्वास → बेहतर जुड़ाव → जिम्मेदार Paytm इकोसिस्टम विस्तार।'
                    : 'Useful services → more frequent engagement → greater user trust → stronger retention → responsible Paytm ecosystem adoption.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02. System Architecture & Technology Stack */}
      <section id="architecture" className="bg-[#F5F9FC] border-y border-slate-200 py-16">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#00BAF2] mb-2">
                {isHi ? '02. सिस्टम आर्किटेक्चर और टेक्नोलॉजी स्टैक' : '02. System Architecture & Technology Stack'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#002970] tracking-tight">
                {isHi
                  ? 'सत्यापित डेटा ग्राउंडिंग के साथ सात-स्तरीय आर्किटेक्चर'
                  : 'Seven-layer architecture with validated data grounding'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]">
              {(
                [
                  { id: 'all', label: isHi ? 'संपूर्ण दृश्य' : 'All Overview', icon: LayoutGrid },
                  { id: 'layers', label: isHi ? '7-स्तरीय प्रवाह' : '7-Layer Flow', icon: Layers },
                  { id: 'stack', label: isHi ? 'टेक स्टैक' : 'Tech Stack', icon: Cpu },
                ] as const
              ).map((mode) => {
                const Icon = mode.icon;
                const isSelected = archViewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setArchViewMode(mode.id)}
                    className={isSelected ? 'btn-paytm-tab-active' : 'btn-paytm-tab'}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#00BAF2]' : 'text-slate-400'}`} />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {(() => {
            const archLayers = [
              {
                n: '01',
                name: isHi ? 'यूज़र इंटरफ़ेस' : 'User Interface',
                detail: isHi
                  ? 'Paytm React + Tailwind फ्रंटएंड, EN/HI चयनकर्ता, वॉयस और डैशबोर्ड'
                  : 'Paytm React + Tailwind frontend, EN/HI selector, voice & dashboards',
                role: isHi
                  ? 'हर ग्राहक वर्ग (मर्चेंट, BI, कंज्यूमर, स्टूडेंट) के लिए एकीकृत द्विभाषी अनुभव।'
                  : 'Delivers a consistent bilingual workspace for Merchant, Business BI, Consumer, and Student roles.',
              },
              {
                n: '02',
                name: isHi ? 'पहचान और सहमति' : 'Identity & Consent',
                detail: isHi
                  ? 'Firebase Auth पोर्टल, DPDP उद्देश्य-विशिष्ट सहमति और सेशन नियंत्रण'
                  : 'Firebase Auth portal, DPDP purpose-specific consent & session control',
                role: isHi
                  ? 'सहमति के बिना कोई डेटा एक्सेस नहीं; उपयोगकर्ता कभी भी अनुमति रद्द कर सकता है।'
                  : 'Enforces explicit DPDP consent toggles before any financial ledger or AI context is accessed.',
              },
              {
                n: '03',
                name: isHi ? 'API गेटवे' : 'API Gateway',
                detail: isHi
                  ? 'सत्यापित अनुरोधों को डोमेन और AI एंडपॉइंट्स तक भेजने वाला Express गेटवे'
                  : 'Express gateway routing verified requests to domain & AI endpoints',
                role: isHi
                  ? 'रेट लिमिटिंग, सेशन जांच और सर्वर-साइड मॉडल कॉल्स को सुरक्षित रूप से संभालता है।'
                  : 'Protects API keys server-side and routes verified telemetry, OCR, and speech traffic.',
              },
              {
                n: '04',
                name: isHi ? 'डोमेन सेवाएं' : 'Domain Services',
                detail: isHi
                  ? 'मर्चेंट इनसाइट्स, कंज्यूमर फाइनेंस, स्टूडेंट साक्षरता, BI और लोन ऑर्केस्ट्रेशन'
                  : 'Merchant insights, consumer finance, student literacy, BI & loan orchestration',
                role: isHi
                  ? 'बिक्री, P&L, छात्र बचत चार्ट और FOIR किफ़ायत की सटीक गणना करता है।'
                  : 'Runs deterministic sales, P&L, student savings analytics, and FOIR affordability math.',
              },
              {
                n: '05',
                name: isHi ? 'AI और स्पीच सेवाएं' : 'AI & Speech Services',
                detail: isHi
                  ? 'सत्यापित सहायक, जोखिम संकेतक स्कैन, OCR एक्सट्रैक्शन और वॉयस I/O'
                  : 'Gemini grounded assistant, risk indicator scan, OCR extraction & speech I/O',
                role: isHi
                  ? 'केवल सत्यापित आंकड़ों के आधार पर हिन्दी, अंग्रेज़ी और हिंग्लिश में वॉयस व टेक्स्ट उत्तर देता है।'
                  : 'Explains verified figures in Hindi, English, and Hinglish with natural voice transcription and TTS.',
              },
              {
                n: '06',
                name: isHi ? 'डेटा लेयर' : 'Data Layer',
                detail: isHi
                  ? 'अधिकृत लेन-देन, POS इन्वेंटरी, लक्ष्य, लोन स्थिति और ऑडिट लॉग'
                  : 'Authorized transactions, POS inventory, goals, loan status & audit logs',
                role: isHi
                  ? 'प्रत्येक उपयोगकर्ता के लिए अलग सुरक्षित स्टोरेज और पारदर्शी गतिविधि इतिहास रखता है।'
                  : 'Maintains user-isolated ledgers, consent audit trails, and saved goal milestones.',
              },
              {
                n: '07',
                name: isHi ? 'पार्टनर लेयर' : 'Partner Layer',
                detail: isHi
                  ? 'RBI-विनियमित बैंक, NBFCs, KYC प्रदाता, क्रेडिट ब्यूरो और अकाउंटिंग फ़ीड'
                  : 'RBI-regulated banks, NBFCs, KYC providers, credit bureaus & accounting feeds',
                role: isHi
                  ? 'सीधा विनियमित लेंडिंग वितरण, KFS पारदर्शिता और वैकल्पिक ERP/POS सिंक प्रदान करता है।'
                  : 'Connects regulated RBI lenders, KFS disclosures, and authorized ERP/accounting feeds.',
              },
            ];

            const activeLayerObj = archLayers.find((l) => l.n === selectedArchLayer) ?? archLayers[0];

            const stackBlocks = [
              {
                title: isHi ? 'एप्लिकेशन लेयर' : 'Application Layer',
                items: isHi
                  ? [
                      'रिस्पॉन्सिव React + Tailwind CSS Paytm-अनुरूप इंटरफ़ेस',
                      'केंद्रीकृत हिन्दी और अंग्रेज़ी स्थानीयकरण',
                      'सुलभ फॉर्म, वॉयस नियंत्रण और स्पष्ट डैशबोर्ड',
                    ]
                  : [
                      'Responsive React + Tailwind CSS Paytm-aligned interfaces',
                      'Centralized Hindi & English localization',
                      'Accessible forms, voice controls & readable tabular dashboards',
                    ],
              },
              {
                title: isHi ? 'बैकएंड और गेटवे' : 'Backend & Gateway',
                items: isHi
                  ? [
                      'मॉड्यूलर API गेटवे और प्रमाणीकरण (Express / Spring Boot अनुरूप)',
                      'मर्चेंट इनसाइट्स, लोन ऑर्केस्ट्रेशन और छात्र सेवा रूट्स',
                      'अधिकृत पार्टनर स्कीमा के साथ सुरक्षित एकीकरण',
                    ]
                  : [
                      'Modular API gateway & authentication (Express / Spring Boot aligned)',
                      'Merchant insights, loan orchestration & student service routes',
                      'Secure integration with authorized partner schemas',
                    ],
              },
              {
                title: isHi ? 'डेटा और इवेंट प्रोसेसिंग' : 'Data & Event Processing',
                items: isHi
                  ? [
                      'नियंत्रित लेन-देन पाइपलाइन, गुणवत्ता जांच और ऑडिट लॉगिंग',
                      'सटीक बिक्री, P&L और EMI गणना सेवाएं',
                      'डेटा प्रतिधारण और उद्देश्य-सीमा नीतियां (DPDP Act)',
                    ]
                  : [
                      'Governed transaction pipelines, quality checks & audit logging',
                      'Deterministic sales, P&L & EMI calculation services',
                      'Retention & purpose-limitation policies (DPDP Act)',
                    ],
              },
              {
                title: isHi ? 'AI और एनालिटिक्स' : 'AI & Analytics',
                items: isHi
                  ? [
                      'सख्त सत्यापित संख्यात्मक प्रमाण के साथ AI सहायक',
                      'पूर्वानुमान और अनियमितता-पहचान संकेतक',
                      'OCR दस्तावेज़ एक्सट्रैक्शन और हिन्दी/अंग्रेज़ी स्पीच-टू-टेक्स्ट + TTS',
                    ]
                  : [
                      'LLM assistant (Gemini) with strict grounded numerical evidence',
                      'Forecasting & anomaly-detection indicators',
                      'OCR document extraction & Hindi/English speech-to-text + TTS',
                    ],
              },
            ];

            return (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {archViewMode !== 'stack' && (
                    <div className={archViewMode === 'layers' ? 'lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-3' : 'lg:col-span-6 space-y-2.5'}>
                      {archLayers.map((layer) => {
                        const isSelected = selectedArchLayer === layer.n;
                        return (
                          <button
                            key={layer.n}
                            type="button"
                            onClick={() => setSelectedArchLayer(layer.n)}
                            className={`w-full text-left rounded-xl px-4 py-3 flex items-center justify-between gap-4 border transition-all duration-150 active:translate-y-[1px] ${
                              isSelected
                                ? 'bg-white border-[#00BAF2] shadow-[0_6px_18px_-6px_rgba(0,186,242,0.32)]'
                                : 'bg-white/90 border-slate-200 hover:border-[#00BAF2]/60 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-start gap-3.5">
                              <span
                                className={`font-mono text-xs font-bold px-2 py-1 rounded-lg shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-[#002970] text-[#00BAF2]'
                                    : 'bg-[#EEF6FC] text-[#002970]'
                                }`}
                              >
                                {layer.n}
                              </span>
                              <div>
                                <div className="text-sm font-bold text-[#002970]">{layer.name}</div>
                                <div className="text-xs text-slate-600 leading-relaxed">{layer.detail}</div>
                              </div>
                            </div>
                            <ChevronRight
                              className={`w-4 h-4 shrink-0 transition-transform ${
                                isSelected ? 'text-[#00BAF2] translate-x-0.5' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {archViewMode !== 'layers' && (
                    <div className={archViewMode === 'stack' ? 'lg:col-span-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4' : 'lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4'}>
                      {stackBlocks.map((block) => (
                        <div key={block.title} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 mb-3">
                              <Layers className="w-4 h-4 text-[#00BAF2]" />
                              <h3 className="text-sm font-bold text-[#002970]">{block.title}</h3>
                            </div>
                            <ul className="space-y-2">
                              {block.items.map((item) => (
                                <li key={item} className="text-xs text-slate-600 leading-relaxed">
                                  • {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#002970] text-[#00BAF2] shrink-0">
                      {activeLayerObj.n}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-[#002970]">
                        {activeLayerObj.name}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{activeLayerObj.role}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <a
                      href="#ecosystem"
                      onClick={() => setActiveNav('ecosystem')}
                      className="btn-paytm-outline px-3.5 py-2 text-xs"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#00BAF2]" />
                      <span>{copy.navSolutions}</span>
                    </a>
                    <a
                      href="#loan-centre"
                      onClick={() => setActiveNav('loan-centre')}
                      className="btn-paytm-ghost px-3.5 py-2 text-xs"
                    >
                      <Landmark className="w-3.5 h-3.5" />
                      <span>{copy.navLoanCentre}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => (currentUserProfile ? onOpenWorkspace() : onOpenLogin())}
                      className="btn-paytm-navy px-4 py-2 text-xs"
                    >
                      <span>{currentUserProfile ? copy.openApp : copy.loginPortal}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </section>

      {/* 03. Integrated Loan Centre & Compliance */}
      <section id="loan-centre" className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#00BAF2] mb-2">
                {isHi ? '03. एकीकृत लोन सेंटर' : '03. Integrated Loan Centre'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#002970] tracking-tight mb-4">
                {isHi
                  ? 'पर्सनल, हेल्थ, एजुकेशन और बिज़नेस लोन के लिए गाइडेड 10-चरणीय यात्रा'
                  : 'Guided 10-step journey for Personal, Health, Education & Business Loans'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                {isHi
                  ? 'Paytm सारथी AI हिन्दी या अंग्रेज़ी में पात्रता, किफ़ायत और दस्तावेज़ तैयारी को सरल बनाता है, जबकि RBI-विनियमित बैंक और NBFCs KYC, अंडरराइटिंग और वितरण की पूरी जिम्मेदारी रखते हैं।'
                  : 'Paytm Saarthi AI simplifies eligibility, affordability, and document readiness in Hindi or English while RBI-regulated banks and NBFCs retain full responsibility for KYC, underwriting, and disbursement.'}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(isHi
                ? [
                    '1. पर्सनल, हेल्थ, एजुकेशन या बिज़नेस लोन चुनें',
                    '2. अपनी आवश्यकता हिन्दी या अंग्रेज़ी में समझाएं',
                    '3. सांकेतिक FOIR किफ़ायत मूल्यांकन',
                    '4. पात्र विनियमित ऑफ़र की निष्पक्ष तुलना',
                    '5. दस्तावेज़ चेकलिस्ट और OCR फॉर्म एक्सट्रैक्शन',
                    '6. लेंडर-नेतृत्व RBI KYC और सत्यापन',
                    '7. Key Facts Statement (KFS), APR और शुल्क की समीक्षा',
                    '8. स्पष्ट उधारकर्ता स्वीकृति और कूलिंग-ऑफ़ अवधि',
                    '9. मंज़ूरी और वितरण स्थिति ट्रैक करें',
                    '10. पुनर्भुगतान अनुसूची और रिमाइंडर प्रबंधित करें',
                  ]
                : [
                    '1. Choose Personal, Health, Education or Business loan',
                    '2. Explain requirement in Hindi or English',
                    '3. Indicative FOIR affordability assessment',
                    '4. Fair comparison of eligible regulated offers',
                    '5. Document checklist & OCR form extraction',
                    '6. Lender-led RBI KYC & verification',
                    '7. Review Key Facts Statement (KFS), APR & fees',
                    '8. Explicit borrower acceptance & cooling-off period',
                    '9. Track approval & disbursement status',
                    '10. Manage repayment schedules & reminders',
                  ]
              ).map((step) => (
                <div
                  key={step}
                  className="bg-[#F5F9FC] border border-slate-200/80 rounded-lg px-3.5 py-2.5 text-slate-700 font-medium"
                >
                  {step}
                </div>
              ))}
            </div>
          </div>

          <div id="compliance" className="lg:col-span-6 bg-[#002970] text-white rounded-2xl overflow-hidden flex flex-col justify-between">
            <FeatureImage
              src={MEDIA_ASSETS.loanCentre}
              alt={isHi ? 'पारदर्शी Key Facts Statement और लोन योजना के लिए आधुनिक वित्तीय डेस्क' : 'Clean modern financial advisory desk for transparent Key Facts Statement and loan planning'}
              aspectClassName="aspect-[16/9] w-full"
              overlayGradient="bg-gradient-to-t from-[#002970] via-[#002970]/25 to-transparent"
            />
            <div className="p-8 pt-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-4">
                  <ShieldCheck className="w-5 h-5 text-[#00BAF2]" />
                  <h3 className="font-display text-xl font-bold">
                    {isHi ? 'नियामक और गोपनीयता सुरक्षा नियम' : 'Regulatory & Privacy Guardrails'}
                  </h3>
                </div>
                <div className="space-y-4 text-sm text-slate-200 leading-relaxed">
                  <div className="border-b border-white/15 pb-4">
                    <div className="flex items-center gap-2 font-semibold text-white mb-1">
                      <Landmark className="w-4 h-4 text-[#00BAF2]" />
                      <span>
                        {isHi ? 'RBI डिजिटल लेंडिंग दिशानिर्देश, 2025' : 'RBI Digital Lending Directions, 2025'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {isHi
                        ? 'विनियमित लेंडर की स्पष्ट पहचान दिखाता है, और कुल APR, प्रोसेसिंग शुल्क, कूलिंग-ऑफ़ अधिकार, Key Facts Statement (KFS) व शिकायत अधिकारी संपर्क प्रदर्शित करता है।'
                        : 'Clearly identifies the regulated lender, displays all-inclusive APR, processing fees, cooling-off rights, Key Facts Statement (KFS), and grievance nodal contacts.'}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-white mb-1">
                      <UserCheck className="w-4 h-4 text-[#00BAF2]" />
                      <span>
                        {isHi ? 'डिजिटल व्यक्तिगत डेटा संरक्षण (DPDP) अधिनियम' : 'Digital Personal Data Protection (DPDP) Act'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {isHi
                        ? 'विस्तृत उद्देश्य-आधारित सहमति, स्पष्ट ऑडिट लॉगिंग, उपयोगकर्ता-स्वामित्व वाला Firestore अलगाव और वर्कस्पेस में तुरंत सहमति वापस लेने की सुविधा।'
                        : 'Granular purpose-specific consent, explicit audit logging, user-owned Firestore isolation, and instant consent revocation inside the workspace.'}
                    </p>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => onOpenLogin()} className="btn-paytm-cyan w-full py-3.5 text-sm mt-6">
                <span>{isHi ? 'लॉगिन पोर्टल खोलें' : 'Enter Login Portal'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-bold text-[#002970]">{copy.brand}</span>
            <span className="mx-2">·</span>
            <span>
              {isHi
                ? 'प्रस्तावित वित्तीय और व्यावसायिक सहायक अवधारणा'
                : 'Proposed Financial & Business Assistant Concept'}
            </span>
          </div>
          <div>
            {isHi
              ? 'अधिकृत डेटा पहुंच, विनियमित लेंडर समझौते, RBI दिशानिर्देश 2025 और DPDP अधिनियम के अधीन।'
              : 'Subject to authorized data access, regulated lender agreements, RBI Directions 2025 & DPDP Act.'}
          </div>
        </div>
      </footer>
    </div>
  );
};
