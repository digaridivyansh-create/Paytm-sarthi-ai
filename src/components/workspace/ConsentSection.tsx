import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { AppLanguage, AuditLogEntry, UserProfile } from '../../types';

interface ConsentSectionProps {
  language: AppLanguage;
  profile: UserProfile;
  auditLogs: AuditLogEntry[];
  onUpdateConsents: (updates: {
    businessName: string;
    city: string;
    consentPaymentData: boolean;
    consentPosInventory: boolean;
    consentLoanEvaluation: boolean;
    consentVoiceAndDocs: boolean;
  }) => Promise<void>;
}

export const ConsentSection: React.FC<ConsentSectionProps> = ({
  language,
  profile,
  auditLogs,
  onUpdateConsents,
}) => {
  const hi = language === 'hi';
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [city, setCity] = useState(profile.city);
  const [consentPaymentData, setConsentPaymentData] = useState(profile.consentPaymentData);
  const [consentPosInventory, setConsentPosInventory] = useState(profile.consentPosInventory);
  const [consentLoanEvaluation, setConsentLoanEvaluation] = useState(profile.consentLoanEvaluation);
  const [consentVoiceAndDocs, setConsentVoiceAndDocs] = useState(profile.consentVoiceAndDocs);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onUpdateConsents({
        businessName: businessName.trim() || profile.businessName,
        city: city.trim() || profile.city,
        consentPaymentData,
        consentPosInventory,
        consentLoanEvaluation,
        consentVoiceAndDocs,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handleSave} className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#00BAF2]" />
          <h3 className="font-display text-base font-bold text-[#002970]">
            {hi ? 'DPDP अधिनियम सहमति एवं पहचान नियंत्रण' : 'DPDP Act Consent & Identity Controls'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-600 mb-1">
              {hi ? 'व्यवसाय / खाता नाम' : 'Business / Account Name'}
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">{hi ? 'शहर' : 'City'}</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="space-y-3 text-xs text-slate-700 pt-2 border-t border-slate-100">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={consentPaymentData}
              onChange={(e) => setConsentPaymentData(e.target.checked)}
              className="mt-0.5 accent-[#00BAF2]"
            />
            <span>
              <strong>{hi ? 'अधिकृत भुगतान एवं लेजर विश्लेषण:' : 'Authorized Payment & Ledger Analytics:'}</strong>{' '}
              {hi ? 'बिक्री, खर्च और कैशफ्लो की गणना के लिए।' : 'Compute sales, spend, and cashflow insights.'}
            </span>
          </label>
          {profile.persona !== 'student' && profile.persona !== 'consumer' && (
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentPosInventory}
                onChange={(e) => setConsentPosInventory(e.target.checked)}
                className="mt-0.5 accent-[#00BAF2]"
              />
              <span>
                <strong>{hi ? 'POS एवं इन्वेंटरी विश्लेषण:' : 'POS & Inventory Analytics:'}</strong>{' '}
                {hi
                  ? 'प्रोडक्ट बिक्री गति और कम स्टॉक वाले आइटम जांचें।'
                  : 'Analyze product velocity and low-stock items.'}
              </span>
            </label>
          )}
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={consentLoanEvaluation}
              onChange={(e) => setConsentLoanEvaluation(e.target.checked)}
              className="mt-0.5 accent-[#00BAF2]"
            />
            <span>
              <strong>
                {hi ? 'लोन सेंटर पात्रता एवं पार्टनर प्रक्रिया:' : 'Loan Centre Affordability & Partner Flow:'}
              </strong>{' '}
              {hi
                ? 'FOIR पात्रता जांच और ऋण ऑफर तुलना सक्षम करें।'
                : 'Enable FOIR eligibility checks and offer comparison.'}
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={consentVoiceAndDocs}
              onChange={(e) => setConsentVoiceAndDocs(e.target.checked)}
              className="mt-0.5 accent-[#00BAF2]"
            />
            <span>
              <strong>
                {hi ? 'हिंदी/अंग्रेज़ी वॉयस एवं दस्तावेज़ प्रोसेसिंग:' : 'Hindi/English Voice & Document Processing:'}
              </strong>{' '}
              {hi
                ? 'बोलकर प्रश्न पूछने और OCR चेकलिस्ट निकालने की अनुमति।'
                : 'Enable speech queries and OCR checklist extraction.'}
            </span>
          </label>
        </div>

        {savedNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-[#16A34A]">
            {hi
              ? 'सहमति प्राथमिकताएँ सहेज ली गई हैं और ऑडिट लॉग में दर्ज हो गई हैं।'
              : 'Consent preferences updated and logged to your audit trail.'}
          </div>
        )}

        <button type="submit" disabled={saving} className="btn-paytm-navy px-5 py-2.5 text-xs">
          {saving
            ? hi
              ? 'सहेजा जा रहा है...'
              : 'Saving Preferences...'
            : hi
              ? 'सहमति प्राथमिकताएँ सहेजें'
              : 'Save Consent Preferences'}
        </button>
      </form>

      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#002970]">
            {hi ? 'अपरिवर्तनीय DPDP एवं AI एक्सेस ऑडिट लॉग' : 'Immutable DPDP & AI Access Audit Log'}
          </h3>
        </div>
        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">
              {hi ? 'अभी तक कोई ऑडिट घटना दर्ज नहीं हुई है।' : 'No audit events recorded yet.'}
            </p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-4 text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-[#002970]">{log.action}</span>
                  <span className="text-slate-400">{log.purpose}</span>
                </div>
                <p className="text-slate-600">{log.details}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
