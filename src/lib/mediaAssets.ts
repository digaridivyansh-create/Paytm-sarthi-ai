import type { PersonaType } from '../types';

export const MEDIA_ASSETS = {
  heroEcosystem: '/src/assets/images/hero_paytm_ecosystem_1797236886024.jpg',
  merchantKirana: '/src/assets/images/feature_merchant_kirana_1797236885332.jpg',
  businessBi: '/src/assets/images/feature_business_bi_1797236886540.jpg',
  consumerFamily: '/src/assets/images/feature_consumer_family_1797236888088.jpg',
  studentCampus: '/src/assets/images/feature_student_campus_1797236887763.jpg',
  loanCentre: '/src/assets/images/feature_loan_centre_1797236888081.jpg',
} as const;

export const PERSONA_IMAGE: Record<PersonaType, { src: string; alt: string }> = {
  small_merchant: {
    src: MEDIA_ASSETS.merchantKirana,
    alt: 'Indian Kirana store owner checking daily UPI and Soundbox sales on smartphone',
  },
  large_business: {
    src: MEDIA_ASSETS.businessBi,
    alt: 'Enterprise retail analytics team reviewing multi-outlet P&L performance',
  },
  consumer: {
    src: MEDIA_ASSETS.consumerFamily,
    alt: 'Indian family reviewing monthly household budget and safe UPI payments',
  },
  student: {
    src: MEDIA_ASSETS.studentCampus,
    alt: 'College student planning hostel expenses and education goals in university library',
  },
};
