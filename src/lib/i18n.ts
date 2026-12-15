import type { AppLanguage, PersonaType } from '../types';

export const PERSONA_LABELS: Record<PersonaType, { en: string; hi: string; subtitleEn: string; subtitleHi: string }> = {
  small_merchant: {
    en: 'Merchant Saarthi',
    hi: 'मर्चेंट सारथी',
    subtitleEn: 'Kirana, Café & Local Retail',
    subtitleHi: 'किराना, कैफे और स्थानीय दुकान',
  },
  large_business: {
    en: 'Business Intelligence',
    hi: 'बिज़नेस इंटेलिजेंस',
    subtitleEn: 'Multi-Outlet P&L & Risk Alerts',
    subtitleHi: 'मल्टी-आउटलेट पी एंड एल और अलर्ट',
  },
  consumer: {
    en: 'Consumer Saarthi',
    hi: 'कंज्यूमर सारथी',
    subtitleEn: 'Spending, Budgets & Fraud Shield',
    subtitleHi: 'खर्च, बजट और फ्रॉड सुरक्षा',
  },
  student: {
    en: 'Student Saarthi',
    hi: 'स्टूडेंट सारथी',
    subtitleEn: 'Literacy, Savings & Campus Offers',
    subtitleHi: 'वित्तीय शिक्षा, बचत और छात्र ऑफर',
  },
};

export const UI_COPY: Record<
  AppLanguage,
  {
    brand: string;
    navSolutions: string;
    navArchitecture: string;
    navLoanCentre: string;
    navCompliance: string;
    loginPortal: string;
    openApp: string;
    heroHeadline: string;
    heroSubhead: string;
    heroPrimaryCta: string;
    heroEcosystemCta: string;
    heroSecondaryCta: string;
    conceptNotice: string;
    signOut: string;
    voiceAskPlaceholder: string;
    askButton: string;
  }
> = {
  en: {
    brand: 'Paytm Saarthi AI',
    navSolutions: 'Ecosystem',
    navArchitecture: 'Architecture',
    navLoanCentre: 'Loan Centre',
    navCompliance: 'Compliance',
    loginPortal: 'Login Portal',
    openApp: 'Open Workspace',
    heroHeadline: 'From making payments to making progress',
    heroSubhead:
      'An AI-powered financial and business ecosystem in Hindi, English, and Hinglish — uniting Merchant insights, Consumer budgeting, Student literacy, Business Intelligence, and an RBI-compliant Loan Centre.',
    heroPrimaryCta: 'Launch Login Portal',
    heroEcosystemCta: 'Explore Ecosystem',
    heroSecondaryCta: 'Explore Architecture',
    conceptNotice:
      'Proposed product concept showcase. Calculations derive from authorized data; lending is governed by RBI-regulated partners under Digital Lending Directions, 2025.',
    signOut: 'Sign Out',
    voiceAskPlaceholder: 'Ask in English, Hindi, or Hinglish (e.g., "Aaj meri dukaan ki sale kaisi rahi?")',
    askButton: 'Ask Saarthi',
  },
  hi: {
    brand: 'Paytm Saarthi AI',
    navSolutions: 'इकोसिस्टम',
    navArchitecture: 'आर्किटेक्चर',
    navLoanCentre: 'लोन सेंटर',
    navCompliance: 'नियम एवं सुरक्षा',
    loginPortal: 'लॉगिन पोर्टल',
    openApp: 'ऐप खोलें',
    heroHeadline: 'पेमेंट से प्रगति तक — पेटीएम सारथी एआई',
    heroSubhead:
      'हिंदी, अंग्रेज़ी और हिंग्लिश में एआई वित्तीय और व्यापार सहायक — मर्चेंट सेल्स इनसाइट्स, कंज्यूमर बजट, स्टूडेंट फाइनेंशियल लिटरेसी, बिज़नेस इंटेलिजेंस और आरबीआई-अनुपालित लोन सेंटर एक साथ।',
    heroPrimaryCta: 'लॉगिन पोर्टल खोलें',
    heroEcosystemCta: 'इकोसिस्टम देखें',
    heroSecondaryCta: 'सिस्टम आर्किटेक्चर देखें',
    conceptNotice:
      'प्रस्तावित प्रोडक्ट कॉन्सेप्ट। सभी गणनाएं अधिकृत डेटा पर आधारित हैं; ऋण वितरण आरबीआई डिजिटल लेंडिंग निर्देश 2025 के तहत अधिकृत पार्टनर्स द्वारा होता है।',
    signOut: 'लॉग आउट',
    voiceAskPlaceholder: 'हिंदी, अंग्रेज़ी या हिंग्लिश में पूछें (जैसे: "आज मेरी दुकान की सेल कैसी रही?")',
    askButton: 'सारथी से पूछें',
  },
};
