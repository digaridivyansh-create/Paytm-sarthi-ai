import React, { useState } from 'react';
import { CheckCircle2, FileText, Landmark, ShieldCheck } from 'lucide-react';
import { formatINR } from '../../lib/analytics';
import { MEDIA_ASSETS } from '../../lib/mediaAssets';
import { FeatureImage } from '../FeatureImage';
import type { AppLanguage, LoanApplication, LoanOffer, LoanType } from '../../types';

interface AffordabilityResponse {
  assumptions: {
    monthlyIncome: number;
    existingEmis: number;
    foirCapPercent: number;
    maxSafeEmiBudget: number;
    requestedAmount: number;
    tenureMonths: number;
  };
  indicativeStatus: 'within_indicative_budget' | 'stretch_warning';
  offers: LoanOffer[];
  disclaimer: string;
}

interface ExtractedDocResult {
  applicantName: string;
  identifierOrRegNo: string;
  declaredIncomeOrTurnover: string;
  completenessStatus: string;
  checklistNotes: string[];
}

interface LoanCentreSectionProps {
  language: AppLanguage;
  consentLoanEvaluation: boolean;
  applications: LoanApplication[];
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
}

export const LoanCentreSection: React.FC<LoanCentreSectionProps> = ({
  language,
  consentLoanEvaluation,
  applications,
  onSubmitLoan,
  onAdvanceLoan,
}) => {
  const [loanType, setLoanType] = useState<LoanType>('business');
  const [purpose, setPurpose] = useState('Working capital & kirana inventory restock');
  const [monthlyIncome, setMonthlyIncome] = useState('65000');
  const [existingEmis, setExistingEmis] = useState('4500');
  const [requestedAmount, setRequestedAmount] = useState('150000');
  const [tenureMonths, setTenureMonths] = useState('12');

  const [assessment, setAssessment] = useState<AffordabilityResponse | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<LoanOffer | null>(null);
  const [loadingOffers, setLoadingOffers] = useState(false);

  // Document checklist & Gemini extraction
  const [docType, setDocType] = useState('gst_or_income_proof');
  const [docRawText, setDocRawText] = useState(
    'Applicant: Rajesh Sharma | GSTIN: 08ABCDE1234F1Z5 | Monthly Turnover: ₹1,85,000 | City: Jaipur',
  );
  const [extractedDoc, setExtractedDoc] = useState<ExtractedDocResult | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isHi = language === 'hi';

  const checkAffordability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentLoanEvaluation) {
      setErrorMsg(
        isHi
          ? 'किफ़ायत (Affordability) जांच करने से पहले कृपया DPDP सहमति टैब में लोन मूल्यांकन सहमति चालू करें।'
          : 'Please enable Loan Centre Evaluation consent in the DPDP Consent tab before running affordability checks.',
      );
      return;
    }
    setLoadingOffers(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/loans/affordability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loanType,
          monthlyIncome: Number(monthlyIncome),
          existingEmis: Number(existingEmis),
          requestedAmount: Number(requestedAmount),
          tenureMonths: Number(tenureMonths),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (isHi ? 'ऑफ़र की गणना नहीं हो सकी' : 'Could not compute offers'));
      setAssessment(data as AffordabilityResponse);
      setSelectedOffer((data as AffordabilityResponse).offers[0] ?? null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isHi ? 'किफ़ायत जांच विफल रही' : 'Affordability check failed');
    } finally {
      setLoadingOffers(false);
    }
  };

  const runDocumentExtract = async () => {
    setExtracting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/document-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentType: docType,
          rawText: docRawText,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (isHi ? 'दस्तावेज़ एक्सट्रैक्शन विफल रहा' : 'Document extraction failed'));
      setExtractedDoc(data as ExtractedDocResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isHi ? 'दस्तावेज़ एक्सट्रैक्शन विफल रहा' : 'Document extraction failed');
    } finally {
      setExtracting(false);
    }
  };

  const handleApply = async () => {
    if (!selectedOffer) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmitLoan({
        loanType,
        lenderName: selectedOffer.lenderName,
        lenderRegId: selectedOffer.lenderRegId,
        requestedAmount: Number(requestedAmount),
        tenureMonths: Number(tenureMonths),
        aprPercent: selectedOffer.aprPercent,
        estimatedEmi: selectedOffer.estimatedEmi,
        processingFee: selectedOffer.processingFee,
        purpose: purpose.trim() || `${loanType} loan requirement`,
        coolingOffDays: selectedOffer.coolingOffDays,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isHi ? 'लोन आवेदन सबमिट नहीं हो सका' : 'Failed to submit loan application');
    } finally {
      setSubmitting(false);
    }
  };

  const loanTypeLabels: Record<LoanType, string> = {
    business: isHi ? 'बिज़नेस लोन' : 'Business Loan',
    personal: isHi ? 'पर्सनल लोन' : 'Personal Loan',
    health: isHi ? 'हेल्थ लोन' : 'Health Loan',
    education: isHi ? 'एजुकेशन लोन' : 'Education Loan',
  };

  const statusLabels: Record<string, string> = {
    submitted: isHi ? 'सबमिट किया गया' : 'submitted',
    kyc_verified: isHi ? 'KYC सत्यापित' : 'kyc verified',
    kfs_accepted: isHi ? 'KFS स्वीकृत' : 'kfs accepted',
    disbursed: isHi ? 'वितरित (Disbursed)' : 'disbursed',
    withdrawn: isHi ? 'वापस लिया गया' : 'withdrawn',
  };

  return (
    <div className="space-y-6">
      {/* RBI Digital Lending 2025 Transparency Banner with Visual */}
      <div className="bg-[#002970] text-white rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4">
          <FeatureImage
            src={MEDIA_ASSETS.loanCentre}
            alt={isHi ? 'पारदर्शी RBI डिजिटल लेंडिंग की-फैक्ट्स स्टेटमेंट और लोन योजना डेस्क' : 'Transparent RBI Digital Lending Key Facts Statement and loan planning desk'}
            aspectClassName="aspect-[16/10] md:h-full w-full"
          />
        </div>
        <div className="md:col-span-8 p-6 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00BAF2] mb-1">
            <Landmark className="w-4 h-4" />
            <span>
              {isHi
                ? 'RBI डिजिटल लेंडिंग दिशानिर्देश, 2025 · एकीकृत लोन सेंटर'
                : 'RBI Digital Lending Directions, 2025 · Integrated Loan Centre'}
            </span>
          </div>
          <h2 className="font-display text-lg font-bold">
            {isHi
              ? 'पर्सनल, हेल्थ, एजुकेशन और बिज़नेस लोन की गाइडेड यात्रा'
              : 'Guided Personal, Health, Education & Business Loan Journey'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            {isHi
              ? 'Paytm सारथी AI कभी मंज़ूरी की गारंटी नहीं देता, कभी APR/शुल्क नहीं छिपाता, और आवेदन केवल RBI-विनियमित पार्टनर बैंकों और NBFCs को भेजता है।'
              : 'Paytm Saarthi AI never guarantees approval, never conceals APR/fees, and routes underwriting strictly to RBI-regulated partner banks & NBFCs.'}
          </p>
        </div>
      </div>

      {/* Step 1-3: Loan Requirement & Indicative Affordability */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={checkAffordability} className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#002970]">
            {isHi ? '1. आवश्यकता और सांकेतिक किफ़ायत जांच' : '1. Requirement & Indicative Affordability'}
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {(['business', 'personal', 'health', 'education'] as const).map((ltId) => (
              <button
                key={ltId}
                type="button"
                onClick={() => setLoanType(ltId)}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                  loanType === ltId
                    ? 'bg-[#EEF6FC] border-[#00BAF2] text-[#002970]'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {loanTypeLabels[ltId]}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">
              {isHi ? 'आवश्यकता / उद्देश्य (हिन्दी या अंग्रेज़ी में)' : 'Requirement (Hindi or English)'}
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'मासिक आय (₹)' : 'Monthly Income (₹)'}</label>
              <input
                type="number"
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'मौजूदा EMI (₹)' : 'Existing EMIs (₹)'}</label>
              <input
                type="number"
                value={existingEmis}
                onChange={(e) => setExistingEmis(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'लोन राशि (₹)' : 'Loan Amount (₹)'}</label>
              <input
                type="number"
                value={requestedAmount}
                onChange={(e) => setRequestedAmount(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'अवधि (महीने)' : 'Tenure (Months)'}</label>
              <input
                type="number"
                min={3}
                max={120}
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <button type="submit" disabled={loadingOffers} className="btn-paytm-cyan w-full py-2.5 text-xs">
            {loadingOffers
              ? isHi
                ? 'सांकेतिक ऑफ़र गणना जारी...'
                : 'Computing Indicative Offers...'
              : isHi
                ? 'सांकेतिक किफ़ायत और ऑफ़र देखें'
                : 'Check Indicative Affordability & Offers'}
          </button>
        </form>

        {/* Step 4: Fair Multi-Lender Offer Comparison */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-[#002970] mb-3">
            {isHi ? '2. निष्पक्ष लेंडर तुलना और मुख्य तथ्य (Key Facts)' : '2. Fair Multi-Lender Comparison & Key Facts'}
          </h3>

          {errorMsg && (
            <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">{errorMsg}</div>
          )}

          {!assessment ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {isHi
                ? 'पूर्ण APR और कूलिंग-ऑफ़ प्रकटीकरण के साथ विनियमित बैंक और NBFC ऑफ़र की निष्पक्ष तुलना करने के लिए बाईं ओर किफ़ायत जांच चलाएं।'
                : 'Run the affordability assessment on the left to compare regulated bank and NBFC offers fairly with full APR and cooling-off disclosures.'}
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-3 rounded-xl border text-xs ${
                  assessment.indicativeStatus === 'within_indicative_budget'
                    ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                    : 'bg-amber-50 border-amber-200 text-[#D97706]'
                }`}
              >
                <strong>
                  {isHi
                    ? `अधिकतम सुरक्षित EMI बजट (45% FOIR अनुमान): ${formatINR(assessment.assumptions.maxSafeEmiBudget)}/माह।`
                    : `Max Safe EMI Budget (45% FOIR assumption): ${formatINR(assessment.assumptions.maxSafeEmiBudget)}/mo.`}
                </strong>{' '}
                {assessment.indicativeStatus === 'stretch_warning'
                  ? isHi
                    ? 'मांगी गई EMI 45% FOIR सीमा से अधिक है — कम राशि या लंबी अवधि चुनने पर विचार करें।'
                    : 'Requested EMI exceeds 45% FOIR cap — consider a smaller amount or longer tenure.'
                  : isHi
                    ? 'सबसे कम ऑफ़र आपके सांकेतिक मासिक भुगतान बजट में फिट बैठता है।'
                    : 'Lowest offer fits within indicative monthly repayment budget.'}
              </div>

              <div className="space-y-3">
                {assessment.offers.map((offer) => {
                  const isPicked = selectedOffer?.id === offer.id;
                  return (
                    <div
                      key={offer.id}
                      onClick={() => setSelectedOffer(offer)}
                      className={`cursor-pointer border rounded-xl p-4 transition-colors ${
                        isPicked ? 'bg-[#EEF6FC] border-[#00BAF2]' : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div>
                          <div className="text-sm font-bold text-[#002970]">{offer.lenderName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {isHi ? 'पंजीकरण ID' : 'Reg ID'}: {offer.lenderRegId}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-bold text-[#002970]">
                            {formatINR(offer.estimatedEmi)}/{isHi ? 'माह' : 'mo'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            APR {offer.aprPercent}% {isHi ? 'वार्षिक' : 'p.a.'}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums text-slate-600 pt-2 border-t border-slate-200/80">
                        <span>{isHi ? 'शुल्क' : 'Fee'}: {formatINR(offer.processingFee)}</span>
                        <span>{isHi ? 'ब्याज' : 'Interest'}: {formatINR(offer.totalInterest)}</span>
                        <span>{isHi ? 'कूलिंग-ऑफ़' : 'Cooling-off'}: {offer.coolingOffDays} {isHi ? 'दिन' : 'days'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">{assessment.disclaimer}</p>
            </div>
          )}
        </div>
      </div>

      {/* Step 5: Document Checklist & Gemini Extraction + Submit */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-[#00BAF2]" />
          <h3 className="text-sm font-bold text-[#002970]">
            {isHi ? '3. दस्तावेज़ चेकलिस्ट, OCR एक्सट्रैक्शन और आवेदन सबमिट' : '3. Document Checklist, OCR Extraction & Application Submit'}
          </h3>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap gap-3 items-center">
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="gst_or_income_proof">{isHi ? 'GST / बिज़नेस टर्नओवर प्रमाण' : 'GST / Business Turnover Proof'}</option>
                <option value="salary_slip_kyc">{isHi ? 'सैलरी स्लिप और PAN KYC' : 'Salary Slip & PAN KYC'}</option>
                <option value="education_admission_letter">{isHi ? 'विश्वविद्यालय प्रवेश और शुल्क पत्र' : 'University Admission & Fee Letter'}</option>
                <option value="hospital_estimate">{isHi ? 'अस्पताल उपचार अनुमान' : 'Hospital Treatment Estimate'}</option>
              </select>
              <button
                type="button"
                onClick={() => void runDocumentExtract()}
                disabled={extracting}
                className="btn-paytm-navy px-4 py-2 text-xs"
              >
                {extracting
                  ? isHi
                    ? 'विवरण निकाला जा रहा है...'
                    : 'Extracting Fields...'
                  : isHi
                    ? 'चेकलिस्ट विवरण निकालें (AI)'
                    : 'Extract Checklist Fields (AI)'}
              </button>
            </div>
            <textarea
              rows={2}
              value={docRawText}
              onChange={(e) => setDocRawText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-xl"
            />
            {extractedDoc && (
              <div className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-4 text-xs space-y-1.5">
                <div>
                  <strong>{isHi ? 'आवेदक:' : 'Applicant:'}</strong> {extractedDoc.applicantName} ·{' '}
                  <strong>{isHi ? 'ID/पंजीकरण:' : 'ID/Reg:'}</strong> {extractedDoc.identifierOrRegNo}
                </div>
                <div>
                  <strong>{isHi ? 'आय/टर्नओवर:' : 'Income/Turnover:'}</strong> {extractedDoc.declaredIncomeOrTurnover} ·{' '}
                  <strong>{isHi ? 'स्थिति:' : 'Status:'}</strong> {extractedDoc.completenessStatus}
                </div>
                <ul className="text-slate-600 pt-1">
                  {extractedDoc.checklistNotes.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#F5F9FC] border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div className="mb-4">
              <div className="text-xs font-bold text-[#002970] mb-1">
                {isHi ? 'चयनित विनियमित लेंडर ऑफ़र' : 'Selected Regulated Lender Offer'}
              </div>
              {selectedOffer ? (
                <div className="text-xs text-slate-700 space-y-1">
                  <div className="font-semibold">{selectedOffer.lenderName}</div>
                  <div className="font-mono tabular-nums">
                    {isHi ? 'राशि' : 'Amount'}: {formatINR(Number(requestedAmount))} · EMI:{' '}
                    {formatINR(selectedOffer.estimatedEmi)}/{isHi ? 'माह' : 'mo'} · APR: {selectedOffer.aprPercent}%
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isHi ? 'शिकायत अधिकारी' : 'Grievance'}: {selectedOffer.grievanceOfficer}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500">
                  {isHi
                    ? 'पार्टनर ऑफ़र चुनने के लिए ऊपर किफ़ायत जांच चलाएं।'
                    : 'Run affordability check above to select a partner offer.'}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={!selectedOffer || submitting}
              onClick={() => void handleApply()}
              className="btn-paytm-cyan w-full py-2.5 text-xs"
            >
              {submitting
                ? isHi
                  ? 'पार्टनर कतार में भेजा जा रहा है...'
                  : 'Submitting to Partner Queue...'
                : isHi
                  ? 'लेंडर KYC और KFS के लिए आवेदन सबमिट करें'
                  : 'Submit Application for Lender KYC & KFS'}
            </button>
          </div>
        </div>
      </div>

      {/* Steps 6-10: Active Applications, Lender KYC, Key Facts Statement & Repayment Schedule */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#002970]">
            {isHi ? '4. आवेदन ट्रैकिंग, KFS स्वीकृति और पुनर्भुगतान अनुसूची' : '4. Application Tracking, KFS Acceptance & Repayment Schedule'}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {applications.length} {isHi ? 'आवेदन' : 'applications'}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {applications.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">
              {isHi ? 'अभी तक कोई लोन आवेदन सबमिट नहीं किया गया है।' : 'No loan applications submitted yet.'}
            </p>
          ) : (
            applications.map((app) => (
              <div key={app.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#002970] capitalize">{loanTypeLabels[app.loanType]}</span>
                    <span>·</span>
                    <span className="font-semibold text-slate-700">{app.lenderName}</span>
                    <span>·</span>
                    <span className="font-mono text-slate-500">{app.lenderRegId}</span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700">
                    {formatINR(app.requestedAmount)} ({app.tenureMonths} {isHi ? 'माह' : 'mos'}) · EMI {formatINR(app.estimatedEmi)} ·
                    APR {app.aprPercent}% · {isHi ? 'शुल्क' : 'Fee'} {formatINR(app.processingFee)} ·{' '}
                    {isHi ? 'कूलिंग-ऑफ़' : 'Cooling-off'} {app.coolingOffDays}{isHi ? ' दिन' : 'd'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {isHi ? 'उद्देश्य' : 'Purpose'}: {app.purpose}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-[#002970] mr-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00BAF2]" />
                    <span>{statusLabels[app.status] ?? app.status.replace('_', ' ')}</span>
                  </span>

                  {app.status === 'submitted' && (
                    <button
                      type="button"
                      onClick={() => void onAdvanceLoan(app.id, 'kyc_verified')}
                      className="btn-paytm-navy px-3 py-1.5 text-xs"
                    >
                      {isHi ? 'लेंडर KYC पूरा करें' : 'Complete Lender KYC'}
                    </button>
                  )}
                  {app.status === 'kyc_verified' && (
                    <button
                      type="button"
                      onClick={() => void onAdvanceLoan(app.id, 'kfs_accepted', true)}
                      className="btn-paytm-cyan px-3 py-1.5 text-xs"
                    >
                      {isHi ? 'KFS और शर्तें स्वीकार करें' : 'Accept KFS & Terms'}
                    </button>
                  )}
                  {app.status === 'kfs_accepted' && (
                    <button
                      type="button"
                      onClick={() => void onAdvanceLoan(app.id, 'disbursed', true)}
                      className="px-3 py-1.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold rounded-xl shadow-xs transition-all active:translate-y-[1px]"
                    >
                      {isHi ? 'वितरण (Disbursement) की पुष्टि करें' : 'Confirm Disbursement'}
                    </button>
                  )}
                  {app.status === 'disbursed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {isHi
                          ? `सक्रिय पुनर्भुगतान (${formatINR(app.estimatedEmi)}/माह)`
                          : `Active Repayment (${formatINR(app.estimatedEmi)}/mo)`}
                      </span>
                    </span>
                  )}
                  {app.status !== 'disbursed' && app.status !== 'withdrawn' && (
                    <button
                      type="button"
                      onClick={() => void onAdvanceLoan(app.id, 'withdrawn')}
                      className="btn-paytm-outline px-3 py-1.5 text-xs hover:border-red-300 hover:text-[#DC2626]"
                    >
                      {isHi ? 'आवेदन वापस लें' : 'Withdraw'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
