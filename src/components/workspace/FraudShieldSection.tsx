import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FileUp,
  Image as ImageIcon,
  PhoneCall,
  Presentation,
  RotateCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../../lib/mediaAssets';
import { FeatureImage } from '../FeatureImage';
import type { AppLanguage, FraudCheckRecord } from '../../types';

interface FraudEvaluationResult {
  riskLevel: 'low' | 'medium' | 'high';
  headline: string;
  reasons: string[];
  safeNextSteps: string[];
}

interface AttachedFraudFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  kind: 'pdf' | 'ppt' | 'png';
  previewUrl?: string;
}

interface FraudShieldSectionProps {
  language: AppLanguage;
  history: FraudCheckRecord[];
  onSaveCheck: (inputText: string, riskLevel: 'low' | 'medium' | 'high', summary: string) => Promise<void>;
}

const SAMPLE_SUSPICIOUS = [
  'URGENT: Your Paytm KYC is expiring in 2 hours. Update immediately at http://bit.ly/kyc-verify-now and enter your 4-digit UPI PIN.',
  'Congratulations! You won ₹12,500 cashback reward. Click accept on the UPI collect request to receive money.',
  'Your electricity bill payment of ₹1,840 was received via BBPS. Ref ID #994821.',
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const FraudShieldSection: React.FC<FraudShieldSectionProps> = ({
  language,
  history,
  onSaveCheck,
}) => {
  const hi = language === 'hi';
  const [inputText, setInputText] = useState('');
  const [attachedFile, setAttachedFile] = useState<AttachedFraudFile | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<FraudEvaluationResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (attachedFile?.previewUrl) {
        URL.revokeObjectURL(attachedFile.previewUrl);
      }
    };
  }, [attachedFile]);

  const clearAttachment = () => {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectFile = async (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();
    let kind: 'pdf' | 'ppt' | 'png' | null = null;
    let normalizedMime = mime;

    if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
      kind = 'pdf';
      normalizedMime = 'application/pdf';
    } else if (
      lower.endsWith('.pptx') ||
      lower.endsWith('.ppt') ||
      mime.includes('presentation') ||
      mime.includes('powerpoint')
    ) {
      kind = 'ppt';
      normalizedMime = lower.endsWith('.ppt')
        ? 'application/vnd.ms-powerpoint'
        : 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    } else if (mime === 'image/png' || lower.endsWith('.png')) {
      kind = 'png';
      normalizedMime = 'image/png';
    }

    if (!kind) {
      setErrorMsg(
        hi
          ? 'कृपया केवल PDF, PPT/PPTX, या PNG फ़ाइल अपलोड करें।'
          : 'Unsupported file type. Please upload a PDF, PPT/PPTX, or PNG file.',
      );
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(
        hi
          ? 'फ़ाइल का आकार 10 MB से अधिक नहीं होना चाहिए।'
          : 'File size must be under 10 MB.',
      );
      return;
    }

    try {
      const dataBase64 = await fileToBase64(file);
      const previewUrl = kind === 'png' ? URL.createObjectURL(file) : undefined;
      if (attachedFile?.previewUrl) {
        URL.revokeObjectURL(attachedFile.previewUrl);
      }
      setAttachedFile({
        fileName: file.name,
        mimeType: normalizedMime,
        sizeBytes: file.size,
        dataBase64,
        kind,
        previewUrl,
      });
      setErrorMsg(null);
    } catch {
      setErrorMsg(hi ? 'फ़ाइल पढ़ने में त्रुटि हुई।' : 'Could not read the selected file.');
    }
  };

  const runCheck = async (textToCheck: string, overrideAttachment?: AttachedFraudFile | null) => {
    const trimmed = textToCheck.trim();
    const activeAttachment = overrideAttachment === undefined ? attachedFile : overrideAttachment;
    if (trimmed.length < 3 && !activeAttachment) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/fraud-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputText: trimmed,
          language,
          ...(activeAttachment
            ? {
                attachment: {
                  fileName: activeAttachment.fileName,
                  mimeType: activeAttachment.mimeType,
                  dataBase64: activeAttachment.dataBase64,
                },
              }
            : {}),
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          throw new Error(rawText.slice(0, 180) || 'Risk check returned an unexpected response.');
        }
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' && data.error.trim() ? data.error : 'Risk check failed',
        );
      }
      const rawRisk = String(data.riskLevel ?? 'low').toLowerCase();
      const riskLevel: 'low' | 'medium' | 'high' =
        rawRisk === 'high' || rawRisk === 'medium' || rawRisk === 'low' ? rawRisk : 'low';
      const evalData: FraudEvaluationResult = {
        riskLevel,
        headline:
          typeof data.headline === 'string' && data.headline.trim()
            ? data.headline.trim()
            : 'Risk Indicator Assessment',
        reasons: Array.isArray(data.reasons)
          ? data.reasons.map((r) => String(r ?? '').trim()).filter(Boolean)
          : [],
        safeNextSteps: Array.isArray(data.safeNextSteps)
          ? data.safeNextSteps.map((s) => String(s ?? '').trim()).filter(Boolean)
          : [],
      };
      setResult(evalData);
      const historyLabel = activeAttachment
        ? trimmed
          ? `${trimmed} [File: ${activeAttachment.fileName}]`
          : `[File: ${activeAttachment.fileName}]`
        : trimmed;
      await onSaveCheck(historyLabel, evalData.riskLevel, evalData.headline);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete fraud risk assessment.');
    } finally {
      setLoading(false);
    }
  };

  const riskLabel = (level: 'low' | 'medium' | 'high') => {
    if (!hi) return `${level} risk indicator`;
    return level === 'high' ? 'उच्च जोखिम संकेत' : level === 'medium' ? 'मध्यम जोखिम संकेत' : 'कम जोखिम संकेत';
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4">
          <FeatureImage
            src={MEDIA_ASSETS.consumerFamily}
            alt="Family reviewing digital payment safety and household finances"
            aspectClassName="aspect-[16/10] md:h-full w-full"
          />
        </div>
        <div className="md:col-span-8 p-6 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#002970] mb-1">
            <PhoneCall className="w-4 h-4 text-[#00BAF2]" />
            <span>
              {hi
                ? 'राष्ट्रीय साइबर हेल्पलाइन: 1930 · cybercrime.gov.in · संचार साथी चक्षु'
                : 'National Helpline: 1930 · cybercrime.gov.in · Sanchar Saathi Chakshu'}
            </span>
          </div>
          <h2 className="font-display text-lg font-bold text-[#002970]">
            {hi ? 'धोखाधड़ी जागरूकता एवं रिस्क इंडिकेटर स्कैनर' : 'Fraud Awareness & Risk Indicator Scanner'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {hi
              ? 'संदिग्ध संदेश पेस्ट करें या PDF / PPT / PNG स्क्रीनशॉट अपलोड करें — AI केवल जोखिम संकेतक दिखाता है, कोई कानूनी आरोप नहीं।'
              : 'Paste suspicious text or upload a PDF, PPT, or PNG screenshot — AI highlights observable risk signals and safe reporting routes.'}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-wrap gap-2 mb-4">
          {SAMPLE_SUSPICIOUS.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setInputText(sample);
                clearAttachment();
                void runCheck(sample, null);
              }}
              className="btn-paytm-ghost px-3 py-1.5 text-xs text-left"
            >
              {hi ? `उदाहरण जांचें ${idx + 1}` : `Test Sample ${idx + 1}`}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runCheck(inputText);
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            maxLength={600}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              hi
                ? 'संदिग्ध SMS, WhatsApp संदेश, पेमेंट लिंक या UPI कलेक्ट रिक्वेस्ट यहाँ पेस्ट करें (या नीचे PDF / PPT / PNG अपलोड करें)...'
                : 'Paste a suspicious SMS, WhatsApp message, payment link, or UPI collect request (or upload a PDF / PPT / PNG below)...'
            }
            className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#00BAF2]"
          />

          {/* Upload PDF / PPT / PNG Section */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              void handleSelectFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-xl border border-dashed p-4 transition-colors ${
              isDraggingFile
                ? 'border-[#00BAF2] bg-[#EEF6FC]'
                : 'border-slate-300 bg-[#F8FAFC]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.ppt,.pptx,.png,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/png"
              className="hidden"
              onChange={(e) => {
                void handleSelectFile(e.target.files?.[0]);
              }}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <FileUp className="w-4 h-4 text-[#00BAF2]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#002970]">
                    {hi
                      ? 'संदिग्ध फ़ाइल या स्क्रीनशॉट अपलोड करें (PDF / PPT / PNG)'
                      : 'Upload Suspicious Document or Screenshot (PDF / PPT / PNG)'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {hi
                      ? 'नकली KYC PDF, संदिग्ध ऑफर PPT/PPTX स्लाइड्स या WhatsApp/QR PNG स्क्रीनशॉट जांचें (अधिकतम 10 MB)।'
                      : 'Scan fake KYC PDFs, suspicious offer PPT/PPTX decks, or WhatsApp/QR PNG screenshots (max 10 MB).'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="btn-paytm-outline px-3.5 py-2 text-xs shrink-0 bg-white"
              >
                <FileUp className="w-3.5 h-3.5 text-[#00BAF2]" />
                <span>{hi ? 'PDF / PPT / PNG चुनें' : 'Upload PDF / PPT / PNG'}</span>
              </button>
            </div>

            {attachedFile && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#00BAF2]/40 bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  {attachedFile.kind === 'png' && attachedFile.previewUrl ? (
                    <img
                      src={attachedFile.previewUrl}
                      alt={attachedFile.fileName}
                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : attachedFile.kind === 'pdf' ? (
                    <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-[#DC2626]" />
                    </div>
                  ) : attachedFile.kind === 'ppt' ? (
                    <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <Presentation className="w-5 h-5 text-[#D97706]" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-5 h-5 text-[#00BAF2]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#002970] truncate">
                      {attachedFile.fileName}
                    </div>
                    <div className="text-[11px] text-slate-500 uppercase font-mono">
                      {attachedFile.kind} · {formatFileSize(attachedFile.sizeBytes)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearAttachment}
                  aria-label={hi ? 'फ़ाइल हटाएं' : 'Remove uploaded file'}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || (inputText.trim().length < 3 && !attachedFile)}
            className="btn-paytm-navy px-5 py-2.5 text-xs"
          >
            <ShieldAlert className="w-4 h-4 text-[#00BAF2]" />
            <span>
              {loading
                ? hi
                  ? 'जोखिम संकेतों की जांच हो रही है...'
                  : 'Checking Risk Indicators...'
                : hi
                  ? 'जोखिम संकेत जांचें'
                  : 'Assess Risk Indicators'}
            </span>
          </button>
        </form>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            {(inputText.trim().length >= 3 || attachedFile) && (
              <button
                type="button"
                onClick={() => void runCheck(inputText)}
                className="btn-paytm-outline px-3 py-1.5 text-xs shrink-0"
              >
                <RotateCw className="w-3 h-3" />
                <span>{hi ? 'पुनः प्रयास करें' : 'Retry'}</span>
              </button>
            )}
          </div>
        )}

        {result && (
          <div className="mt-6 bg-[#F5F9FC] border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2.5 mb-3">
              {result.riskLevel === 'high' ? (
                <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
              ) : result.riskLevel === 'medium' ? (
                <AlertTriangle className="w-5 h-5 text-[#D97706]" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
              )}
              <span
                className={`text-xs font-bold uppercase tracking-wide ${
                  result.riskLevel === 'high'
                    ? 'text-[#DC2626]'
                    : result.riskLevel === 'medium'
                      ? 'text-[#D97706]'
                      : 'text-[#16A34A]'
                }`}
              >
                {riskLabel(result.riskLevel)}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-sm font-bold text-[#002970]">{result.headline}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
              <div>
                <h4 className="text-xs font-bold text-[#002970] mb-2">
                  {hi ? 'यह अलर्ट क्यों आया' : 'Why This Alert Was Raised'}
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {(Array.isArray(result.reasons) ? result.reasons : []).map((r, idx) => (
                    <li key={`${idx}-${r}`}>• {r}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#002970] mb-2">
                  {hi ? 'सुरक्षित अगले कदम और आधिकारिक रिपोर्टिंग' : 'Safe Next Steps & Official Reporting'}
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {(Array.isArray(result.safeNextSteps) ? result.safeNextSteps : []).map((s, idx) => (
                    <li key={`${idx}-${s}`}>• {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Saved Fraud Checks */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#002970]">
            {hi ? 'हालिया जोखिम जांच इतिहास' : 'Recent Risk Assessments'}
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {history.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">
              {hi ? 'अभी तक कोई जोखिम जांच सहेजी नहीं गई है।' : 'No risk checks saved yet.'}
            </p>
          ) : (
            history.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#002970]">{item.summary}</div>
                  <div className="text-slate-500 truncate">{item.inputText}</div>
                </div>
                <span
                  className={`font-bold uppercase shrink-0 ${
                    item.riskLevel === 'high'
                      ? 'text-[#DC2626]'
                      : item.riskLevel === 'medium'
                        ? 'text-[#D97706]'
                        : 'text-[#16A34A]'
                  }`}
                >
                  {hi
                    ? item.riskLevel === 'high'
                      ? 'उच्च जोखिम'
                      : item.riskLevel === 'medium'
                        ? 'मध्यम जोखिम'
                        : 'कम जोखिम'
                    : `${item.riskLevel} risk`}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
